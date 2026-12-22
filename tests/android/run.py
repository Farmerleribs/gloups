#!/usr/bin/env python3
"""Vraies captures de la carte Gloups sur un Android simulé : vrai Chrome, vrai écran verrouillé, vrais touchers.
Usage (émulateur démarré, image google_apis) : python3 tests/android/run.py <dossier de sortie>"""
import json, os, re, subprocess, sys, time, urllib.request
import xml.etree.ElementTree as ET
import websocket

OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
URL = "http://localhost:8765/"
CHROME = "com.android.chrome"
report = {"etapes": [], "problemes": []}

def sh(cmd, check=False):
    r = subprocess.run(["adb", "shell", cmd], capture_output=True, text=True, timeout=90)
    if check and r.returncode: raise RuntimeError(cmd + " : " + r.stderr)
    return r.stdout.strip()
def adb(*a): return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=180).stdout.strip()

def shot(name, note="", zones=True):
    with open(f"{OUT}/{name}.png", "wb") as f: subprocess.run(["adb", "exec-out", "screencap -p"], stdout=f, timeout=60)
    report["etapes"].append({"capture": name, "note": note, "verrouille": locked(), "zones": zones and {n.get("text") or n.get("content-desc"): n.get("bounds") for n in nodes() if (n.get("text") or n.get("content-desc")) and (n.get("clickable") == "true" or n.get("class", "").endswith(("Button", "TextView")))} or {}}); print("capture", name, note, flush=True)

def nodes():
    for _ in range(3):
        sh("rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml")
        x = sh("cat /sdcard/u.xml")
        if x.startswith("<?xml"):
            open(f"{OUT}/dernier-ecran.xml", "w").write(x); return list(ET.fromstring(x).iter("node"))
        time.sleep(1)
    return []
def find(rx, tries=6, attr=("text", "content-desc")):
    for _ in range(tries):
        for n in nodes():
            if any(re.search(rx, n.get(a) or "", re.I) for a in attr):
                b = list(map(int, re.findall(r"-?\d+", n.get("bounds"))))
                if b[2] > b[0] and b[3] > b[1]: return (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
        time.sleep(1)
    return None
def tap(rx, tries=6, attr=("text", "content-desc"), wait=2.5):
    p = find(rx, tries, attr)
    if not p: report["problemes"].append("introuvable : " + rx); print("introuvable", rx, flush=True); return False
    sh(f"input tap {p[0]} {p[1]}"); time.sleep(wait); return True
def texts(): return [t for n in nodes() for t in (n.get("text"), n.get("content-desc")) if t]
def locked(): return "mDreamingLockscreen=true" in sh("dumpsys window | grep mDreamingLockscreen") or "isKeyguardShowing=true" in sh("dumpsys window | grep isKeyguardShowing")

class Page:
    def __init__(self):
        adb("forward", "tcp:9222", "localabstract:chrome_devtools_remote")
        for _ in range(40):
            try:
                t = [x for x in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=5)) if x.get("url", "").startswith(URL)]
                if t: self.ws = websocket.create_connection(t[0]["webSocketDebuggerUrl"], timeout=60, suppress_origin=True); self.i = 0; return
            except Exception as e: last = e
            time.sleep(2)
        raise RuntimeError("Chrome injoignable")
    def js(self, code, wait=True):
        self.i += 1
        self.ws.send(json.dumps({"id": self.i, "method": "Runtime.evaluate", "params": {"expression": code, "awaitPromise": wait, "returnByValue": True, "userGesture": True}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("id") == self.i: return m.get("result", {}).get("result", {}).get("value", m)

def open_page():
    sh(f"am start -a android.intent.action.VIEW -d '{URL}' {CHROME}"); time.sleep(6); return Page()
def lock():
    sh("input keyevent 223"); time.sleep(2); sh("input keyevent 224"); time.sleep(3)
def unlock(pin=None):
    sh("input keyevent 224; wm dismiss-keyguard"); time.sleep(2)
    if pin: sh(f"input text {pin}; input keyevent 66"); time.sleep(2)
CHEVRON = None
def expand_chrono():
    """Déplie sans lire l'écran : le chevron est au même endroit que sur la carte au repos."""
    sh(f"input tap {CHEVRON[0]} {CHEVRON[1]}"); time.sleep(2)
def sombre(on): sh("cmd uimode night " + ("yes" if on else "no")); time.sleep(3)
def expand():
    # Déplie la notification si ses boutons ne sont pas visibles
    if find(r"^(Repas|Arrêter|Réveil)$", 1): return True
    p = find(r"^(Développer|Expand)$", 2)
    if p:
        global CHEVRON; CHEVRON = p
        sh(f"input tap {p[0]} {p[1]}"); time.sleep(2)
    return bool(find(r"^(Repas|Arrêter|Réveil)$", 2))

def preparer():
    report["android"] = sh("getprop ro.build.version.release"); report["appareil"] = sh("getprop ro.product.model")
    # Téléphone en français, heure de Paris
    adb("root"); time.sleep(3); adb("wait-for-device")
    sh("setprop persist.sys.locale fr-FR; stop; sleep 2; start"); time.sleep(20)
    for _ in range(60):
        if sh("getprop sys.boot_completed") == "1" and "Error" not in sh("service check activity"): break
        time.sleep(2)
    time.sleep(15)
    sh("cmd alarm set-timezone Europe/Paris; settings put system screen_off_timeout 1800000; settings put system time_12_24 24; settings put global heads_up_notifications_enabled 0")
    sh("settings put secure lock_screen_show_notifications 1; settings put secure lock_screen_allow_private_notifications 1")
    report["chrome"] = sh(f"dumpsys package {CHROME} | grep -m1 versionName").split("=")[-1]
    sh(f"echo 'chrome --disable-fre --no-first-run --no-default-browser-check --remote-allow-origins=*' > /data/local/tmp/chrome-command-line; chmod 644 /data/local/tmp/chrome-command-line; am set-debug-app --persistent {CHROME}")
    sh(f"pm grant {CHROME} android.permission.POST_NOTIFICATIONS")
    adb("reverse", "tcp:8765", "tcp:8765"); unlock()

def ops(): return json.load(urllib.request.urlopen("http://127.0.0.1:8765/_ops"))
def verifie(nom, ok): report.setdefault("controles", {})[nom] = bool(ok); print("OK " if ok else "ÉCHEC", nom, flush=True); ok or report["problemes"].append(nom)

def main():
    """L'app entière, avec la famille fictive : réglage, écran verrouillé, touchers, écritures reçues par la fausse base."""
    global URL
    preparer()
    sh(f"am start -a android.intent.action.VIEW -d '{URL}?fx=nosleep#/reglages' {CHROME}"); time.sleep(12); page = Page()
    page.js("document.querySelector('[role=switch][aria-checked=false]') && [...document.querySelectorAll('[role=switch]')].find(b=>/verrouill/.test(b.textContent)).scrollIntoView({block:'center'})"); time.sleep(1); shot("00-reglage")
    page.js("[...document.querySelectorAll('[role=switch]')].find(b=>/verrouill/.test(b.textContent)).click()", wait=False); time.sleep(3); shot("01-demande-autorisation")
    tap(r"^(Autoriser|Allow)$"); time.sleep(2); shot("02-reglage-active")
    sh("locksettings set-pin 1234"); time.sleep(2)
    sh("input keyevent 3"); time.sleep(2)  # écran d'accueil : sinon Android relance aussitôt Chrome, resté au premier plan
    lock(); shot("03-verrouille-tel-quel"); verifie("carte sur l'écran verrouillé", expand()); shot("04-verrouille-depliee")
    # Chrome arrêté : tout passe par le service worker, téléphone verrouillé
    sh(f"kill -9 $(pidof {CHROME})"); time.sleep(3); verifie("Chrome arrêté", sh(f"pidof {CHROME}") == "")
    tap("^Repas$", wait=5); shot("05-repas"); tap(r"^Biberon \d+.ml$"); shot("06-biberon-note"); tap(r"^\+ 30"); shot("07-biberon-corrige")
    o = ops(); verifie("biberon écrit puis corrigé", [x["m"] for x in o] == ["POST", "PATCH"] and o[1]["corps"]["data"]["ml"] == o[0]["corps"][0]["data"]["ml"] + 30)
    time.sleep(21); verifie("retour au repos sans toucher", find("^Couche / Dodo$", 3)); shot("08-retour-au-repos")
    tap("^Couche / Dodo$"); shot("09-autre"); tap("^Couche$"); shot("10-couche"); tap("^Pipi$"); shot("11-couche-notee"); tap("^. ?Selles$"); shot("12-couche-les-deux")
    o = ops(); verifie("une seule couche, pipi et selles", len(o) == 4 and o[3]["corps"]["data"] == {"pee": True, "poo": True})
    tap("^Fermer$"); tap("^Repas$"); tap("^Sein "); shot("13-tetee"); tap("^Changer de sein$"); shot("14-changer-de-sein"); tap("^Arrêter$"); shot("15-arretee")
    o = ops(); verifie("tétée : départ, arrêt, départ, arrêt", [x["m"] for x in o[4:]] == ["POST", "PATCH", "POST", "PATCH"])
    tap("^Couche / Dodo$"); tap("^Dodo$"); shot("16-dodo"); sombre(True); shot("16b-dodo-sombre"); sombre(False); tap("^Réveil$"); shot("17-reveil")
    o = ops(); verifie("dodo : départ, arrêt", [x["m"] for x in o[8:]] == ["POST", "PATCH"])
    # Base injoignable : gardé sur le téléphone et dit
    urllib.request.urlopen("http://127.0.0.1:8765/_statut?503"); tap("^Couche / Dodo$"); tap("^Couche$"); tap("^Selles$"); shot("18-hors-ligne")
    verifie("hors ligne annoncé", find("Gardé sur ce téléphone", 2)); verifie("toujours verrouillé", locked())
    urllib.request.urlopen("http://127.0.0.1:8765/_statut?0"); n = len(ops())
    unlock("1234"); sh(f"am start -a android.intent.action.VIEW -d '{URL}?fx=nosleep#/' {CHROME}"); time.sleep(14)
    verifie("envoyé à la réouverture", len(ops()) == n + 1); shot("19-app-rouverte")
    sh("locksettings clear --old 1234"); report["ecritures"] = ops()

def natif():
    """Le second prototype : une petite app Android, avec la carte de l'iPhone redessinée."""
    pkg = "info.gloups.proto"
    sh(f"am force-stop {CHROME}"); time.sleep(1)  # retire la carte web, pour photographier l'app seule
    print(adb("install", "-r", "-g", sys.argv[2]), flush=True)
    sh("cmd notification cancel_all 2>/dev/null; locksettings set-pin 1234")
    def etat(args=""): sh(f"am broadcast -n {pkg}/.Etat {args}"); time.sleep(2)
    etat(); lock(); shot("20-app-tel-quel", "App : écran allumé, rien touché"); expand(); shot("21-app-repos")
    tap("^Repas$"); shot("22-app-repas"); tap("^Biberon$"); shot("23-app-gouttes")
    p = find(r"^120( ml)?$", 3)
    if p: sh(f"input tap {p[0]} {p[1]}"); time.sleep(.7); shot("24-app-note"); time.sleep(3); shot("25-app-retour")
    report["app_toujours_verrouille"] = locked()
    tap("^Couche$"); shot("26-app-couche")
    tap("^Pipi$", wait=.7); shot("26b-app-couche-notee", zones=False); time.sleep(3)
    sombre(True); shot("26c-app-repos-sombre"); sombre(False)
    for nom, args in (("27-app-tetee", "--es run g --el depuis 8"), ("28-app-dodo", "--es run sommeil --el depuis 42")):
        etat(args); lock(); shot(nom + "-repliee", zones=False); expand_chrono(); shot(nom, zones=False)
    # Balayer la carte sur l'écran verrouillé : elle doit rester
    etat(); lock(); p = find("^Dernier repas$", 3)
    if p: sh(f"input swipe 250 {p[1]} 1060 {p[1]} 150"); time.sleep(2); report["app_resiste_au_balayage"] = bool(find("^Dernier repas$", 2))
    # Film du parcours
    etat(); lock(); expand()
    f = subprocess.Popen(["adb", "shell", "screenrecord --time-limit 24 --bit-rate 6000000 /sdcard/f.mp4"]); time.sleep(2)
    for rx in ("^Repas$", "^Biberon$", r"^120( ml)?$"): tap(rx, wait=1.2)
    f.wait(60); time.sleep(2); adb("pull", "/sdcard/f.mp4", f"{OUT}/app-parcours.mp4")
    sh("locksettings clear --old 1234")

def essai(f):
    try: f()
    except Exception as e:
        import traceback; traceback.print_exc(); report["problemes"].append(f.__name__ + " : " + repr(e)); shot("99-erreur-" + f.__name__)
try:
    essai(main)
    if len(sys.argv) > 2: essai(natif)  # prototype d'app, seulement si on donne l'APK
except Exception as e:
    import traceback; traceback.print_exc(); report["problemes"].append(repr(e)); shot("99-erreur")
finally:
    json.dump(report, open(f"{OUT}/rapport.json", "w"), ensure_ascii=False, indent=1); print(json.dumps(report, ensure_ascii=False, indent=1))
    sys.exit(1 if report['problemes'] else 0)
