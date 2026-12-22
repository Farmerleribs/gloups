"""Soumet une version de l'app iPhone à la revue Apple, via l'API App Store Connect.
Étapes : attendre que le build soit traité, créer (ou reprendre) la version, écrire les nouveautés,
rattacher le build, déclarer le chiffrement, puis envoyer à la revue.
Variables : ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8, VERSION, BUILD, NOTES (texte « Nouveautés », fr-FR), SUBMIT (true/false)."""
import json, os, sys, time, urllib.request, urllib.error
import jwt  # PyJWT

API = "https://api.appstoreconnect.apple.com"
BUNDLE = "info.gloups.app"
V, B, NOTES = os.environ["VERSION"], os.environ["BUILD"], os.environ.get("NOTES", "").strip()
SUBMIT = os.environ.get("SUBMIT", "true") == "true"
REPLACE = os.environ.get("REPLACE", "false") == "true"  # retirer la soumission en attente pour changer de build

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

step(f"Version {V}")
vs = call("GET", f"/v1/apps/{AID}/appStoreVersions?filter[versionString]={V}&filter[platform]=IOS")["data"]
if vs:
    VID = vs[0]["id"]; print("déjà créée :", VID, vs[0]["attributes"]["appStoreState"])
else:
    VID = call("POST", "/v1/appStoreVersions", {"data": {"type": "appStoreVersions",
        "attributes": {"platform": "IOS", "versionString": V, "releaseType": "AFTER_APPROVAL"},
        "relationships": {"app": {"data": {"type": "apps", "id": AID}}}}})["data"]["id"]; print("créée :", VID)

if NOTES:
    step("Nouveautés")
    for loc in call("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations")["data"]:
        call("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"], "attributes": {"whatsNew": NOTES}}})
        print(loc["attributes"]["locale"], "ok")

if REPLACE:
    step("Retrait de la soumission en attente (pour changer de build)")
    for sub in call("GET", f"/v1/reviewSubmissions?filter[app]={AID}&filter[state]=WAITING_FOR_REVIEW,IN_REVIEW&filter[platform]=IOS")["data"]:
        call("PATCH", f"/v1/reviewSubmissions/{sub['id']}", {"data": {"type": "reviewSubmissions", "id": sub["id"], "attributes": {"canceled": True}}})
        print("retirée :", sub["id"])
    for i in range(40):
        st = call("GET", f"/v1/appStoreVersions/{VID}")["data"]["attributes"]["appStoreState"]; print("état de la version :", st)
        if st not in ("WAITING_FOR_REVIEW", "IN_REVIEW"): break
        time.sleep(15)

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
