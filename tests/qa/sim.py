"""Choisit un iPhone récent dans les simulateurs installés, le démarre et écrit udid, version et nom pour GitHub Actions."""
import json, os, re, subprocess, sys, time

data = json.loads(subprocess.check_output(["xcrun", "simctl", "list", "devices", "available", "-j"]))
best = None
for runtime, devs in data["devices"].items():
    m = re.search(r"iOS-(\d+)-(\d+)", runtime)
    if not m:
        continue
    ver = (int(m.group(1)), int(m.group(2)))
    for d in devs:
        n = d["name"]
        if not n.startswith("iPhone") or "SE" in n:
            continue
        score = (ver, "Pro Max" not in n and "Plus" not in n, "Pro" not in n, n)
        if best is None or score > best[0]:
            best = (score, d["udid"], "%d.%d" % ver, n)
if not best:
    sys.exit("Aucun simulateur d'iPhone disponible")
_, udid, ver, name = best
print("Simulateur choisi :", name, "iOS", ver, udid)
subprocess.call(["xcrun", "simctl", "boot", udid])
subprocess.check_call(["xcrun", "simctl", "bootstatus", udid, "-b"])
# iPhone en français (clavier AZERTY, virgule décimale, pas de bandeau « Traduction disponible »)
# et bulles d'aide de Safari masquées (« View Bookmarks... » sur les captures)
def spawn(*a):
    subprocess.call(["xcrun", "simctl", "spawn", udid] + list(a))
spawn("defaults", "write", "-g", "AppleLanguages", "-array", "fr-FR")
spawn("defaults", "write", "-g", "AppleLocale", "-string", "fr_FR")
for dom in ("-g", "com.apple.mobilesafari"):
    spawn("defaults", "write", dom, "com.apple.TipKit.HideAllTips", "-bool", "YES")
subprocess.call(["xcrun", "simctl", "shutdown", udid])
subprocess.call(["xcrun", "simctl", "boot", udid])
subprocess.check_call(["xcrun", "simctl", "bootstatus", udid, "-b"])
# Fenêtre du simulateur ouverte : rendu continu et clavier à l'écran (pas de clavier matériel)
subprocess.call(["open", "-a", "Simulator", "--args", "-CurrentDeviceUDID", udid])
time.sleep(8)
subprocess.call(["xcrun", "simctl", "status_bar", udid, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100"])
# Un simulateur neuf peut rester en « migration de données » : on attend que Safari s'ouvre vraiment
t0 = time.time()
while time.time() - t0 < 900:
    if subprocess.call(["xcrun", "simctl", "launch", udid, "com.apple.mobilesafari"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0:
        print("Safari s'ouvre après %d s" % (time.time() - t0)); time.sleep(5)
        subprocess.call(["xcrun", "simctl", "terminate", udid, "com.apple.mobilesafari"])
        break
    time.sleep(10)
else:
    print("Safari ne s'ouvre toujours pas après 15 min")
with open(os.environ.get("GITHUB_OUTPUT", "/dev/stdout"), "a") as f:
    f.write("udid=%s\nversion=%s\nname=%s\n" % (udid, ver, name))
