"""Gloups : revue complète de l'app, écran par écran et geste par geste.

  python3 tests/qa/run.py --engine webkit|chromium [--device se|15|max|mini|all] [--base http://localhost:8765]
  python3 tests/qa/run.py --engine ios --udid <simulateur>     (Safari iOS dans le simulateur, via Appium)

Chaque étape : action, puis contrôles automatiques (__qa.check dans mock.js), attentes propres à l'étape, capture.
Résultat : tests/qa/out/<moteur>-<appareil>/report.json + captures. Code de sortie 1 si un problème est trouvé."""
import argparse, json, os, sys, time, traceback

HERE = os.path.dirname(os.path.abspath(__file__))
DEVICES = {
    "mini": (320, 568), "se": (375, 667), "15": (393, 852), "max": (430, 932),
}
IOS_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"


# ---------------------------------------------------------------- pilotes
class PlaywrightDriver:
    name = "pw"

    def __init__(self, engine, size, base):
        from playwright.sync_api import sync_playwright
        self.base = base
        self._p = sync_playwright().start()
        kind = {"webkit": self._p.webkit, "chromium": self._p.chromium}[engine]
        opts = {}
        if engine == "chromium" and os.path.exists("/usr/bin/google-chrome"):
            opts["executable_path"] = "/usr/bin/google-chrome"
        self.browser = kind.launch(**opts)
        ctx_opts = dict(viewport={"width": size[0], "height": size[1]}, device_scale_factor=2, has_touch=True, user_agent=IOS_UA, locale="fr-FR", timezone_id="Europe/Paris")
        if engine == "chromium":
            ctx_opts["is_mobile"] = True
        self.ctx = self.browser.new_context(**ctx_opts)
        self.page = self.ctx.new_page()
        self.page.set_default_timeout(8000)
        try:  # mise en route du navigateur (le tout premier chargement est lent)
            self.page.goto(base + "/tests/qa/blank.html", timeout=60000)
        except Exception:
            pass

    def open(self, qs, hashp=""):
        try:
            self.page.goto(self.base + "/?" + qs + hashp, wait_until="domcontentloaded", timeout=30000)
        except Exception:  # premier lancement du navigateur parfois lent : un second essai
            self.page.goto(self.base + "/?" + qs + hashp, wait_until="domcontentloaded", timeout=45000)
        self.page.wait_for_selector("main", timeout=20000)
        self.wait(900)

    def js(self, expr, *args):
        return self.page.evaluate("(a) => { const arguments_ = a; return (" + expr + "); }", list(args)) if args else self.page.evaluate("() => (" + expr + ")")

    def gesture(self, sel, **o):
        return self.page.evaluate("(a) => __qa.gesture(a[0], a[1])", [sel, o])

    def drag(self, sel, **o):  # vrai doigt quand c'est possible, sinon geste simulé
        return self.gesture(sel, **o)

    def tap(self, sel):
        # force : les bulles du + flottent en continu, elles ne sont jamais « immobiles »
        self.page.locator(sel).first.click(force=True)

    def type(self, sel, text):
        loc = self.page.locator(sel).first
        loc.click()
        self.page.keyboard.type(text, delay=20)

    def exists(self, sel):
        return self.page.locator(sel).count() > 0

    def wait(self, ms):
        self.page.wait_for_timeout(ms)

    def shot(self, path):
        self.page.screenshot(path=path)

    def close(self):
        try:
            self.browser.close(); self._p.stop()
        except Exception:
            pass


class IOSDriver:
    """Safari iOS dans le simulateur, piloté par Appium (XCUITest). Taps, glissés et clavier sont de vrais gestes iOS."""
    name = "ios"

    def __init__(self, udid, base, platform_version=None, device_name=None):
        from appium import webdriver
        from appium.options.ios import XCUITestOptions
        o = XCUITestOptions()
        o.browser_name = "Safari"
        o.udid = udid
        if platform_version: o.platform_version = platform_version
        if device_name: o.device_name = device_name
        o.set_capability("appium:connectHardwareKeyboard", False)  # clavier à l'écran, comme sur un vrai iPhone
        o.set_capability("appium:safariInitialUrl", base + "/tests/qa/blank.html")
        o.set_capability("appium:newCommandTimeout", 600)
        o.set_capability("appium:wdaLaunchTimeout", 240000)
        o.set_capability("appium:safariIgnoreFraudWarning", True)
        o.set_capability("appium:simulatorStartupTimeout", 240000)
        o.set_capability("appium:webviewConnectTimeout", 90000)   # premier lancement de Safari lent sur un simulateur neuf
        o.set_capability("appium:webviewConnectRetries", 30)
        o.set_capability("appium:safariLogAllCommunication", False)
        try:
            from appium.webdriver.client_config import AppiumClientConfig
            cfg = AppiumClientConfig(remote_server_addr="http://127.0.0.1:4723", timeout=900)
            self.d = webdriver.Remote(options=o, client_config=cfg)
        except ImportError:
            self.d = webdriver.Remote("http://127.0.0.1:4723", options=o)
        self.d.set_script_timeout(30)
        self.base = base
        self.udid = udid
        self._wv = None

    # contexte web / natif
    def _web(self):
        ctxs = [c for c in self.d.contexts if c != "NATIVE_APP"]
        if ctxs and self.d.current_context != ctxs[-1]:
            self.d.switch_to.context(ctxs[-1])

    def _native(self):
        if self.d.current_context != "NATIVE_APP":
            self.d.switch_to.context("NATIVE_APP")

    def open(self, qs, hashp=""):
        self._web()
        self.d.get(self.base + "/?" + qs + hashp)
        for _ in range(60):
            try:
                if self.d.execute_script("return !!document.querySelector('main')"):
                    break
            except Exception:
                pass
            time.sleep(0.25)
        self._wv = None
        self.wait(900)

    def js(self, expr, *args):
        self._web()
        return self.d.execute_script("var arguments_ = arguments; return (" + expr + ");", *args)

    def gesture(self, sel, **o):
        self._web()
        return self.d.execute_async_script("var cb = arguments[arguments.length - 1]; __qa.gesture(arguments[0], arguments[1]).then(cb);", sel, o)

    def _webview_origin(self):
        # Position de la page dans l'écran du simulateur (en points iOS = pixels CSS)
        self._web()
        info = self.d.execute_script("return [window.innerWidth, window.innerHeight, window.visualViewport ? visualViewport.offsetTop : 0];")
        self._native()
        from appium.webdriver.common.appiumby import AppiumBy
        wv = self.d.find_element(AppiumBy.CLASS_NAME, "XCUIElementTypeWebView")
        r = wv.rect
        self._web()
        return r["x"], r["y"], info

    def _point(self, sel, fx=0.5, fy=0.5):
        self._web()
        r = self.d.execute_script("var e = document.querySelector(arguments[0]); if (!e) return null; var b = e.getBoundingClientRect(); if (b.top < 60 || b.bottom > innerHeight - 110) { e.scrollIntoView({block: 'center'}); b = e.getBoundingClientRect(); } return [b.left, b.top, b.width, b.height];", sel)
        if not r:
            return None
        ox, oy, _ = self._webview_origin()
        return ox + r[0] + r[2] * fx, oy + r[1] + r[3] * fy

    def tap(self, sel):
        p = self._point(sel)
        if p is None:
            raise RuntimeError("absent : " + sel)
        self._native()
        self.d.execute_script("mobile: tap", {"x": p[0], "y": p[1]})
        self._web()

    def drag(self, sel, fx=0.5, fy=0.5, dx=0, dy=0, ms=400, hold=0, **_):
        p = self._point(sel, fx, fy)
        if p is None:
            return "absent: " + sel
        self._native()
        self.d.execute_script("mobile: dragFromToForDuration", {"fromX": p[0], "fromY": p[1], "toX": p[0] + dx, "toY": p[1] + dy, "duration": max(0.5, hold / 1000.0 + 0.1)})
        self._web()
        return "ok"

    def type(self, sel, text):
        self.tap(sel)  # vrai toucher : ouvre le clavier iOS
        time.sleep(0.8)
        self._native()
        from appium.webdriver.common.appiumby import AppiumBy
        try:
            kb = self.d.find_element(AppiumBy.CLASS_NAME, "XCUIElementTypeKeyboard")
            self.d.execute_script("mobile: keys", {"keys": list(text)})
        except Exception:
            self._web()
            self.d.find_element("css selector", sel).send_keys(text)
        self._web()

    def exists(self, sel):
        return bool(self.js("!!document.querySelector(arguments_[0])", sel))

    def wait(self, ms):
        time.sleep(ms / 1000.0)

    def shot(self, path):
        # Capture de tout l'écran du simulateur (barre Safari et clavier compris) : ce que voit vraiment le parent
        os.system('xcrun simctl io %s screenshot "%s" >/dev/null 2>&1' % (self.udid, path))
        if not os.path.exists(path):
            self._native(); self.d.get_screenshot_as_file(path); self._web()

    def close(self):
        try:
            self.d.quit()
        except Exception:
            pass


class SafariIOSDriver:
    """Safari iOS dans le simulateur, piloté par le robot d'Apple (safaridriver). Les touchers passent par WebDriver
    (vrais touchers iOS synthétisés par Safari), les glissés par les gestes simulés du banc, la saisie par le clavier iOS."""
    name = "ios-sd"

    def __init__(self, udid, base, platform_version=None, device_name=None):
        from selenium import webdriver
        from selenium.webdriver.safari.options import Options
        o = Options()
        o.set_capability("platformName", "iOS")
        o.set_capability("safari:useSimulator", True)
        o.set_capability("safari:deviceType", "iPhone")
        if udid: o.set_capability("safari:deviceUDID", udid)
        if platform_version: o.set_capability("safari:platformVersion", platform_version)
        try:
            from selenium.webdriver.remote.client_config import ClientConfig
            self.d = webdriver.Remote("http://127.0.0.1:4444", options=o, client_config=ClientConfig(remote_server_addr="http://127.0.0.1:4444", timeout=300))
        except ImportError:
            self.d = webdriver.Remote("http://127.0.0.1:4444", options=o)
        self.d.set_script_timeout(30)
        self.d.set_page_load_timeout(60)
        self.base, self.udid = base, udid

    def open(self, qs, hashp=""):
        self.d.get(self.base + "/?" + qs + hashp)
        for _ in range(80):
            try:
                if self.d.execute_script("return !!document.querySelector('main')"):
                    break
            except Exception:
                pass
            time.sleep(0.25)
        self.wait(900)

    def js(self, expr, *args):
        return self.d.execute_script("var arguments_ = arguments; return (" + expr + ");", *args)

    def gesture(self, sel, **o):
        return self.d.execute_async_script("var cb = arguments[arguments.length - 1]; __qa.gesture(arguments[0], arguments[1]).then(cb);", sel, o)

    def drag(self, sel, **o):
        return self.gesture(sel, **o)

    def tap(self, sel):
        # Le toucher du robot d'Apple est vu par Safari comme un appui long (aperçu du lien) : toucher simulé
        r = self.gesture(sel)
        if isinstance(r, str) and r.startswith("absent"):
            raise RuntimeError("introuvable : " + sel)

    def type(self, sel, text):
        el = self.d.find_element("css selector", sel)
        el.click(); time.sleep(0.6)
        el.send_keys(text)

    def exists(self, sel):
        return bool(self.js("!!document.querySelector(arguments_[0])", sel))

    def wait(self, ms):
        time.sleep(ms / 1000.0)

    def shot(self, path):
        os.system('xcrun simctl io %s screenshot "%s" >/dev/null 2>&1' % (self.udid, path))
        if not os.path.exists(path):
            self.d.get_screenshot_as_file(path)

    def close(self):
        try:
            self.d.quit()
        except Exception:
            pass


# ---------------------------------------------------------------- déroulé
class Review:
    def __init__(self, drv, label, out):
        self.d, self.label, self.out = drv, label, out
        self.steps, self.n = [], 0
        os.makedirs(out, exist_ok=True)

    def step(self, name, action=None, expect=None, shot=True, wait=600, ignore=()):
        self.n += 1
        rec = {"n": self.n, "name": name, "problems": [], "notes": []}
        try:
            if action:
                res = action()
                if isinstance(res, str) and res.startswith("absent"):
                    rec["problems"].append("Élément introuvable : " + res[8:])
            self.d.wait(wait)
            chk = self.d.js("__qa.check()") or {}
            rec["problems"] += chk.get("problems", [])
            rec["problems"] += ["Erreur JavaScript : " + e for e in chk.get("errors", [])]
            rec["pos"], rec["hash"], rec["sheet"] = chk.get("pos"), chk.get("hash"), chk.get("sheet")
            if expect:
                got = expect(chk)
                if got:
                    rec["problems"] += got if isinstance(got, list) else [got]
        except Exception as e:
            rec["problems"].append("Étape impossible : " + (str(e).splitlines() or ["?"])[0][:300])
            rec["trace"] = traceback.format_exc()[-1500:]
        rec["problems"] = [p for p in rec["problems"] if not any(i in p for i in ignore)]
        if shot:
            fn = "%03d.png" % self.n
            try:
                self.d.shot(os.path.join(self.out, fn)); rec["shot"] = fn
            except Exception as e:
                rec["notes"].append("capture impossible : " + str(e)[:100])
        self.steps.append(rec)
        try:
            self.save()
        except Exception:
            pass
        flag = "OK " if not rec["problems"] else "PB "
        print("  %s%03d %s%s" % (flag, self.n, name, "" if not rec["problems"] else "\n       - " + "\n       - ".join(rec["problems"])), flush=True)
        return rec

    def save(self):
        rep = {"label": self.label, "steps": self.steps, "problems": sum(len(s["problems"]) for s in self.steps), "date": time.strftime("%Y-%m-%d %H:%M")}
        json.dump(rep, open(os.path.join(self.out, "report.json"), "w"), ensure_ascii=False, indent=1)
        return rep


def same_pos(base):
    def f(chk):
        p = chk.get("pos") or {}
        bad = []
        for k in ("dock", "pills", "fab"):
            if base.get(k) and p.get(k) and abs(base[k][1] - p[k][1]) > 3:
                bad.append("« %s » a bougé : %s px au lieu de %s px depuis le haut" % (k, p[k][1], base[k][1]))
        return bad
    return f


def run_all(d, rv):
    S = rv.step
    js = d.js

    # 1. Arrivée sans compte
    S("Accueil sans compte (Safari)", lambda: d.open("qa=anon"), lambda c: [] if d.exists("main.wl") else "Écran d'accueil absent")
    S("Arrivée depuis Instagram (iPhone)", lambda: d.open("qa=anon&fx=insta"), lambda c: [] if d.exists("main.wl.inapp") and not d.exists(".wl-gbox") else "Écran Instagram absent ou boutons de connexion visibles")
    S("Instagram : « Continuer dans Instagram quand même »", lambda: d.tap(".ia-skip"), lambda c: [] if d.exists("main.wl") and not d.exists("main.wl.inapp") else "L'écran d'accueil habituel n'apparaît pas")
    S("Arrivée depuis Instagram (Android)", lambda: d.open("qa=anon&fx=android"), lambda c: [] if d.exists(".ia-guide .btn.primary") else "Bouton « Ouvrir dans le navigateur » absent")
    S("Compte sans famille", lambda: d.open("qa=auth&fx=empty"))

    # 2. Accueil connecté, minuteur en cours
    S("Accueil connecté, sommeil en cours", lambda: d.open("qa=auth"), lambda c: [] if d.exists(".pill") else "Le minuteur en cours n'est pas affiché")
    base = (rv.steps[-1].get("pos") or {}) if rv.steps else {}
    for tab, nom in (("journal", "Journal"), ("tendances", "Tendances"), ("famille", "Famille"), ("home", "Aujourd'hui")):
        S("Onglet %s (minuteur en cours)" % nom, lambda t=tab: d.tap('.dock [data-tab="%s"]' % t), same_pos(base), wait=900)
    S("Défiler la page d'accueil jusqu'en bas", lambda: js("window.scrollTo(0, document.documentElement.scrollHeight)"), same_pos(base))
    S("Changer d'onglet après avoir défilé", lambda: d.tap('.dock [data-tab="journal"]'), same_pos(base), wait=900)
    S("Glisser vers la gauche : onglet suivant", lambda: d.drag("main", fx=0.85, fy=0.1, dx=-260, dy=4, ms=300), lambda c: [] if c.get("hash") == "#/tendances" else "L'onglet n'a pas changé (%s)" % c.get("hash"), wait=900)
    S("Glisser vers la droite : onglet précédent", lambda: d.drag("main", fx=0.15, fy=0.1, dx=260, dy=4, ms=300), lambda c: [] if c.get("hash") == "#/journal" else "L'onglet n'a pas changé (%s)" % c.get("hash"), wait=900)
    S("Retour à l'accueil", lambda: d.tap('.dock [data-tab="home"]'), same_pos(base), wait=900)

    # 3. Le minuteur
    t0 = js("Date.now()")
    before = js("__qa.text('.pill .t')")
    S("Toucher le minuteur sans glisser", lambda: d.gesture(".pill .txt", jitter=5, ms=150), lambda c: [] if not js("__qa.writes(arguments_[0])", t0) and js("__qa.text('.pill .t')") == before else "Un simple toucher a modifié le minuteur : " + str(js("__qa.writes(arguments_[0])", t0)))
    t0 = js("Date.now()")
    S("Glisser le minuteur pour décaler le début", lambda: d.drag(".pill .txt", fx=0.3, dx=90, dy=2, ms=500), lambda c: [] if js("__qa.writes(arguments_[0])", t0) or "Endormi" in (js("__qa.text('.toast')") or "") else "Le glissé n'a pas décalé le début", wait=1200)
    S("Glisser le minuteur ne change pas d'onglet", None, lambda c: [] if c.get("hash") in ("", "#/", "#/home") else "Le glissé a changé d'onglet (%s)" % c.get("hash"))

    # 4. Le bouton + et toutes les fiches
    fiches = [("repas", "biberon", "Biberon"), ("repas", "tirelait", "Tire-lait"), ("couche", "selles", "Selles"), ("couche", "deux", "Les deux"),
              ("plus", "temp", "Température"), ("plus", "poids", "Poids"), ("plus", "note", "Note"), ("plus", "bain", "Bain"), ("plus", "sons", "Sons")]
    for lvl, bub, nom in fiches:
        def open_sheet(l=lvl, b=bub):
            d.tap(".fab"); d.wait(450); d.tap(".bub.on[data-b=%s]" % l); d.wait(450); d.tap(".bub.on[data-b=%s]" % b)
        S("Fiche %s" % nom, open_sheet, lambda c: [] if d.exists(".sheet") or d.exists(".toast") else "La fiche ne s'ouvre pas", wait=900,
          ignore=("La fiche défile",) if bub == "sons" else ())  # bibliothèque de sons : longue liste, défilement normal
        if d.exists(".sheet"):
            S("Fiche %s : fermer" % nom, lambda: d.tap(".sheet .btn.ghost.small"), lambda c, b=base: ([] if not d.exists(".sheet") else ["La fiche ne se ferme pas"]) + same_pos(b)(c), wait=700)
        else:
            S("Après %s" % nom, None, same_pos(base))

    # 5. Saisie au clavier puis changement d'onglet (bug du minuteur au milieu de l'écran)
    def note_open():
        d.tap(".fab"); d.wait(450); d.tap(".bub.on[data-b=plus]"); d.wait(450); d.tap(".bub.on[data-b=note]")
    S("Note : ouvrir la fiche", note_open, wait=900)
    S("Note : taper au clavier", lambda: d.type(".sheet textarea", "Test du clavier"), lambda c: [] if d.exists(".sheet") else "La fiche a disparu pendant la saisie", wait=900)
    S("Note : enregistrer", lambda: d.tap(".sheet .btn.primary"), same_pos(base), wait=1200)
    S("Après le clavier : onglet Journal", lambda: d.tap('.dock [data-tab="journal"]'), same_pos(base), wait=900)
    S("Après le clavier : onglet Aujourd'hui", lambda: d.tap('.dock [data-tab="home"]'), same_pos(base), wait=900)
    def temp_open():
        d.tap(".fab"); d.wait(450); d.tap(".bub.on[data-b=plus]"); d.wait(450); d.tap(".bub.on[data-b=temp]")
    S("Température : ouvrir", temp_open, wait=900)
    if d.exists(".sheet input"):
        S("Température : taper au clavier", lambda: d.type(".sheet input", "37,2"), wait=900)
        S("Température : fermer sans enregistrer", lambda: d.tap(".sheet .btn.ghost.small"), same_pos(base), wait=1000)
        S("Après le clavier : onglet Famille", lambda: d.tap('.dock [data-tab="famille"]'), same_pos(base), wait=900)
        S("Retour accueil", lambda: d.tap('.dock [data-tab="home"]'), same_pos(base), wait=900)

    # 6. Gestes dans les fiches
    def selles():
        d.tap(".fab"); d.wait(450); d.tap(".bub.on[data-b=couche]"); d.wait(450); d.tap(".bub.on[data-b=selles]")
    S("Selles : ouvrir", selles, wait=900)
    S("Selles : glisser les puces en diagonale (la fiche reste)", lambda: d.drag(".sheet .chips", fx=0.8, dx=-120, dy=22, ms=300), lambda c: [] if d.exists(".sheet") and not d.exists(".backdrop.closing") else "La fiche s'est fermée en glissant les puces", wait=700)
    S("Selles : tirer la poignée vers le bas (la fiche se ferme)", lambda: d.drag(".sheet .grab", dy=220, ms=300), lambda c: [] if not d.exists(".sheet") else "La fiche ne se ferme pas en la tirant", wait=900)

    def biberon():
        d.tap(".fab"); d.wait(450); d.tap(".bub.on[data-b=repas]"); d.wait(450); d.tap(".bub.on[data-b=biberon]")
    S("Biberon : ouvrir", biberon, wait=900)
    ml0 = js("__qa.text('.bd-num')")
    S("Biberon : glisser vers le haut", lambda: d.drag(".bd-zone", dy=-90, ms=400), lambda c: [] if js("__qa.text('.bd-num')") != ml0 else "La quantité n'a pas changé", wait=500)
    S("Biberon : la fiche n'a pas bougé", None, lambda c: [] if d.exists(".sheet") and not js("document.querySelector('.sheet').style.transform") else "La fiche a bougé pendant le glissé")
    h0 = js("__qa.text('.ts-big')")
    S("Biberon : régler l'heure à la règle", lambda: d.drag(".ts-ruler", fx=0.5, dx=120, ms=400), lambda c: [] if js("__qa.text('.ts-big')") != h0 else "L'heure n'a pas changé", wait=700)
    S("Biberon : fermer", lambda: d.tap(".sheet .btn.ghost.small"), same_pos(base), wait=700)

    # 7. Noter après coup (appui long + arc)
    def appui_long():
        d.tap(".fab"); d.wait(450)
        return d.gesture(".bub.on[data-b=pleurs]", hold=700)
    S("Appui long sur « Pleurs » : noter après coup", appui_long, lambda c: [] if d.exists(".arc") else "L'arc ne s'ouvre pas", wait=900)
    if d.exists(".arc"):
        r0 = js("__qa.text('.arc-read')")
        S("Arc : toucher le centre (rien ne bouge)", lambda: d.gesture(".arc svg", fx=0.46, fy=0.62), lambda c: [] if js("__qa.text('.arc-read')") == r0 else "Les poignées ont sauté", wait=400)
        S("Arc : glisser une poignée", lambda: d.drag(".arc svg", fx=0.86, fy=0.42, dx=-60, dy=-40, ms=500), lambda c: [] if js("__qa.text('.arc-read')") != r0 else "La poignée n'a pas bougé", wait=500)
        S("Arc : fermer", lambda: d.tap(".sheet .btn.ghost.small"), same_pos(base), wait=700)

    # 8. Supprimer une ligne puis la rétablir
    n0 = js("document.querySelectorAll('main .swipe').length")
    S("Glisser une ligne à moitié (elle revient)", lambda: d.drag("main .swipe .item", fx=0.6, dx=-50, dy=3, ms=250), lambda c: [] if js("document.querySelectorAll('main .swipe').length") == n0 else "La ligne a été supprimée", wait=600)
    first = js("(document.querySelector('main .swipe .item') || {}).textContent")
    S("Glisser une ligne pour la supprimer", lambda: d.drag("main .swipe .item", fx=0.85, dx=-240, dy=4, ms=300), lambda c: [] if "supprim" in (js("__qa.text('.toast')") or "") and js("(document.querySelector('main .swipe .item') || {}).textContent") != first else "La ligne n'a pas été supprimée", wait=900)
    S("Rétablir la ligne", lambda: d.tap(".toast button"), lambda c: [] if js("(document.querySelector('main .swipe .item') || {}).textContent") == first else "La ligne n'est pas revenue", wait=1200)

    # 9. Les autres écrans
    for h, nom in (("#/journal", "Journal"), ("#/tendances", "Tendances"), ("#/famille", "Famille"), ("#/reglages", "Réglages et aide"), ("#/admin", "Tableau de bord"), ("#/installer", "Installer")):
        S("Écran %s" % nom, lambda h=h: d.open("qa=auth", h), wait=1200)
    S("Journal : vue semaine", lambda: (d.open("qa=auth", "#/journal"), d.tap(".seg button:last-child") if d.exists(".seg button") else None), wait=900)

    # 10. Invitation à donner son avis après une saisie
    def avis():
        d.open("qa=auth&fx=avis,nosleep")
        d.tap(".fab"); d.wait(450); d.tap(".bub.on[data-b=couche]"); d.wait(450); d.tap(".bub.on[data-b=pipi]")
    S("Avis : saisie puis attente de l'invitation", avis, lambda c: [] if d.exists(".avis-card") else "L'invitation « Votre avis compte » n'apparaît pas", wait=7000)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--engine", default="webkit")
    ap.add_argument("--device", default="all")
    ap.add_argument("--base", default="http://localhost:8765")
    ap.add_argument("--udid")
    ap.add_argument("--ios-version")
    ap.add_argument("--ios-device")
    ap.add_argument("--out", default=os.path.join(HERE, "out"))
    a = ap.parse_args()
    reports = []
    if a.engine in ("ios", "ios-sd"):
        label = "ios-" + (a.ios_device or "iphone").replace(" ", "-").lower()
        print("== Safari iOS, simulateur", a.ios_device, a.ios_version, flush=True)
        try:
            d = (SafariIOSDriver if a.engine == "ios-sd" else IOSDriver)(a.udid, a.base, a.ios_version, a.ios_device)
        except Exception as e:
            rv = Review(None, label, os.path.join(a.out, label))
            rv.steps.append({"n": 1, "name": "Démarrage de Safari dans le simulateur", "problems": ["Le pilote iOS n'a pas démarré : " + str(e)[:1500]], "notes": []})
            reports.append(rv.save()); print(traceback.format_exc())
            sys.exit(1)
        rv = Review(d, label, os.path.join(a.out, label))
        try:
            run_all(d, rv)
        finally:
            reports.append(rv.save()); d.close()
    else:
        for dev in (DEVICES if a.device == "all" else a.device.split(",")):
            label = "%s-%s" % (a.engine, dev)
            print("== %s, écran %s × %s" % (a.engine, *DEVICES[dev]), flush=True)
            d = PlaywrightDriver(a.engine, DEVICES[dev], a.base)
            rv = Review(d, label, os.path.join(a.out, label))
            try:
                run_all(d, rv)
            finally:
                reports.append(rv.save()); d.close()
    total = sum(r["problems"] for r in reports)
    print("== %d problème(s) au total" % total)
    sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
