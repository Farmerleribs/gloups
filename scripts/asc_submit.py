"""Soumet une version de l'app iPhone à la revue Apple, via l'API App Store Connect.
Étapes : attendre que le build soit traité, créer (ou reprendre) la version, écrire les nouveautés,
rattacher le build, déclarer le chiffrement, puis envoyer à la revue.
Variables : ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8, VERSION (« etat » : seulement lire l'état des versions), BUILD, NOTES (texte « Nouveautés », fr-FR), SUBMIT (true/false),
SCREENSHOTS (dossier du dépôt : ses PNG 1320 × 2868 remplacent les captures iPhone 6,9 pouces de la fiche, dans l'ordre des noms)."""
import glob, hashlib, json, os, sys, time, urllib.request, urllib.error
import jwt  # PyJWT

API = "https://api.appstoreconnect.apple.com"
BUNDLE = "info.gloups.app"
V, B, NOTES = os.environ["VERSION"], os.environ["BUILD"], os.environ.get("NOTES", "").strip()
SUBMIT = os.environ.get("SUBMIT", "true") == "true"
REPLACE = os.environ.get("REPLACE", "false") == "true"  # retirer la soumission en attente, pour changer de build ou la remplacer par la version suivante
MANUAL = os.environ.get("MANUAL", "false") == "true"    # une fois acceptée, la version attend d'être publiée à la main
RELEASE = os.environ.get("RELEASE", "").strip()         # version acceptée à publier d'abord (définitif)
SHOTS = os.environ.get("SCREENSHOTS", "").strip()

def token():
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"},
                      os.environ["ASC_KEY_P8"], algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})

def call(method, path, body=None, ok=(200, 201, 204)):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        msg = e.read().decode()
        if e.code in ok: return {}
        print(f"ERREUR {method} {path} -> {e.code}\n{msg}"); raise

def step(t): print("\n== " + t, flush=True)

step("App")
app = call("GET", f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0]; AID = app["id"]; print(AID, app["attributes"]["name"])

if V == "etat":   # lecture seule : où en sont les versions chez Apple
    for v in call("GET", f"/v1/apps/{AID}/appStoreVersions?limit=5&include=build")["data"]:
        print(v["attributes"]["versionString"], v["attributes"]["appStoreState"], v["attributes"]["createdDate"])
    for r in call("GET", f"/v1/reviewSubmissions?filter[app]={AID}&filter[platform]=IOS&limit=10")["data"]:
        print("soumission", r["attributes"]["state"], r["attributes"].get("submittedDate"))
    for b in call("GET", f"/v1/builds?filter[app]={AID}&sort=-uploadedDate&limit=3")["data"]:
        print("build", b["attributes"]["version"], b["attributes"]["processingState"])
    sys.exit(0)

if RELEASE:
    step(f"Publication de la {RELEASE}")
    old = call("GET", f"/v1/apps/{AID}/appStoreVersions?filter[versionString]={RELEASE}&filter[platform]=IOS")["data"][0]
    st = old["attributes"]["appStoreState"]; print("état :", st)
    if st == "PENDING_DEVELOPER_RELEASE":
        call("POST", "/v1/appStoreVersionReleaseRequests", {"data": {"type": "appStoreVersionReleaseRequests",
            "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": old["id"]}}}}})
    for i in range(60):
        st = call("GET", f"/v1/appStoreVersions/{old['id']}")["data"]["attributes"]["appStoreState"]; print("état :", st, flush=True)
        if st == "READY_FOR_SALE": break
        if st not in ("PENDING_DEVELOPER_RELEASE", "PROCESSING_FOR_APP_STORE", "PROCESSING_FOR_DISTRIBUTION"): sys.exit("État inattendu : " + st)
        time.sleep(20)
    else:
        sys.exit(f"La {RELEASE} n'est pas encore en ligne après 20 min")

step(f"Build {V} ({B}) : attente du traitement par Apple")
build = None
for i in range(60):
    r = call("GET", f"/v1/builds?filter[app]={AID}&filter[version]={B}&filter[preReleaseVersion.version]={V}&limit=5")
    if r["data"]:
        build = r["data"][0]; st = build["attributes"]["processingState"]; print("état :", st)
        if st == "VALID": break
        if st in ("FAILED", "INVALID"): sys.exit("Build refusé par Apple : " + st)
    else:
        print("pas encore visible")
    time.sleep(30)
else:
    sys.exit("Build toujours en traitement après 30 min")
BID = build["id"]

step("Chiffrement : uniquement le HTTPS standard (exempté)")
if build["attributes"].get("usesNonExemptEncryption") is None:
    call("PATCH", f"/v1/builds/{BID}", {"data": {"type": "builds", "id": BID, "attributes": {"usesNonExemptEncryption": False}}})
print("ok")

def withdraw(vid):   # retirer la soumission en attente : la version redevient modifiable, l'examen repartira du début
    for sub in call("GET", f"/v1/reviewSubmissions?filter[app]={AID}&filter[state]=WAITING_FOR_REVIEW,IN_REVIEW&filter[platform]=IOS")["data"]:
        call("PATCH", f"/v1/reviewSubmissions/{sub['id']}", {"data": {"type": "reviewSubmissions", "id": sub["id"], "attributes": {"canceled": True}}})
        print("retirée :", sub["id"])
    for i in range(40):
        st = call("GET", f"/v1/appStoreVersions/{vid}")["data"]["attributes"]["appStoreState"]; print("état de la version :", st)
        if st not in ("WAITING_FOR_REVIEW", "IN_REVIEW"): return
        time.sleep(15)
    sys.exit("La soumission est toujours en attente après 10 min : rien d'autre n'a été changé")

step(f"Version {V}")
vs = call("GET", f"/v1/apps/{AID}/appStoreVersions?filter[versionString]={V}&filter[platform]=IOS")["data"]
# Apple n'accepte qu'une version à la fois : celle qui attend son examen cède sa place, et prend le nouveau numéro
old = [] if vs or not REPLACE else [v for v in call("GET", f"/v1/apps/{AID}/appStoreVersions?filter[platform]=IOS&limit=5")["data"]
                                    if v["attributes"]["appStoreState"] in ("WAITING_FOR_REVIEW", "IN_REVIEW")]
if vs:
    VID = vs[0]["id"]; print("déjà créée :", VID, vs[0]["attributes"]["appStoreState"])
elif old:
    VID, was = old[0]["id"], old[0]["attributes"]["versionString"]
    if old[0]["attributes"]["appStoreState"] == "IN_REVIEW": sys.exit(f"La {was} est en cours d'examen : on la laisse finir, rien n'a été changé")
    if not NOTES: sys.exit(f"Il faut les nouveautés de la {V} : sans elles, celles de la {was} resteraient. Rien n'a été changé")
    withdraw(VID)
    call("PATCH", f"/v1/appStoreVersions/{VID}", {"data": {"type": "appStoreVersions", "id": VID,
        "attributes": {"versionString": V, "releaseType": "MANUAL" if MANUAL else "AFTER_APPROVAL"}}})
    print(f"la {was} devient la {V} :", VID)
else:
    VID = call("POST", "/v1/appStoreVersions", {"data": {"type": "appStoreVersions",
        "attributes": {"platform": "IOS", "versionString": V, "releaseType": "MANUAL" if MANUAL else "AFTER_APPROVAL"},
        "relationships": {"app": {"data": {"type": "apps", "id": AID}}}}})["data"]["id"]; print("créée :", VID)

if NOTES:
    step("Nouveautés")
    for loc in call("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations")["data"]:
        call("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"], "attributes": {"whatsNew": NOTES}}})
        print(loc["attributes"]["locale"], "ok")

if SHOTS:
    files = sorted(glob.glob(os.path.join(SHOTS, "*.png")))
    if not files: sys.exit("Aucune capture PNG dans " + SHOTS)
    step(f"Captures iPhone 6,9 pouces : {len(files)} depuis {SHOTS}")
    for loc in call("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations")["data"]:
        LID = loc["id"]; print(loc["attributes"]["locale"])
        sets = call("GET", f"/v1/appStoreVersionLocalizations/{LID}/appScreenshotSets?filter[screenshotDisplayType]=APP_IPHONE_67")["data"]
        SET = sets[0]["id"] if sets else call("POST", "/v1/appScreenshotSets", {"data": {"type": "appScreenshotSets",
            "attributes": {"screenshotDisplayType": "APP_IPHONE_67"},
            "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": LID}}}}})["data"]["id"]
        for old in call("GET", f"/v1/appScreenshotSets/{SET}/appScreenshots?limit=50")["data"]:
            call("DELETE", f"/v1/appScreenshots/{old['id']}"); print("  retirée :", old["attributes"].get("fileName"))
        ids = []
        for f in files:
            data = open(f, "rb").read()
            shot = call("POST", "/v1/appScreenshots", {"data": {"type": "appScreenshots",
                "attributes": {"fileName": os.path.basename(f), "fileSize": len(data)},
                "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": SET}}}}})["data"]
            for op in shot["attributes"]["uploadOperations"]:
                part = data[op["offset"]:op["offset"] + op["length"]]
                req = urllib.request.Request(op["url"], method=op["method"], data=part,
                                             headers={h["name"]: h["value"] for h in op["requestHeaders"]})
                urllib.request.urlopen(req).read()
            call("PATCH", f"/v1/appScreenshots/{shot['id']}", {"data": {"type": "appScreenshots", "id": shot["id"],
                "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
            ids.append(shot["id"]); print("  envoyée :", os.path.basename(f))
        call("PATCH", f"/v1/appScreenshotSets/{SET}/relationships/appScreenshots",
             {"data": [{"type": "appScreenshots", "id": i} for i in ids]})
        for i in range(40):
            states = [x["attributes"]["assetDeliveryState"]["state"] for x in call("GET", f"/v1/appScreenshotSets/{SET}/appScreenshots?limit=50")["data"]]
            print("  traitement :", states.count("COMPLETE"), "/", len(states))
            if "FAILED" in states: sys.exit("Apple a refusé une capture")
            if all(st == "COMPLETE" for st in states): break
            time.sleep(10)

if REPLACE and not old:
    step("Retrait de la soumission en attente (pour changer de build)")
    withdraw(VID)

step("Rattacher le build")
call("PATCH", f"/v1/appStoreVersions/{VID}/relationships/build", {"data": {"type": "builds", "id": BID}})
print("ok")

if not SUBMIT:
    print("\nVersion prête, non soumise (SUBMIT=false)."); sys.exit(0)

step("Envoi à la revue")
subs = call("GET", f"/v1/reviewSubmissions?filter[app]={AID}&filter[state]=READY_FOR_REVIEW,UNRESOLVED_ISSUES&filter[platform]=IOS")["data"]
SID = subs[0]["id"] if subs else call("POST", "/v1/reviewSubmissions", {"data": {"type": "reviewSubmissions",
    "attributes": {"platform": "IOS"}, "relationships": {"app": {"data": {"type": "apps", "id": AID}}}}})["data"]["id"]
call("POST", "/v1/reviewSubmissionItems", {"data": {"type": "reviewSubmissionItems", "relationships": {
    "reviewSubmission": {"data": {"type": "reviewSubmissions", "id": SID}},
    "appStoreVersion": {"data": {"type": "appStoreVersions", "id": VID}}}}}, ok=(200, 201, 409))
r = call("PATCH", f"/v1/reviewSubmissions/{SID}", {"data": {"type": "reviewSubmissions", "id": SID, "attributes": {"submitted": True}}})
print("Soumis à la revue :", (r.get("data") or {}).get("attributes", {}).get("state", "?"))
