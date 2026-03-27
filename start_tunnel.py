import subprocess
import sys

def start_tunnel():
    with open('tunnel.log', 'w') as log:
        log.write("Starting serveo tunnel...\n")
    
    # Use serveo.net for instant HTTP tunnel
    p = subprocess.Popen(["ssh", "-o", "StrictHostKeyChecking=no", "-R", "80:localhost:5000", "serveo.net"], 
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    
    with open('tunnel.log', 'a') as log:
        for _ in range(50):
            line = p.stdout.readline()
            if line:
                log.write(line)
                log.flush()
                # Stop parsing once we see the forward URL
                if "http" in line and "serveo" in line:
                    break
    
    # CRITICAL: Keep the process alive so the tunnel doesn't close!
    p.wait()

if __name__ == "__main__":
    start_tunnel()
