"""Banc de test de la carte Android : l'app entière avec la famille fictive (tests/qa/mock.js), et une fausse base
qui note les écritures des boutons. GET /_ops les renvoie, GET /_statut?401 change la réponse. Usage : serve.py [port]"""
import http.server, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OPS, STATUT = [], [0]
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
    def end_headers(self): self.send_header("Cache-Control", "no-store"); super().end_headers()
    def rep(self, t, body, code=200):
        self.send_response(code); self.send_header("Content-Type", t); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        p, _, q = self.path.partition("?")
        if p in ("/", "/index.html"):
            t = open(ROOT + "/index.html", encoding="utf-8").read()
            t = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', "", t)
            return self.rep("text/html; charset=utf-8", t.replace('<script src="js/config.js"></script>', '<script src="tests/qa/mock.js"></script><script src="js/config.js"></script>', 1).encode())
        # La page garde la famille fictive ; seuls les boutons de la carte écrivent dans la fausse base d'ici
        if p == "/js/carte.js":
            t = open(ROOT + "/js/carte.js", encoding="utf-8").read(); assert t.count("auth.url +") == 1
            return self.rep("text/javascript", t.replace("auth.url +", f'"http://localhost:{PORT}" +').encode())
        if p == "/tests/qa/mock.js":
            t = open(ROOT + "/tests/qa/mock.js", encoding="utf-8").read(); assert t.count("navigator.serviceWorker.register = ") == 1
            return self.rep("text/javascript", t.replace("navigator.serviceWorker.register = ", "window.__sansSW = ").encode())
        if p == "/_ops": return self.rep("application/json", json.dumps(OPS).encode())
        if p == "/_statut": STATUT[0] = int(q or 0); return self.rep("text/plain", b"ok")
        return super().do_GET()
    def ecrit(self):
        b = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"null")
        if self.path.startswith("/rest/v1/events"):
            if STATUT[0]: return self.rep("application/json", b"{}", STATUT[0])
            OPS.append({"m": self.command, "url": self.path, "corps": b, "jeton": bool(self.headers.get("Authorization"))})
        self.rep("application/json", b"", 201 if self.command == "POST" else 200)
    do_POST = do_PATCH = ecrit
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
http.server.ThreadingHTTPServer.allow_reuse_address = True
http.server.ThreadingHTTPServer(("0.0.0.0", PORT), H).serve_forever()
