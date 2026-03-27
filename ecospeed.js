// ═══════════════════════════════════════════════════════════
//  EcoSpeed — Drive Mode Premium JS
// ═══════════════════════════════════════════════════════════

// ── i18n Dictionary ───────────────────────────────────────
const I18N = {
  fr: {
    setup_title: "Prêt à conduire ?",
    setup_subtitle: "Votre assistant de conduite EV en temps réel",
    lbl_vehicle: "Véhicule",
    lbl_battery: "Batterie Actuelle",
    lbl_origin: "Position Actuelle",
    ph_origin: "Départ...",
    lbl_destination: "Destination",
    ph_dest: "Arrivée...",
    btn_plan: "Planifier mon trajet",
    msg_calculating: "Calcul des itinéraires optimaux...",
    btn_start_drive: "Démarrer le trajet",
    lbl_next_stop: "Prochain Arrêt",
    title_stop: "Détails de l'arrêt",
    lbl_nearby_stations: "Stations à proximité",
    msg_searching: "Recherche en cours...",
    lbl_my_charge: "Ma Recharge",
    lbl_soc_before: "Avant (%)",
    lbl_soc_after: "Après (%)",
    btn_confirm_charge: "Confirmer la recharge",
    btn_skip_charge: "Continuer sans recharger",
    title_trip_completed: "Trajet Terminé !",
    btn_new_trip: "Nouveau Trajet",
    title_history: "Historique",
    title_settings: "Paramètres",
    st_display: "Affichage",
    st_dark_mode: "Mode sombre",
    st_language: "Langue",
    st_my_stats: "Mes Statistiques",
    st_data: "Données",
    btn_reset_data: "Réinitialiser les données",
    nav_drive: "Trajet",
    nav_history: "Historique",
    nav_settings: "Réglages",
    // dynamic
    autonomy_est: "Autonomie estimée : ~{km} km",
    geoloc_found: "Position trouvée",
    geoloc_denied: "Géolocalisation refusée. Entrez votre adresse.",
    route_err_addr: "Adresse introuvable",
    route_err_calc: "Impossible de calculer l'itinéraire",
    toast_charge_sel: "{name} sélectionnée",
    warn_charge_min: "Pour atteindre votre destination, il est conseillé de recharger jusqu'à au moins {soc}%.",
    toast_charge_conf: "Recharge confirmée : {b}% → {a}%",
    toast_resume: "Trajet repris",
    lbl_duration: "Durée",
    lbl_energy: "Énergie",
    lbl_stops: "Arrêts",
    lbl_cost: "Coût",
    no_history: "Aucun trajet enregistré. Planifiez votre premier trajet.",
    confirm_del: "Supprimer ce trajet ?",
    confirm_reset: "Supprimer toutes les données ?"
  },
  en: {
    setup_title: "Ready to drive?",
    setup_subtitle: "Your real-time EV driving assistant",
    lbl_vehicle: "Vehicle",
    lbl_battery: "Current Battery",
    lbl_origin: "Current Position",
    ph_origin: "Origin...",
    lbl_destination: "Destination",
    ph_dest: "Destination...",
    btn_plan: "Plan Route",
    msg_calculating: "Calculating optimal routes...",
    btn_start_drive: "Start Drive",
    lbl_next_stop: "Next Stop",
    title_stop: "Stop Details",
    lbl_nearby_stations: "Nearby Stations",
    msg_searching: "Searching...",
    lbl_my_charge: "My Charge",
    lbl_soc_before: "Before (%)",
    lbl_soc_after: "After (%)",
    btn_confirm_charge: "Confirm Charge",
    btn_skip_charge: "Continue without charging",
    title_trip_completed: "Trip Completed!",
    btn_new_trip: "New Trip",
    title_history: "History",
    title_settings: "Settings",
    st_display: "Display",
    st_dark_mode: "Dark Mode",
    st_language: "Language",
    st_my_stats: "My Statistics",
    st_data: "Data",
    btn_reset_data: "Reset All Data",
    nav_drive: "Drive",
    nav_history: "History",
    nav_settings: "Settings",
    // dynamic
    autonomy_est: "Estimated range: ~{km} km",
    geoloc_found: "Position found",
    geoloc_denied: "Geolocation denied. Enter address.",
    route_err_addr: "Address not found",
    route_err_calc: "Unable to calculate route",
    toast_charge_sel: "{name} selected",
    warn_charge_min: "To reach your destination, you should charge up to at least {soc}%.",
    toast_charge_conf: "Charge confirmed: {b}% → {a}%",
    toast_resume: "Trip resumed",
    lbl_duration: "Duration",
    lbl_energy: "Energy",
    lbl_stops: "Stops",
    lbl_cost: "Cost",
    no_history: "No trips recorded. Plan your first trip.",
    confirm_del: "Delete this trip?",
    confirm_reset: "Delete all data?"
  }
};

let currentLang = 'fr';
const t = (key, params={}) => {
  let str = I18N[currentLang][key] || key;
  for(let p in params) str = str.replace(`{${p}}`, params[p]);
  return str;
};

function changeLanguage() {
  currentLang = document.getElementById('lang-select').value;
  localStorage.setItem('eco-lang', currentLang);
  applyTranslations();
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.innerHTML = t(el.getAttribute('data-i18n'));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
  });
  lucide.createIcons();
  updateRangeEstimate();
  if (S.routes.length > 0) renderRouteScreen({weather:S.weather, hvac_kw:0}); // Refresh route strings
  renderHistory();
  updateStatsPanel();
}


// ── Constants ─────────────────────────────────────────────
const OCM_KEY = 'ecospeed44'; // Hardcoded, hidden from user

const VEHICLES = {
  'Tesla Model 3 SR':  {battery:57.5,conso:14.0,connector:['Type 2','CCS'],maxCharge:170},
  'Tesla Model Y LR':  {battery:75.0,conso:16.0,connector:['Type 2','CCS'],maxCharge:250},
  'Renault Zoe 50':    {battery:52.0,conso:17.5,connector:['Type 2'],maxCharge:50},
  'Volkswagen ID.3':   {battery:58.0,conso:15.5,connector:['Type 2','CCS'],maxCharge:100},
  'Volkswagen ID.4':   {battery:77.0,conso:18.0,connector:['Type 2','CCS'],maxCharge:135},
  'Peugeot e-208':     {battery:50.0,conso:17.0,connector:['Type 2','CCS'],maxCharge:100},
  'Hyundai Ioniq 5':   {battery:72.6,conso:18.5,connector:['Type 2','CCS'],maxCharge:220},
  'Kia EV6':           {battery:77.4,conso:17.0,connector:['Type 2','CCS'],maxCharge:233},
  'BMW iX3':           {battery:74.0,conso:18.0,connector:['Type 2','CCS'],maxCharge:150},
  'Fiat 500e':         {battery:42.0,conso:15.0,connector:['Type 2'],maxCharge:85},
  'Audi Q4 e-tron':    {battery:82.0,conso:19.0,connector:['Type 2','CCS'],maxCharge:175},
  'Mercedes EQA':      {battery:66.5,conso:18.0,connector:['Type 2','CCS'],maxCharge:100},
};

// ── State ─────────────────────────────────────────────────
const S = {
  vehicle: 'Tesla Model Y LR',
  soc: 85,
  origin: null, dest: null,
  routes: [], selectedRoute: null,
  weather: null, routeCoords: null, routeDistKm: 0,
  // Drive mode
  driveActive: false, gpsWatchId: null, simInterval: null, simIdx: 0,
  currentSpeed: 0, currentPos: null, distTraveled: 0,
  startTime: null, driveEvents: [], currentSoc: 85,
  ecoSpeed: 90, speedLimit: 130, stops: [], stopIdx: 0,
  pendingChargeStation: null, driveMap: null, posMarker: null,
  charts: {}, chargeFilter: 'all', ocmStations: []
};

// ── Init ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  
  // Theme
  applyTheme(localStorage.getItem('eco-theme') || 'dark');
  
  // Language
  currentLang = localStorage.getItem('eco-lang') || 'fr';
  const ls = document.getElementById('lang-select');
  if(ls) ls.value = currentLang;
  applyTranslations();

  // Vehicle
  const dv = localStorage.getItem('eco-vehicle');
  if (dv) { document.getElementById('setup-vehicle').value = dv; S.vehicle = dv; }
  
  updateBattDisplay();
  updateRangeEstimate();
  renderHistory();
  updateStatsPanel();
  fetchWeatherOnLoad();
});

// ── THEME ─────────────────────────────────────────────────
function applyTheme(th) {
  document.documentElement.setAttribute('data-theme', th);
  localStorage.setItem('eco-theme', th);
  const tog = document.getElementById('theme-toggle');
  if (tog) { tog.classList.toggle('on', th === 'dark'); }
}
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

// ── SCREEN MANAGER ────────────────────────────────────────
const DRIVE_SCREENS = new Set(['drive','stop','summary']);
function switchScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById('screen-' + name);
  if (el) el.classList.add('active');
  const bn = document.getElementById('bottom-nav');
  bn.style.display = DRIVE_SCREENS.has(name) ? 'none' : 'flex';
  document.querySelectorAll('.bnav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.screen === name);
  });
  if (name === 'history') renderHistory();
  if (name === 'settings') updateStatsPanel();
  lucide.createIcons();
}

// ── TOAST ─────────────────────────────────────────────────
function toast(msg, dur=2500) {
  const t = document.getElementById('toast');
  t.innerHTML = msg; // allow icons
  t.classList.add('show');
  lucide.createIcons();
  setTimeout(() => t.classList.remove('show'), dur);
}

// ── VEHICLE ───────────────────────────────────────────────
function onVehicleChange() {
  S.vehicle = document.getElementById('setup-vehicle').value;
  localStorage.setItem('eco-vehicle', S.vehicle);
  updateRangeEstimate();
}
function updateBattDisplay() {
  const v = parseInt(document.getElementById('setup-soc').value);
  S.soc = v;
  const el = document.getElementById('batt-display');
  el.textContent = v + '%';
  el.style.color = v < 20 ? 'var(--red)' : v < 40 ? 'var(--yellow)' : 'var(--primary)';
  updateRangeEstimate();
}
function updateRangeEstimate() {
  const vd = VEHICLES[S.vehicle];
  if (!vd) return;
  const kwh = vd.battery * S.soc / 100;
  const rangeKm = Math.round((kwh / vd.conso) * 100);
  document.getElementById('range-estimate').textContent = t('autonomy_est', {km: rangeKm});
}

// ── GPS ───────────────────────────────────────────────────
function useGPS() {
  toast('<i data-lucide="crosshair"></i> GPS...');
  navigator.geolocation.getCurrentPosition(async pos => {
    const {latitude: lat, longitude: lon} = pos.coords;
    const name = await reverseGeocode(lat, lon);
    S.origin = {lat, lon, name};
    document.getElementById('setup-origin').value = name;
    toast(`<i data-lucide="check"></i> ${t('geoloc_found')}`);
    fetchWeather(lat, lon);
  }, () => toast(`<i data-lucide="alert-triangle"></i> ${t('geoloc_denied')}`));
}

// ── WEATHER ───────────────────────────────────────────────
async function fetchWeatherOnLoad() {
  navigator.geolocation.getCurrentPosition(
    pos => fetchWeather(pos.coords.latitude, pos.coords.longitude),
    () => {}
  );
}
async function fetchWeather(lat, lon) {
  try {
    const r = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
    const j = await r.json();
    S.weather = j.current || {};
    updateWeatherChip();
  } catch(_) {}
}
function updateWeatherChip() {
  if (!S.weather) return;
  const temp = S.weather.temperature_2m ?? '—';
  const wind = S.weather.windspeed_10m ?? 0;
  const precip = S.weather.precipitation ?? 0;
  
  let icon = 'sun';
  if(temp < 5) icon = 'snowflake';
  else if(precip > 0) icon = 'cloud-rain';
  else if(wind > 20) icon = 'wind';
  else if(temp > 28) icon = 'thermometer-sun';

  const desc = currentLang === 'fr' ? `${temp}°C · ${wind} km/h` : `${temp}°C · ${wind} km/h`;
  const chip = document.getElementById('weather-chip');
  chip.innerHTML = `<i data-lucide="${icon}"></i> ${desc}`;
  chip.style.display = 'inline-flex';
  lucide.createIcons();
}

// ── GEOCODE ───────────────────────────────────────────────
async function geocode(q) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1`, {headers:{'Accept-Language':currentLang}});
  const j = await r.json();
  if (!j.length) return null;
  return {lat: parseFloat(j[0].lat), lon: parseFloat(j[0].lon), name: j[0].display_name.split(',').slice(0,2).join(',').trim()};
}
async function reverseGeocode(lat, lon) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`, {headers:{'Accept-Language':currentLang}});
    const j = await r.json();
    const a = j.address || {};
    return [a.road, a.city || a.town || a.village].filter(Boolean).join(', ') || `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
  } catch(_) { return `${lat.toFixed(3)}, ${lon.toFixed(3)}`; }
}

// ── PLAN TRIP ─────────────────────────────────────────────
async function planTrip() {
  const originTxt = document.getElementById('setup-origin').value.trim();
  const destTxt   = document.getElementById('setup-dest').value.trim();
  if (!originTxt || !destTxt) return;

  document.getElementById('plan-btn').disabled = true;
  document.getElementById('setup-loader').style.display = 'flex';

  try {
    if (!S.origin || S.origin.name !== originTxt) S.origin = await geocode(originTxt);
    S.dest = await geocode(destTxt);
    if (!S.origin || !S.dest) { toast(`<i data-lucide="x-circle"></i> ${t('route_err_addr')}`); return; }

    if (!S.weather) await fetchWeather(S.origin.lat, S.origin.lon);

    const url = `https://router.project-osrm.org/route/v1/driving/${S.origin.lon},${S.origin.lat};${S.dest.lon},${S.dest.lat}?overview=full&geometries=geojson`;
    const r = await fetch(url);
    const j = await r.json();
    if (!j.routes || !j.routes.length) throw new Error("OSRM no routes");
    const route = j.routes[0];
    S.routeCoords = route.geometry.coordinates.map(([lo,la]) => [la, lo]);
    S.routeDistKm = route.distance / 1000;

    const payload = {
      vehicle: S.vehicle, initial_soc: S.soc, min_soc: 10,
      distance_km: S.routeDistKm,
      temp: S.weather?.temperature_2m ?? 15,
      precip: S.weather?.precipitation ?? 0,
      wind: S.weather?.windspeed_10m ?? 0,
    };
    const res = await fetch('/api/route-options', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    
    S.routes = data.routes;
    S.weather = {...(S.weather||{}), ...data.weather};
    renderRouteScreen(data);
    switchScreen('routes');
  } catch(e) {
    toast(`<i data-lucide="alert-triangle"></i> ${t('route_err_calc')}`);
  } finally {
    document.getElementById('plan-btn').disabled = false;
    document.getElementById('setup-loader').style.display = 'none';
  }
}

// ── RENDER ROUTES ─────────────────────────────────────────
function renderRouteScreen(data) {
  const org = S.origin?.name?.split(',')[0] || '—';
  const dst = S.dest?.name?.split(',')[0] || '—';
  document.getElementById('routes-title').textContent = `${org} → ${dst}`;

  const w = data.weather || {};
  let factorIcon = w.factor > 1 ? 'alert-circle' : 'check-circle';
  let factorColor = w.factor > 1 ? 'var(--orange)' : 'var(--primary)';
  
  const wChip = document.getElementById('weather-summary');
  wChip.innerHTML = `<div class="card-sm" style="display:flex;gap:16px;align-items:center;font-size:0.85rem;color:var(--text2);flex-wrap:wrap;justify-content:center;">
    <span style="display:flex;align-items:center;gap:6px;"><i data-lucide="thermometer"></i> ${w.temp ?? '—'}°C</span>
    <span style="display:flex;align-items:center;gap:6px;"><i data-lucide="wind"></i> ${w.wind ?? '—'} km/h</span>
    <span style="display:flex;align-items:center;gap:6px;color:${factorColor}"><i data-lucide="${factorIcon}"></i> x${w.factor ?? 1}</span>
    ${data.hvac_kw > 0 ? `<span style="display:flex;align-items:center;gap:6px;color:var(--blue);"><i data-lucide="fan"></i> HVAC ${data.hvac_kw}kW</span>` : ''}
  </div>`;

  const list = document.getElementById('routes-list');
  list.innerHTML = '';
  S.routes.forEach((route, i) => {
    const totalH = Math.floor(route.total_minutes / 60);
    const totalM = route.total_minutes % 60;
    const feasOk = route.feasible;
    
    // Map text emoji to lucide
    let rIcon = 'route';
    if(route.icon.includes('⚡')) rIcon = 'zap';
    if(route.icon.includes('🌿')) rIcon = 'leaf';
    if(route.icon.includes('⚖️')) rIcon = 'scale';

    const transRouteName = currentLang === 'en' ? 
      (route.label.includes('Rapide') ? 'Fastest' : route.label.includes('Éco') ? 'Eco-Friendly' : 'Balanced') : route.label;
    
    const transFeasible = feasOk ? (currentLang==='fr'?'Faisable':'Feasible') : (currentLang==='fr'?'Autonomie insuffisante':'Insufficient Range');

    const card = document.createElement('div');
    card.className = 'route-card';
    card.onclick = () => selectRoute(i);
    card.innerHTML = `
      <div class="route-card-header">
        <div class="route-icon"><i data-lucide="${rIcon}"></i></div>
        <div style="flex:1;">
          <div class="route-name">${transRouteName}</div>
          <div class="route-feasible ${feasOk ? 'ok':'warn'}"><i data-lucide="${feasOk?'check':'alert-triangle'}"></i> ${transFeasible}</div>
        </div>
      </div>
      <div class="route-stats">
        <div class="rs-item"><div class="rs-val">${totalH > 0 ? totalH + 'h' : ''}${totalM}m</div><div class="rs-lbl">${t('lbl_duration')}</div></div>
        <div class="rs-item"><div class="rs-val">${route.energy_kwh}kWh</div><div class="rs-lbl">${t('lbl_energy')}</div></div>
        <div class="rs-item"><div class="rs-val">${route.stop_count > 0 ? route.stop_count : '—'}</div><div class="rs-lbl">${t('lbl_stops')}</div></div>
      </div>
      <div class="route-stops">
        <span class="pill pill-b"><i data-lucide="car"></i> ${route.drive_minutes}m</span>
        ${route.charge_minutes > 0 ? `<span class="pill pill-y"><i data-lucide="plug-zap"></i> ${route.charge_minutes}m</span>` : ''}
        <span class="pill pill-g"><i data-lucide="gauge"></i> ${route.speed_recommended} km/h</span>
        <span class="pill pill-g"><i data-lucide="battery"></i> ${route.arrival_soc}%</span>
        ${route.cost_estimate > 0 ? `<span class="pill pill-o"><i data-lucide="coins"></i> ~${route.cost_estimate}€</span>` : ''}
      </div>
      ${!feasOk ? `<div class="route-warning"><i data-lucide="alert-octagon"></i> <span>Le mode Drive nécessitera plus de recharges non planifiées.</span></div>` : ''}
    `;
    list.appendChild(card);
  });
  lucide.createIcons();
}

function selectRoute(i) {
  S.selectedRoute = S.routes[i];
  document.querySelectorAll('.route-card').forEach((c,j) => c.classList.toggle('selected', i === j));
  document.getElementById('start-drive-btn').disabled = false;
  S.ecoSpeed = S.selectedRoute.eco_speed;
  S.speedLimit = S.selectedRoute.speed_recommended;
  S.stops = S.selectedRoute.stops || [];
  S.stopIdx = 0;
}

// ── MAP FILTERS ───────────────────────────────────────────
function setChargeFilter(type) {
  S.chargeFilter = type;
  document.querySelectorAll('.map-filter-btn').forEach(b => b.classList.toggle('active', b.id === 'filter-'+type));
  renderMapStations();
}

// ── START DRIVE ───────────────────────────────────────────
function startDrive() {
  if (!S.selectedRoute) return;
  S.driveActive = true;
  S.driveEvents = [];
  S.distTraveled = 0;
  S.startTime = Date.now();
  S.currentSoc = S.soc;
  S.stopIdx = 0;
  switchScreen('drive');
  initDriveMap();
  startGPS();
  updateDriveHUD();
}

// ── DRIVE MAP ─────────────────────────────────────────────
function buildSvgIcon(svgString, size, anchorOffset=0) {
  return L.divIcon({
    html: svgString,
    iconSize: [size, size],
    iconAnchor: [size/2, size - anchorOffset],
    className: ''
  });
}

const PIN_START = `<svg viewBox="0 0 24 24" fill="#10b981" stroke="#000" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4" fill="#fff"/></svg>`;
const PIN_END = `<svg viewBox="0 0 24 24" fill="#18181b" stroke="#10b981" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4" fill="#10b981"/></svg>`;
const PIN_VEHICLE = `<svg viewBox="0 0 24 24" fill="#3b82f6" stroke="#fff" stroke-width="2"><polygon points="12 2 22 22 12 18 2 22 12 2"/></svg>`;
const PIN_STATION = `
  <svg viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 0C7.16 0 0 7.16 0 16c0 11.2 16 24 16 24s16-12.8 16-24C32 7.16 24.84 0 16 0z" fill="#27272a" stroke="#10b981" stroke-width="2"/>
    <path d="M13 22l1-7H9l9-9-1 7h5z" fill="#10b981"/>
  </svg>
`;

function initDriveMap() {
  if (S.driveMap) { S.driveMap.remove(); S.driveMap = null; }
  const mapDiv = document.getElementById('drive-map');
  const map = L.map(mapDiv, {zoomControl:false, attributionControl:false});
  S.driveMap = map;
  
  // High contrast dark map
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {subdomains:'abcd', maxZoom:19}).addTo(map);

  if (S.routeCoords && S.routeCoords.length) {
    L.polyline(S.routeCoords, {color:'#10b981', weight:6, opacity:0.9}).addTo(map);
    L.marker(S.routeCoords[0], {icon: buildSvgIcon(PIN_START, 24, 0)}).addTo(map);
    const last = S.routeCoords[S.routeCoords.length - 1];
    L.marker(last, {icon: buildSvgIcon(PIN_END, 24, 0)}).addTo(map);

    map.fitBounds(L.polyline(S.routeCoords).getBounds(), {padding:[80,80]});
    S.posMarker = L.marker(S.routeCoords[0], {icon: buildSvgIcon(PIN_VEHICLE, 36, 12), zIndexOffset:1000}).addTo(map);
  }
  
  fetchOCMStations();
}

async function fetchOCMStations() {
  if (!S.routeCoords || S.routeCoords.length < 2) return;
  const vd = VEHICLES[S.vehicle];
  const mid = S.routeCoords[Math.floor(S.routeCoords.length / 2)];
  const radius = Math.max(30, S.routeDistKm / 2);
  try {
    const url = `https://api.openchargemap.io/v3/poi/?output=json&latitude=${mid[0]}&longitude=${mid[1]}&distance=${Math.min(radius,150)}&distanceunit=km&maxresults=100&compact=true&verbose=false&key=${OCM_KEY}`;
    const r = await fetch(url);
    const stations = await r.json();
    if (!stations || stations.length === 0) throw new Error("No stations found from API");
    S.ocmStations = stations.filter(st => {
      const conns = (st.Connections||[]).map(c => c.ConnectionType?.FormalName || '');
      return conns.length === 0 || vd.connector.some(vc => conns.some(sc => sc.toLowerCase().includes(vc.toLowerCase())));
    });
    renderMapStations();
  } catch(_) {
    // Demo Fallback: Generate mock stations along the route if API fails
    S.ocmStations = [];
    const step = Math.max(1, Math.floor(S.routeCoords.length / 12));
    for(let i=step; i<S.routeCoords.length; i+=step) {
      const p = S.routeCoords[i];
      const rPwr = Math.random() > 0.7 ? 250 : Math.random() > 0.4 ? 50 : 22;
      S.ocmStations.push({
        AddressInfo: { Title: `Station Demo ${i}`, Latitude: p[0]+(Math.random()*0.02-0.01), Longitude: p[1]+(Math.random()*0.02-0.01) },
        Connections: [{ PowerKW: rPwr }]
      });
    }
    renderMapStations();
  }
}

let mapStationMarkers = [];
function renderMapStations() {
  if(!S.driveMap) return;
  mapStationMarkers.forEach(m => m.remove());
  mapStationMarkers = [];

  S.ocmStations.forEach(st => {
    const power = Math.max(...(st.Connections||[]).map(c=>c.PowerKW||0).filter(Boolean), 0);
    // Apply filters
    if(S.chargeFilter === 'fast' && power < 50) return;
    if(S.chargeFilter === 'ultra' && power < 150) return;

    const lat = st.AddressInfo?.Latitude, lon = st.AddressInfo?.Longitude;
    if (!lat || !lon) return;
    const name = st.AddressInfo?.Title || 'Borne EV';
    
    // Determine pin color based on power
    let pColor = '#10b981'; // green < 50
    if(power >= 150) pColor = '#3b82f6'; // blue ultra
    else if(power >= 50) pColor = '#fbbf24'; // yellow fast

    const pinSvg = `
      <svg viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 0C7.16 0 0 7.16 0 16c0 11.2 16 24 16 24s16-12.8 16-24C32 7.16 24.84 0 16 0z" fill="#18181b" stroke="${pColor}" stroke-width="2"/>
        <path d="M13 22l1-7H9l9-9-1 7h5z" fill="${pColor}"/>
      </svg>`;

    const m = L.marker([lat, lon], {icon: buildSvgIcon(pinSvg, 32, 16)}).addTo(S.driveMap);
    m.bindPopup(`<b>${name}</b><br><span style="color:${pColor};font-weight:bold;">${power > 0 ? power+' kW' : '? kW'}</span>`);
    mapStationMarkers.push(m);
  });
}

// ── GPS / SIMULATION ──────────────────────────────────────
function startGPS() {
  if (navigator.geolocation) {
    S.gpsWatchId = navigator.geolocation.watchPosition(pos => {
      const {latitude:lat, longitude:lon, speed} = pos.coords;
      S.currentPos = [lat, lon];
      S.currentSpeed = speed ? Math.round(speed * 3.6) : estimateSpeedFromSim();
      onPositionUpdate(lat, lon);
      document.getElementById('sim-badge').style.display = 'none';
      if(S.simInterval) { clearInterval(S.simInterval); S.simInterval=null; }
    }, startSimulation, {enableHighAccuracy:true, maximumAge:2000, timeout:5000});
    setTimeout(() => { if (!S.currentPos && S.driveActive) startSimulation(); }, 4000);
  } else { startSimulation(); }
}

function startSimulation() {
  if (S.simInterval || !S.routeCoords) return;
  document.getElementById('sim-badge').style.display = 'flex';
  S.simIdx = 0;
  S.simInterval = setInterval(() => {
    if (!S.driveActive) return;
    S.simIdx = Math.min(S.simIdx + 2, S.routeCoords.length - 1);
    const [lat, lon] = S.routeCoords[S.simIdx];
    S.currentPos = [lat, lon];
    S.currentSpeed = S.selectedRoute?.speed_recommended || 100;
    // adding a minor fluctuation for realism
    S.currentSpeed += Math.floor(Math.random()*5 - 2);
    onPositionUpdate(lat, lon);
    if (S.simIdx >= S.routeCoords.length - 1) { clearInterval(S.simInterval); S.simInterval = null; }
  }, 1000);
}

function estimateSpeedFromSim() { return S.selectedRoute?.speed_recommended || 100; }

function onPositionUpdate(lat, lon) {
  if (!S.driveActive) return;
  if (S.posMarker) {
    S.posMarker.setLatLng([lat, lon]);
    // Rotate vehicle icon along trajectory could be done here if direction is known
  }
  if (S.driveMap) S.driveMap.panTo([lat, lon], {animate:true, duration:0.5});
  
  if (S.routeCoords) {
    const idx = S.simIdx || findNearestIdx([lat,lon]);
    S.distTraveled = Math.min((idx / S.routeCoords.length) * S.routeDistKm, S.routeDistKm);
  }
  
  const vd = VEHICLES[S.vehicle];
  const energyUsed = S.distTraveled * (vd.conso / 100);
  S.currentSoc = Math.max(0, S.soc - (energyUsed / vd.battery * 100));
  updateDriveHUD();
}

function findNearestIdx(pos) {
  if (!S.routeCoords) return 0;
  let minD = Infinity, minI = 0;
  S.routeCoords.forEach(([la,lo], i) => {
    const d = (la-pos[0])**2 + (lo-pos[1])**2;
    if (d < minD) { minD = d; minI = i; }
  });
  return minI;
}

// ── DRIVE HUD UPDATE ──────────────────────────────────────
function updateDriveHUD() {
  const socEl = document.getElementById('drive-batt-pct');
  socEl.textContent = Math.round(S.currentSoc) + '%';
  socEl.style.color = S.currentSoc < 15 ? 'var(--red)' : S.currentSoc < 30 ? 'var(--yellow)' : 'var(--text)';
  
  const spd = S.currentSpeed;
  const spdEl = document.getElementById('sw-speed');
  spdEl.textContent = spd;
  spdEl.className = 'sw-big ' + (spd <= S.ecoSpeed ? 'spd-green' : spd <= S.speedLimit ? 'spd-orange' : 'spd-red');
  document.getElementById('sw-eco').textContent = S.ecoSpeed + ' km/h';
  document.getElementById('sw-limit').textContent = S.speedLimit + ' km/h';
  
  const distRem = Math.max(0, S.routeDistKm - S.distTraveled);
  const etaMin = spd > 10 ? Math.round(distRem / spd * 60) : S.selectedRoute?.drive_minutes || 0;
  const etaH = Math.floor(etaMin / 60), etaM = etaMin % 60;
  document.getElementById('drive-eta').textContent = (etaH > 0 ? etaH + 'h' : '') + etaM + 'm';
  document.getElementById('drive-dist-rem').textContent = Math.round(distRem) + ' km';
  
  const nextStop = S.stops[S.stopIdx];
  if (nextStop) {
    document.getElementById('ns-name').textContent = t('lbl_next_stop') + ` #${S.stopIdx+1}`;
    document.getElementById('ns-dist').textContent = Math.max(0, Math.round(nextStop.km - S.distTraveled)) + ' km';
  } else {
    document.getElementById('ns-name').textContent = S.dest?.name?.split(',')[0] || 'Destination';
    document.getElementById('ns-dist').textContent = Math.round(distRem) + ' km';
  }
}

// ── STOP / CHARGE FLOW ────────────────────────────────────
function openStopScreen() {
  S.driveActive = false;
  S.driveEvents.push({type:'stop', ts: Date.now(), distKm: Math.round(S.distTraveled), soc: Math.round(S.currentSoc)});
  document.getElementById('charge-before').value = Math.round(S.currentSoc);
  document.getElementById('charge-after').value = '';
  document.getElementById('charge-result').style.display = 'none';
  document.getElementById('charge-warn').style.display = 'none';
  document.getElementById('confirm-charge-btn').style.display = 'none';
  loadNearbyStations();
  switchScreen('stop');
}

async function loadNearbyStations() {
  const container = document.getElementById('stop-stations-list');
  container.innerHTML = `<div class="loader-wrap"><div class="loader"></div><span>${t('msg_searching')}</span></div>`;
  const pos = S.currentPos || (S.origin ? [S.origin.lat, S.origin.lon] : null);
  if (!pos) { container.innerHTML = `<div class="empty-state"><i data-lucide="map-pin-off"></i><p>Position unknown.</p></div>`; return; }
  
  const vd = VEHICLES[S.vehicle];
  let compat = [];
  try {
    const url = `https://api.openchargemap.io/v3/poi/?output=json&latitude=${pos[0]}&longitude=${pos[1]}&distance=25&distanceunit=km&maxresults=20&compact=true&verbose=false&key=${OCM_KEY}`;
    const r = await fetch(url);
    const stations = await r.json();
    compat = stations.filter(st => {
      const conns = (st.Connections||[]).map(c => c.ConnectionType?.FormalName || '');
      return conns.length === 0 || vd.connector.some(vc => conns.some(sc => sc.toLowerCase().includes(vc.toLowerCase())));
    }).slice(0, 10);
    if (!compat.length) throw new Error("No compat");
  } catch(e) {
    compat = [
      { AddressInfo: { Title: "Superchargeur Ultra Demo", AddressLine1: "Aire d'Autoroute", Latitude: pos[0]+0.01, Longitude: pos[1]+0.01 }, Connections: [{PowerKW: 250}] },
      { AddressInfo: { Title: "Borne Rapide Demo", AddressLine1: "Sortie 12", Latitude: pos[0]-0.01, Longitude: pos[1]+0.02 }, Connections: [{PowerKW: 50}] },
      { AddressInfo: { Title: "Station Ville Demo", AddressLine1: "Parking Centre", Latitude: pos[0]+0.02, Longitude: pos[1]-0.01 }, Connections: [{PowerKW: 22}] }
    ];
  }
  
  container.innerHTML = compat.map((st, i) => {
    const name = st.AddressInfo?.Title || 'Station';
    const addr = [st.AddressInfo?.AddressLine1, st.AddressInfo?.Town].filter(Boolean).join(', ');
    const power = Math.max(...(st.Connections||[]).map(c=>c.PowerKW||0).filter(Boolean), 0);
    const lat = st.AddressInfo?.Latitude, lon = st.AddressInfo?.Longitude;
    const dist = pos && lat && lon ? haversine(pos[0],pos[1],lat,lon) : null;
    
    let speedClass = 'pill-g'; let speedIcon = 'zap';
    if(power >= 150) { speedClass = 'pill-b'; speedIcon = 'zap-fast'; }
    else if(power < 50) { speedClass = 'pill-y'; speedIcon = 'plug'; }

    return `<div class="station-card" id="st-${i}" onclick="selectStation(${i}, ${JSON.stringify(name).replace(/"/g,'&quot;')}, ${power}, 0.45)">
      <div class="st-name"><i data-lucide="charging-pile"></i> ${name}</div>
      <div class="st-addr">${addr}</div>
      <div class="st-meta">
        ${power > 0 ? `<span class="pill ${speedClass}"><i data-lucide="${speedIcon}"></i> ${power} kW</span>` : ''}
        ${dist ? `<span class="pill pill-o"><i data-lucide="navigation"></i> ${dist.toFixed(1)} km</span>` : ''}
      </div>
    </div>`;
  }).join('');
  lucide.createIcons();
}

function selectStation(i, name, powerKw, priceKwh) {
  document.querySelectorAll('.station-card').forEach((c,j) => c.classList.toggle('selected', i===j));
  S.pendingChargeStation = {name, powerKw, priceKwh};
  toast(`<i data-lucide="check-circle-2"></i> `+t('toast_charge_sel',{name}));
  calcChargeDetails();
}

function calcChargeDetails() {
  const before = parseFloat(document.getElementById('charge-before').value) || 0;
  const after  = parseFloat(document.getElementById('charge-after').value) || 0;
  const vd = VEHICLES[S.vehicle];
  const resultEl = document.getElementById('charge-result');
  const warnEl = document.getElementById('charge-warn');
  const confirmBtn = document.getElementById('confirm-charge-btn');
  
  if (!after || after <= before) { resultEl.style.display='none'; confirmBtn.style.display='none'; return; }
  
  const kwh = vd.battery * (after - before) / 100;
  const station = S.pendingChargeStation;
  const power = station?.powerKw || 50;
  const price = station?.priceKwh || 0.45;
  const durationMin = Math.round((kwh / (power * 0.85)) * 60) || 1;
  const cost = kwh * price;
  
  const distRem = S.routeDistKm - S.distTraveled;
  const minKwh = distRem * (vd.conso / 100) * 1.1; // 10% safety margin
  const minSoc = Math.ceil((minKwh / vd.battery) * 100) + 10;
  
  resultEl.style.display = 'block';
  const lEnergy = currentLang === 'fr' ? 'Énergie' : 'Energy';
  const lDuration = currentLang === 'fr' ? 'Durée estimée' : 'Estimated Time';
  const lCost = currentLang === 'fr' ? 'Coût estimé' : 'Estimated Cost';
  const lStation = currentLang === 'fr' ? 'Station' : 'Location';

  resultEl.innerHTML = `
    <div class="cr-row"><span>${lEnergy}</span><b>${kwh.toFixed(1)} kWh</b></div>
    <div class="cr-row"><span>${lDuration}</span><b>${durationMin} min</b></div>
    <div class="cr-row"><span>${lCost}</span><b>~${cost.toFixed(2)} €</b></div>
    <div class="cr-row"><span>${lStation}</span><b>${station?.name || '—'}</b></div>`;
    
  if (minSoc > 100 && after < 80) {
    warnEl.style.display = 'flex';
    warnEl.innerHTML = `<i data-lucide="info"></i><span>${currentLang==='fr' ? "Trajet long : un autre arrêt sera nécessaire. Il est conseillé de recharger ici jusqu'à 80% minimum." : "Long trip: another stop needed. Recommended charge here: at least 80%."}</span>`;
    lucide.createIcons();
  } else if (after < Math.min(minSoc, 100)) {
    warnEl.style.display = 'flex';
    warnEl.innerHTML = `<i data-lucide="alert-triangle"></i><span>${t('warn_charge_min',{soc:Math.min(minSoc, 100)})}</span>`;
    lucide.createIcons();
  } else if (minSoc > 100 && after >= 80) {
    warnEl.style.display = 'flex';
    warnEl.innerHTML = `<i data-lucide="navigation"></i><span style="color:var(--text2);">${currentLang==='fr' ? "Charge suffisante pour l'étape. Un autre arrêt sera prévu plus tard." : "Charge sufficient for this leg. Another stop will be scheduled later."}</span>`;
    lucide.createIcons();
  } else { warnEl.style.display = 'none'; }
  confirmBtn.style.display = 'flex';
}

function confirmCharge() {
  const before = parseFloat(document.getElementById('charge-before').value) || S.currentSoc;
  const after  = parseFloat(document.getElementById('charge-after').value) || before;
  const vd = VEHICLES[S.vehicle];
  const kwh = vd.battery * (after - before) / 100;
  const power = S.pendingChargeStation?.powerKw || 50;
  const durationMin = Math.round((kwh / (power * 0.85)) * 60);
  
  S.currentSoc = after;
  S.stopIdx++;
  S.driveEvents.push({
    type: 'charge', ts: Date.now(),
    station: S.pendingChargeStation?.name || 'Inconnue',
    soc_before: before, soc_after: after,
    duration_min: durationMin, price_kwh: S.pendingChargeStation?.priceKwh || 0.45,
  });
  toast(`<i data-lucide="battery-charging"></i> `+t('toast_charge_conf',{b:before, a:after}));
  resumeTrip();
}

function skipCharge() {
  S.driveEvents.push({type:'stop', ts:Date.now(), duration_min:0, soc_before: S.currentSoc, soc_after: S.currentSoc});
  toast(`<i data-lucide="play"></i> `+t('toast_resume'));
  resumeTrip();
}

function resumeTrip() {
  S.driveActive = true;
  switchScreen('drive');
  if (S.simInterval === null && S.gpsWatchId === null) startSimulation();
  updateDriveHUD();
}

// ── END TRIP ──────────────────────────────────────────────
async function endTrip() {
  S.driveActive = false;
  if (S.gpsWatchId) { navigator.geolocation.clearWatch(S.gpsWatchId); S.gpsWatchId = null; }
  if (S.simInterval) { clearInterval(S.simInterval); S.simInterval = null; }
  
  const totalMin = Math.round((Date.now() - S.startTime) / 60000);
  S.driveEvents.push({type:'segment', ts:Date.now(), distance_km: S.distTraveled, duration_min: totalMin});
  
  try {
    const res = await fetch('/api/trip-analysis', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({vehicle: S.vehicle, events: S.driveEvents, planned: S.selectedRoute})});
    const data = await res.json();
    if (data.success) renderSummary(data.summary, data.planned);
    else throw new Error(data.error);
  } catch(e) {
    const vd = VEHICLES[S.vehicle];
    renderSummary({total_distance_km: Math.round(S.distTraveled), total_time_min: totalMin, drive_time_min: totalMin, charge_time_min: S.driveEvents.filter(e=>e.type==='charge').reduce((s,e)=>s+(e.duration_min||0),0), energy_kwh: Math.round(S.distTraveled*vd.conso/100*10)/10, co2_saved_kg: Math.round(S.distTraveled*0.08*10)/10, badges:[{name:'Beta Tester',emoji:'flask',desc:'Local fallback'}], charge_count: S.driveEvents.filter(e=>e.type==='charge').length}, S.selectedRoute);
  }
  switchScreen('summary');
}

// ── RENDER SUMMARY ────────────────────────────────────────
function renderSummary(s, planned) {
  const org = S.origin?.name?.split(',')[0] || '—';
  const dst = S.dest?.name?.split(',')[0] || '—';
  document.getElementById('summary-route-label').textContent = `${org} → ${dst}`;
  
  const bl = document.getElementById('summary-badges');
  if (s.badges && s.badges.length) {
    // Badges usually come with emoji from backend. Let's map to lucide.
    const iconMap = {'🔰':'shield','🏆':'trophy','💨':'wind','⚡':'zap','🌟':'star','♻️':'recycle','🔋':'battery-full'};
    bl.innerHTML = s.badges.map((b,i)=>`<div class="badge-chip" style="animation-delay:${i*0.1}s"><i data-lucide="${iconMap[b.emoji]||'award'}"></i> ${b.name}</div>`).join('');
  } else { bl.innerHTML = ''; }
  
  const totalH = Math.floor(s.total_time_min/60), totalM = s.total_time_min%60;
  document.getElementById('summary-stats').innerHTML = [
    {val:`${totalH > 0 ? totalH+'h' : ''}${totalM}m`, lbl: t('lbl_duration')},
    {val:`${s.total_distance_km} km`, lbl: 'Distance'},
    {val:`${s.energy_kwh} kWh`, lbl: t('lbl_energy')},
    {val:`${s.charge_count || 0}`, lbl: t('lbl_stops')},
  ].map(({val,lbl})=>`<div class="stat-card"><div class="stat-val">${val}</div><div class="stat-lbl">${lbl}</div></div>`).join('');
  
  if (S.charts.soc) { S.charts.soc.destroy(); }
  const socData = [S.soc];
  S.driveEvents.filter(e=>e.type==='charge').forEach(e=>{ socData.push(e.soc_before); socData.push(e.soc_after); });
  socData.push(Math.round(S.currentSoc));
  const ctx = document.getElementById('chart-soc').getContext('2d');
  
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
  const tickColor = isDark ? '#a1a1aa' : '#52525b';

  S.charts.soc = new Chart(ctx, {
    type:'line',
    data:{labels: socData.map((_,i)=>`E${i}`), datasets:[{data:socData, borderColor:'#10b981', backgroundColor:'rgba(16,185,129,0.1)', fill:true, tension:0.1, pointRadius:4, pointBackgroundColor:'#10b981', pointBorderColor:'#09090b', pointBorderWidth:2}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{color:gridColor},ticks:{color:tickColor,font:{family:'Outfit'}}},y:{min:0,max:100,grid:{color:gridColor},ticks:{color:tickColor,font:{family:'Outfit'}}}}},
  });
  
  const comp = document.getElementById('summary-compare');
  if (comp) {
    if (planned) {
      const diffE = (s.energy_kwh - planned.energy_kwh).toFixed(1);
      const txtReal = currentLang === 'fr' ? 'Réel' : 'Real';
      const txtPlan = currentLang === 'fr' ? 'Prévu' : 'Planned';
      const txtWarn = currentLang === 'fr' ? `Consommation supérieure de +${diffE} kWh` : `Consumption higher by +${diffE} kWh`;
      comp.innerHTML = `
        <div style="display:flex;gap:12px;margin-bottom:12px;">
          <div class="card-sm" style="flex:1;border-color:var(--primary);"><div style="font-size:0.75rem;color:var(--primary);font-weight:700;letter-spacing:1px;text-transform:uppercase;">${txtReal}</div><b style="font-size:1.2rem;color:var(--text);">${s.energy_kwh} kWh</b><br><span style="font-size:0.8rem;color:var(--text3);">${totalH>0?totalH+'h':''}${totalM}m</span></div>
          <div class="card-sm" style="flex:1;opacity:0.75;"><div style="font-size:0.75rem;color:var(--text3);font-weight:700;letter-spacing:1px;text-transform:uppercase;">${txtPlan}</div><b style="font-size:1.2rem;color:var(--text);">${planned.energy_kwh} kWh</b><br><span style="font-size:0.8rem;color:var(--text3);">${Math.floor(planned.total_minutes/60)>0?Math.floor(planned.total_minutes/60)+'h':''}${planned.total_minutes%60}m</span></div>
        </div>
        ${diffE > 0 ? `<div class="route-warning" style="margin-top:0;"><i data-lucide="trending-up"></i><span>${txtWarn}</span></div>` : ''}
      `;
    } else {
      comp.innerHTML = `<div style="font-size:0.85rem;color:var(--text3);font-style:italic;">${currentLang === 'fr' ? 'Pas de trajet planifié pour la comparaison.' : 'No planned route to compare.'}</div>`;
    }
  }

  const tl = document.getElementById('summary-timeline');
  const txtStart = currentLang === 'fr' ? 'Départ' : 'Start';
  const txtEnd = currentLang === 'fr' ? 'Arrivée' : 'Arrival';
  tl.innerHTML = `<div style="display:flex;flex-direction:column;gap:8px;">
    <div class="card-sm" style="display:flex;gap:12px;align-items:center;"><div class="icon-btn" style="color:var(--blue);"><i data-lucide="navigation"></i></div><div><b style="color:var(--text);">${org}</b><div style="font-size:0.75rem;color:var(--text3);">${txtStart} : ${S.soc}% SoC</div></div></div>
    ${S.driveEvents.filter(e=>e.type==='charge').map(e=>`<div class="card-sm" style="display:flex;gap:12px;align-items:center;border-color:rgba(251,191,36,0.3);"><div class="icon-btn" style="color:var(--yellow);"><i data-lucide="zap"></i></div><div><b style="color:var(--text);">${e.station}</b><div style="font-size:0.75rem;color:var(--text3);">${e.soc_before}% → ${e.soc_after}% · ${e.duration_min}min</div></div></div>`).join('')}
    <div class="card-sm" style="display:flex;gap:12px;align-items:center;border-color:rgba(16,185,129,0.3);"><div class="icon-btn" style="color:var(--primary);"><i data-lucide="flag"></i></div><div><b style="color:var(--text);">${dst}</b><div style="font-size:0.75rem;color:var(--text3);">${txtEnd} : ${Math.round(S.currentSoc)}% SoC</div></div></div>
  </div>`;
  lucide.createIcons();
  saveToHistory(s, planned);
}

// ── NEW TRIP ──────────────────────────────────────────────
function newTrip() {
  S.driveEvents = []; S.selectedRoute = null; S.routes = [];
  S.distTraveled = 0; S.currentSoc = S.soc; S.stopIdx = 0;
  switchScreen('setup');
}

// ── HISTORY ───────────────────────────────────────────────
function saveToHistory(summary, planned) {
  const trips = JSON.parse(localStorage.getItem('eco-history') || '[]');
  trips.unshift({
    id: Date.now(),
    date: new Date().toLocaleString(currentLang==='fr'?'fr-FR':'en-US'),
    vehicle: S.vehicle,
    origin: S.origin?.name?.split(',')[0] || '—',
    dest: S.dest?.name?.split(',')[0] || '—',
    distance_km: summary.total_distance_km,
    total_min: summary.total_time_min,
    energy_kwh: summary.energy_kwh,
    charges: summary.charge_count || 0
  });
  if (trips.length > 50) trips.pop();
  localStorage.setItem('eco-history', JSON.stringify(trips));
}
function getHistory() { return JSON.parse(localStorage.getItem('eco-history') || '[]'); }
function renderHistory() {
  const trips = getHistory();
  const el = document.getElementById('history-list');
  if (!el) return;
  if (!trips.length) { el.innerHTML = `<div class="empty-state"><i data-lucide="bookmark"></i><p>${t('no_history')}</p></div>`; lucide.createIcons(); return; }
  
  el.innerHTML = trips.map(t => {
    const h = Math.floor(t.total_min/60), m = t.total_min%60;
    return `<div class="trip-card">
      <div class="trip-route">${t.origin} <i data-lucide="arrow-right"></i> ${t.dest}</div>
      <div class="trip-date">${t.date} · ${t.vehicle}</div>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
        <span class="pill pill-g"><i data-lucide="navigation"></i> ${t.distance_km} km</span>
        <span class="pill pill-b"><i data-lucide="clock"></i> ${h>0?h+'h':''}${m}m</span>
        <span class="pill pill-y"><i data-lucide="zap"></i> ${t.energy_kwh} kWh</span>
      </div>
      <button onclick="deleteTrip(${t.id})" style="margin-top:12px;background:none;border:none;color:var(--red);font-size:0.75rem;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:4px;"><i data-lucide="trash-2" style="width:14px;height:14px;"></i> Supprimer</button>
    </div>`;
  }).join('');
  lucide.createIcons();
}
function deleteTrip(id) {
  if(!confirm(t('confirm_del'))) return;
  localStorage.setItem('eco-history', JSON.stringify(getHistory().filter(t=>t.id!==id)));
  renderHistory(); updateStatsPanel();
}
function clearAllData() {
  if (!confirm(t('confirm_reset'))) return;
  localStorage.clear(); location.reload();
}
function exportCSV() {
  const trips = getHistory();
  if (!trips.length) return;
  const h = ['Date','Vehicle','From','To','Distance(km)','Duration(min)','Energy(kWh)','Charges'];
  const rows = trips.map(t=>[t.date,t.vehicle,t.origin,t.dest,t.distance_km,t.total_min,t.energy_kwh,t.charges]);
  const csv = [h,...rows].map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href='data:text/csv;charset=utf-8,'+encodeURIComponent('\ufeff'+csv); a.download='ecospeed_export.csv'; a.click();
}

// ── SETTINGS ──────────────────────────────────────────────
function updateStatsPanel() {
  const trips = getHistory();
  const el = document.getElementById('stats-panel');
  if (!el) return;
  if (!trips.length) { el.innerHTML = '—'; return; }
  const dist = trips.reduce((s,t)=>s+t.distance_km,0);
  const energy = trips.reduce((s,t)=>s+t.energy_kwh,0);
  
  const lblDist = currentLang === 'fr' ? 'Distance totale' : 'Total Distance';
  const lblEner = currentLang === 'fr' ? 'Énergie totale' : 'Total Energy';
  const lblTrip = currentLang === 'fr' ? 'Trajets' : 'Trips';
  
  el.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div class="card-sm" style="text-align:center;"><div style="font-size:1.5rem;font-weight:700;color:var(--text);">${trips.length}</div><div style="font-size:0.75rem;color:var(--text3);">${lblTrip}</div></div>
      <div class="card-sm" style="text-align:center;"><div style="font-size:1.5rem;font-weight:700;color:var(--text);">${dist.toFixed(0)}</div><div style="font-size:0.75rem;color:var(--text3);">km</div></div>
      <div class="card-sm" style="text-align:center;grid-column:1 / -1;"><div style="font-size:1.5rem;font-weight:700;color:var(--primary);">${energy.toFixed(1)}</div><div style="font-size:0.75rem;color:var(--text3);">${lblEner} (kWh)</div></div>
    </div>
  `;
}

function haversine(la1,lo1,la2,lo2) {
  const R=6371,dLat=(la2-la1)*Math.PI/180,dLon=(lo2-lo1)*Math.PI/180;
  const a=Math.sin(dLat/2)**2+Math.cos(la1*Math.PI/180)*Math.cos(la2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
