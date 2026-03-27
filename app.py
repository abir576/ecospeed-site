from flask import Flask, render_template, request, jsonify
import math, requests
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

app = Flask(__name__)

# Basic Anti-DDoS and Brute-Force Rate Limiting (Cybersecurity)
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["1000 per day", "200 per hour"],
    storage_uri="memory://"
)

# Basic Cybersecurity Headers to prevent XSS, Clickjacking, etc.
@app.after_request
def add_security_headers(response):
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'SAMEORIGIN'
    response.headers['X-XSS-Protection'] = '1; mode=block'
    # Strict Content-Security-Policy allowing CDNs for Leaflet, Chart.js, Lucide, Map tiles
    # Note: 'unsafe-inline' and 'unsafe-eval' are often needed for some JS rendering libraries without strict nonces
    response.headers['Content-Security-Policy'] = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net https://unpkg.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://*.tile.openstreetmap.org https://*.basemaps.cartocdn.com; connect-src 'self' https://router.project-osrm.org https://nominatim.openstreetmap.org https://api.open-meteo.com https://api.openchargemap.io;"
    return response

# ── Vehicle database ──────────────────────────────────
VEHICLES = {
    'Tesla Model 3 SR':  {'battery':57.5,'conso':14.0,'connector':['Type 2','CCS'],'hvac':2.0,'max_charge_kw':170},
    'Tesla Model Y LR':  {'battery':75.0,'conso':16.0,'connector':['Type 2','CCS'],'hvac':2.0,'max_charge_kw':250},
    'Renault Zoe 50':    {'battery':52.0,'conso':17.5,'connector':['Type 2'],'hvac':1.5,'max_charge_kw':50},
    'Volkswagen ID.3':   {'battery':58.0,'conso':15.5,'connector':['Type 2','CCS'],'hvac':1.8,'max_charge_kw':100},
    'Volkswagen ID.4':   {'battery':77.0,'conso':18.0,'connector':['Type 2','CCS'],'hvac':2.0,'max_charge_kw':135},
    'Peugeot e-208':     {'battery':50.0,'conso':17.0,'connector':['Type 2','CCS'],'hvac':1.5,'max_charge_kw':100},
    'Hyundai Ioniq 5':   {'battery':72.6,'conso':18.5,'connector':['Type 2','CCS'],'hvac':2.0,'max_charge_kw':220},
    'Kia EV6':           {'battery':77.4,'conso':17.0,'connector':['Type 2','CCS'],'hvac':2.0,'max_charge_kw':233},
    'BMW iX3':           {'battery':74.0,'conso':18.0,'connector':['Type 2','CCS'],'hvac':2.0,'max_charge_kw':150},
    'Fiat 500e':         {'battery':42.0,'conso':15.0,'connector':['Type 2'],'hvac':1.2,'max_charge_kw':85},
    'Audi Q4 e-tron':    {'battery':82.0,'conso':19.0,'connector':['Type 2','CCS'],'hvac':2.0,'max_charge_kw':175},
    'Mercedes EQA':      {'battery':66.5,'conso':18.0,'connector':['Type 2','CCS'],'hvac':2.0,'max_charge_kw':100},
}

def clamp(v, lo, hi): return max(lo, min(hi, v))

def weather_consumption_factor(temp, precip, windspeed):
    """Multiplicative factor on base consumption based on weather."""
    f = 1.0
    if temp < 0:   f *= 1.40
    elif temp < 10: f *= 1.20
    elif temp < 20: f *= 1.05
    elif temp > 25: f *= 1.10
    if precip > 2:  f *= 1.10
    elif precip > 0: f *= 1.05
    if windspeed > 60: f *= 1.25
    elif windspeed > 30: f *= 1.15
    return round(f, 3)

def hvac_consumption_kw(temp, vehicle_hvac_kw):
    """Estimated HVAC power draw based on outdoor temperature."""
    if temp < -5:   return vehicle_hvac_kw * 1.0
    elif temp < 5:  return vehicle_hvac_kw * 0.7
    elif temp < 15: return vehicle_hvac_kw * 0.3
    elif temp < 22: return 0.1
    elif temp < 28: return vehicle_hvac_kw * 0.4
    else:           return vehicle_hvac_kw * 0.7

def compute_route_energy(distance_km, speed_kmh, base_conso_kwh100, weather_f, hvac_kw):
    """
    Returns energy in kWh for driving a given segment.
    base_conso is in kWh/100 km. Speed factor applied.
    HVAC adds to per-km consumption.
    """
    speed_factor = 0.52 + 0.48 * ((speed_kmh / 110) ** 2.15)
    conso_drive = (base_conso_kwh100 / 100) * speed_factor * weather_f  # kWh/km
    hvac_per_km = hvac_kw / speed_kmh  # kWh/km (power/speed)
    total_per_km = conso_drive + hvac_per_km
    return total_per_km * distance_km

def compute_charge_time(kwh, charger_kw, vehicle_max_kw):
    """Estimate charging time in minutes."""
    effective_kw = min(charger_kw, vehicle_max_kw) * 0.85  # 85% efficiency
    if effective_kw <= 0: return 0
    return round((kwh / effective_kw) * 60)

def compute_stops(distance_km, battery_kwh, initial_soc, min_soc, energy_per_km, target_soc=80):
    """
    Compute charging stop positions and energy needed.
    Returns list of stop dicts.
    """
    available = battery_kwh * (initial_soc - min_soc) / 100  # kWh available
    max_range = available / energy_per_km if energy_per_km > 0 else distance_km + 1
    if max_range >= distance_km:
        return []  # No stop needed
    stops = []
    pos = 0
    soc = initial_soc
    while pos < distance_km:
        segment = max_range * 0.9  # stop at 90% of max range for safety
        pos += segment
        if pos >= distance_km:
            break
        soc_at_stop = clamp(soc - (segment * energy_per_km / battery_kwh * 100), min_soc, 100)
        kwh_to_charge = battery_kwh * (target_soc - soc_at_stop) / 100
        stops.append({
            'km': round(pos, 1),
            'soc_arrival': round(soc_at_stop, 1),
            'soc_target': target_soc,
            'kwh_to_charge': round(kwh_to_charge, 2),
        })
        soc = target_soc
        max_range = battery_kwh * (soc - min_soc) / 100 / energy_per_km
    return stops

def build_route_variant(distance_km, battery_kwh, initial_soc, min_soc,
                         base_conso, weather_f, hvac_kw, vehicle_max_kw,
                         strategy, duration_h_no_charge):
    """Build one route variant: fast / eco / balanced."""
    configs = {
        'fast':     {'speed': 120, 'target_soc': 80, 'label': 'Plus rapide', 'icon': '⚡'},
        'eco':      {'speed':  90, 'target_soc': 85, 'label': 'Plus économique', 'icon': '🌿'},
        'balanced': {'speed': 110, 'target_soc': 80, 'label': 'Équilibré', 'icon': '⚖️'},
    }
    cfg = configs[strategy]
    speed = cfg['speed']
    energy = compute_route_energy(distance_km, speed, base_conso, weather_f, hvac_kw)
    energy_per_km = energy / distance_km if distance_km > 0 else 0
    stops = compute_stops(distance_km, battery_kwh, initial_soc, min_soc, energy_per_km, cfg['target_soc'])
    eco_speed = round(speed * 0.85)
    drive_h = distance_km / speed
    # Estimate charging time (assume 100kW charger until we have real station data)
    charge_kwh = sum(s['kwh_to_charge'] for s in stops)
    charge_min = compute_charge_time(charge_kwh, 100, vehicle_max_kw)
    total_min = round(drive_h * 60 + charge_min)
    arrival_soc = clamp(initial_soc - (energy / battery_kwh * 100) + len(stops) * (cfg['target_soc'] - min_soc - 5), min_soc, 95)
    co2_saved_vs_thermal = distance_km * 0.120 - energy * 0.040
    feasible = (battery_kwh * initial_soc / 100 >= energy_per_km * min(distance_km, battery_kwh * (initial_soc - min_soc) / 100 / energy_per_km * 0.8)) if energy_per_km > 0 else True
    return {
        'strategy': strategy,
        'label': cfg['label'],
        'icon': cfg['icon'],
        'speed_recommended': speed,
        'eco_speed': eco_speed,
        'distance_km': round(distance_km, 1),
        'drive_minutes': round(drive_h * 60),
        'charge_minutes': charge_min,
        'total_minutes': total_min,
        'energy_kwh': round(energy, 2),
        'energy_per_km': round(energy_per_km * 1000, 1),  # Wh/km
        'charge_kwh': round(charge_kwh, 2),
        'arrival_soc': round(arrival_soc, 1),
        'stop_count': len(stops),
        'stops': stops,
        'co2_saved_kg': round(co2_saved_vs_thermal, 2),
        'feasible': feasible,
        'cost_estimate': round(charge_kwh * 0.42, 2),
    }


@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/vehicles')
def get_vehicles():
    return jsonify(VEHICLES)

@app.route('/api/weather')
def weather():
    lat, lon = request.args.get('lat'), request.args.get('lon')
    try:
        url = (f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
               f"&current=temperature_2m,precipitation,windspeed_10m,winddirection_10m&forecast_days=1")
        r = requests.get(url, timeout=5)
        return jsonify(r.json())
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/route-options', methods=['POST'])
def route_options():
    """Given trip params, return 3 route strategies."""
    d = request.get_json()
    try:
        vehicle_name = d.get('vehicle', 'Tesla Model Y LR')
        v = VEHICLES.get(vehicle_name, VEHICLES['Tesla Model Y LR'])
        distance_km = float(d['distance_km'])
        initial_soc = float(d['initial_soc'])
        min_soc = float(d.get('min_soc', 10))
        # Weather
        temp = float(d.get('temp', 15))
        precip = float(d.get('precip', 0))
        wind = float(d.get('wind', 0))
        weather_f = weather_consumption_factor(temp, precip, wind)
        hvac_kw = hvac_consumption_kw(temp, v['hvac'])
        base_conso = v['conso']
        drive_h_ref = distance_km / 110
        routes = []
        for strategy in ['fast', 'eco', 'balanced']:
            r = build_route_variant(
                distance_km, v['battery'], initial_soc, min_soc,
                base_conso, weather_f, hvac_kw, v['max_charge_kw'],
                strategy, drive_h_ref
            )
            routes.append(r)
        return jsonify({
            'success': True,
            'routes': routes,
            'weather': {'temp': temp, 'precip': precip, 'wind': wind, 'factor': weather_f},
            'hvac_kw': round(hvac_kw, 2),
            'vehicle': vehicle_name,
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 400

@app.route('/api/trip-analysis', methods=['POST'])
def trip_analysis():
    """Generate final trip analytics from recorded ride data."""
    d = request.get_json()
    try:
        events = d.get('events', [])
        planned = d.get('planned', {})
        vehicle_name = d.get('vehicle', 'Tesla Model Y LR')
        v = VEHICLES.get(vehicle_name, VEHICLES['Tesla Model Y LR'])
        # Totals from events
        total_dist = sum(e.get('distance_km', 0) for e in events if e.get('type') == 'segment')
        total_drive_min = sum(e.get('duration_min', 0) for e in events if e.get('type') == 'segment')
        total_charge_min = sum(e.get('duration_min', 0) for e in events if e.get('type') == 'charge')
        total_stop_min = sum(e.get('duration_min', 0) for e in events if e.get('type') == 'stop')
        charge_events = [e for e in events if e.get('type') == 'charge']
        total_charged_kwh = sum(
            v['battery'] * (e.get('soc_after', 80) - e.get('soc_before', 20)) / 100
            for e in charge_events
        )
        total_charge_cost = sum(
            v['battery'] * (e.get('soc_after', 80) - e.get('soc_before', 20)) / 100 * e.get('price_kwh', 0.42)
            for e in charge_events
        )
        avg_speed = total_dist / (total_drive_min / 60) if total_drive_min > 0 else 0
        energy_consumed = total_dist * (v['conso'] / 100)
        co2_saved = total_dist * 0.120 - energy_consumed * 0.040
        badges = []
        planned_energy = planned.get('energy_kwh', energy_consumed + 1)
        if energy_consumed <= planned_energy: badges.append({'emoji':'🌿','name':'Éco-Conducteur'})
        if total_charged_kwh > 0 and total_charge_min / max(len(charge_events),1) < 25: badges.append({'emoji':'⚡','name':'Chargeur Efficace'})
        if total_dist > 300 and len(charge_events) == 0: badges.append({'emoji':'🔋','name':'Autonomie Max'})
        if co2_saved > 20: badges.append({'emoji':'♻️','name':'Champion CO₂'})
        if total_charge_cost > 0 and (total_charge_cost / max(total_charged_kwh,0.1)) < 0.25: badges.append({'emoji':'💰','name':'Économe'})
        return jsonify({
            'success': True,
            'summary': {
                'total_distance_km': round(total_dist, 1),
                'total_time_min': round(total_drive_min + total_charge_min + total_stop_min),
                'drive_time_min': round(total_drive_min),
                'charge_time_min': round(total_charge_min),
                'stop_time_min': round(total_stop_min),
                'avg_speed_kmh': round(avg_speed, 1),
                'energy_kwh': round(energy_consumed, 2),
                'total_charged_kwh': round(total_charged_kwh, 2),
                'total_charge_cost': round(total_charge_cost, 2),
                'co2_saved_kg': round(co2_saved, 2),
                'charge_count': len(charge_events),
                'badges': badges,
            },
            'planned': planned,
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 400

@app.route('/api/elevation')
def elevation():
    locations = request.args.get('locations', '')
    try:
        r = requests.get(f"https://api.open-elevation.com/api/v1/lookup?locations={locations}", timeout=8)
        return jsonify(r.json())
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
