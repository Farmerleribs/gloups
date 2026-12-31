"""Gloups : revue complète de l'app, écran par écran et geste par geste.

  python3 tests/qa/run.py --engine webkit|chromium [--device se|15|max|mini|all] [--base http://localhost:8765]
  python3 tests/qa/run.py --engine ios-sd --udid <simulateur>  (Safari iOS dans le simulateur, robot d'Apple : revue complète)
  python3 tests/qa/run.py --engine ios --udid <simulateur>     (Safari iOS, Appium : saisies au vrai clavier de l'iPhone)

Chaque étape : action, puis contrôles automatiques (__qa.check dans mock.js), attentes propres à l'étape, capture.
Résultat : tests/qa/out/<moteur>-<appareil>/report.json + captures. Code de sortie 1 si un problème est trouvé."""
import argparse, re, json, os, sys, time, traceback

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
        self.wait(300)
        return {"value": self.page.evaluate("(s) => __qa.value(s)", sel), "essais": ["clic puis clavier"]}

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
        o.set_capability("appium:wdaLaunchTimeout", 900000)  # première construction de WebDriverAgent : plusieurs minutes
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
        self._off = None; self._calibrate()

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

    def _calibrate(self):
        """Décalage entre la page (pixels CSS) et l'écran de l'iPhone, mesuré sur le bouton + (repère fixe, libellé « Nouvelle saisie »)."""
        from appium.webdriver.common.appiumby import AppiumBy
        self._web()
        css = self.d.execute_script("var b = document.querySelector('.fab[aria-label=\"Nouvelle saisie\"]'); if (!b || !b.getBoundingClientRect().width) return null; var r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];")
        if not css:
            return
        self._native()
        try:
            r = self.d.find_element(AppiumBy.ACCESSIBILITY_ID, "Nouvelle saisie").rect
            self._off = (r["x"] + r["width"] / 2 - css[0], r["y"] + r["height"] / 2 - css[1]); self._t = time.time()
        except Exception:
            pass
        self._web()

    def _point(self, sel, fx=0.5, fy=0.5):
        self._web()
        r = self.d.execute_script("var e = document.querySelector(arguments[0]); if (!e) return null; var b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height];", sel)
        if not r:
            return None
        if not getattr(self, "_off", None) or time.time() - getattr(self, "_t", 0) > 30:
            self._calibrate()
        if getattr(self, "_off", None):
            ox, oy = self._off
        else:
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
        """Vrai toucher sur le champ (le clavier iOS s'ouvre), frappe sur ce clavier, puis relecture du champ."""
        from appium.webdriver.common.appiumby import AppiumBy
        info = {"essais": []}
        self.tap(sel); info["essais"].append("toucher natif")
        time.sleep(1.2)
        info["focus"] = bool(self.js("document.activeElement === document.querySelector(arguments_[0])", sel))
        info["clavier"] = self.js("__qa.kb()")
        self._native()
        try:
            self.d.find_element(AppiumBy.CLASS_NAME, "XCUIElementTypeKeyboard"); info["essais"].append("clavier iOS affiché")
        except Exception:
            info["essais"].append("clavier iOS absent")
        try:
            self.d.find_element(AppiumBy.IOS_PREDICATE, "hasKeyboardFocus == 1").send_keys(text); info["essais"].append("frappe au clavier")
        except Exception as e:
            info["essais"].append("frappe refusée (%s)" % (str(e).splitlines() or ["?"])[0][:100])
            try:
                self.d.execute_script("mobile: keys", {"keys": list(text)}); info["essais"].append("touches")
            except Exception as e2:
                info["essais"].append("touches refusées (%s)" % (str(e2).splitlines() or ["?"])[0][:100])
        self._web()
        time.sleep(0.5)
        info["value"] = self.js("__qa.value(arguments_[0])", sel) or ""
        info["essais"].append("champ : « %s »" % info["value"])
        return info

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
            self.d = webdriver.Remote("http://127.0.0.1:4444", options=o, client_config=ClientConfig(remote_server_addr="http://127.0.0.1:4444", timeout=90))
        except ImportError:
            self.d = webdriver.Remote("http://127.0.0.1:4444", options=o)
        self.d.set_script_timeout(30)
        self.d.set_page_load_timeout(90)
        self.base, self.udid = base, udid
        for _ in range(3):  # premier chargement lent sur un simulateur neuf
            try:
                self.d.get(base + "/tests/qa/blank.html"); break
            except Exception:
                time.sleep(5)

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

    def _finger(self, el):
        # Vrai toucher iOS, bref (un toucher long ouvrirait l'aperçu ou la loupe)
        from selenium.webdriver.common.actions.action_builder import ActionBuilder
        from selenium.webdriver.common.actions.pointer_input import PointerInput
        from selenium.webdriver.common.actions import interaction
        ab = ActionBuilder(self.d, mouse=PointerInput(interaction.POINTER_TOUCH, "doigt"))
        ab.pointer_action.move_to(el).pointer_down().pause(0.06).pointer_up()
        ab.perform()

    def type(self, sel, text):
        """Ouvre le clavier de l'iPhone par un vrai toucher, tape, puis relit le champ. Rien n'est forcé en JavaScript."""
        from selenium.webdriver.common.action_chains import ActionChains
        info = {"essais": []}
        el = self.d.find_element("css selector", sel)
        try:
            self._finger(el); info["essais"].append("toucher du doigt")
        except Exception as e:
            info["essais"].append("toucher du doigt refusé (%s)" % (str(e).splitlines() or ["?"])[0][:100])
            try:
                el.click(); info["essais"].append("clic du robot")
            except Exception as e2:
                info["essais"].append("clic refusé (%s)" % (str(e2).splitlines() or ["?"])[0][:100])
        time.sleep(1.2)
        info["focus"] = bool(self.js("document.activeElement === document.querySelector(arguments_[0])", sel))
        info["clavier"] = self.js("__qa.kb()")
        v = ""
        for how in ("touches", "champ"):
            try:
                if how == "touches":
                    ActionChains(self.d).send_keys(text).perform()
                else:
                    el.send_keys(text)
            except Exception as e:
                info["essais"].append("%s refusé (%s)" % (how, (str(e).splitlines() or ["?"])[0][:100])); continue
            time.sleep(0.5)
            v = self.js("__qa.value(arguments_[0])", sel) or ""
            info["essais"].append("%s : « %s »" % (how, v))
            if v:
                break
        info["value"] = v
        info["clavier_apres"] = self.js("__qa.kb()")
        return info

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
        self.notes = []   # remarques du robot à joindre à l'étape en cours (nettoyage, essais de saisie...)
        os.makedirs(out, exist_ok=True)

    def note(self, txt):
        self.notes.append(txt)

    def step(self, name, action=None, expect=None, shot=True, wait=600, ignore=()):
        self.n += 1
        rec = {"n": self.n, "name": name, "problems": [], "notes": []}
        t_start = time.time()
        try:
            f0 = self.d.js("__qa.frames")
        except Exception:
            f0 = None
        try:
            if action:
                res = action()
                if isinstance(res, str) and res.startswith("absent"):
                    rec["problems"].append("Élément introuvable : " + res[8:])
            self.d.wait(wait)
            chk = self.d.js("__qa.check()") or {}
            if f0 is not None and chk.get("frames") == f0 and time.time() - t_start > 0.5:
                rec["notes"].append("Rendu figé pendant l'étape (aucune image affichée par Safari)")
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
        rec["notes"] += self.notes; self.notes = []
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
        print("  %s%03d %s%s%s" % (flag, self.n, name, "" if not rec["problems"] else "\n       - " + "\n       - ".join(rec["problems"]),
                                   "" if not rec["notes"] else "\n       . " + "\n       . ".join(rec["notes"])), flush=True)
        return rec

    def save(self):
        rep = {"label": self.label, "steps": self.steps, "problems": sum(len(s["problems"]) for s in self.steps), "date": time.strftime("%Y-%m-%d %H:%M")}
        json.dump(rep, open(os.path.join(self.out, "report.json"), "w"), ensure_ascii=False, indent=1)
        return rep


# Page de connexion : le badge App Store reste entièrement visible au-dessus de la carte
BADGE_LIBRE = "(function(){var b=document.querySelector('.as-hero .as-badge'),c=document.querySelector('.wl-card');return !!b&&!!c&&c.getBoundingClientRect().top-b.getBoundingClientRect().bottom>=10;})()"


def same_pos(base):
    def f(chk):
        p = chk.get("pos") or {}
        bad = []
        # Position mesurée depuis le bas de l'écran : la barre de Safari qui se replie change la hauteur, pas la place des éléments
        H0, H1 = base.get("H") or 0, p.get("H") or 0
        for k in ("dock", "pills", "fab"):
            if base.get(k) and p.get(k) and abs((H0 - base[k][1]) - (H1 - p[k][1])) > 3:
                bad.append("« %s » a bougé : %s px au lieu de %s px depuis le bas de l'écran" % (k, H1 - p[k][1], H0 - base[k][1]))
        return bad
    return f


# ---------------------------------------------------------------- synchronisation
def wait_until(d, fn, timeout=6.0, every=150):
    """Répète fn jusqu'à « ok » (ou True). Rend « ok » ou le dernier état lu."""
    t, last = time.time(), None
    while time.time() - t < timeout:
        last = fn()
        if last is True or last == "ok":
            return "ok"
        d.wait(every)
    return last


def ready(d, sel, timeout=6.0):
    """Attend qu'un élément soit visible, immobile et touchable (ce que ferait un parent avant de toucher)."""
    f0 = d.js("__qa.frames")
    st = wait_until(d, lambda: d.js("__qa.ready(arguments_[0])", sel), timeout)
    if st != "ok":
        if d.js("__qa.frames") == f0:
            st = "%s ; rendu figé (aucune image affichée)" % st
        raise RuntimeError("%s pas prêt à toucher : %s" % (sel, st))


def press(d, sel, timeout=6.0):
    ready(d, sel, timeout)
    d.tap(sel)


def sheet_ready(d, timeout=6.0):
    """Attend la fin de l'ouverture d'une fiche. Rend l'état (title, seated...)."""
    last = {}
    def f():
        last.update(d.js("__qa.sheet()") or {})
        return "ok" if last.get("state") == "ouverte" else last.get("state")
    wait_until(d, f, timeout)
    return last


def sheet_gone(d, timeout=4.0):
    return wait_until(d, lambda: d.js("!document.querySelector('#sheet-root .backdrop')"), timeout) == "ok"


def reset(d, rv):
    """Entre deux parcours : referme ce qui serait resté ouvert (après un échec), sans le compter comme un succès."""
    left = d.js("__qa.reset()") or []
    if left:
        rv.note("Nettoyage avant l'étape : " + ", ".join(left) + " encore ouvert(s)")
    if wait_until(d, lambda: d.js("__qa.idle()"), 4.0) != "ok":
        rv.note("Nettoyage incomplet (fiche, menu + ou clavier toujours là)")
    d.wait(150)


def plus(d, rv, *path):
    """Bouton + puis bulles, chacune touchée seulement quand elle est en place."""
    reset(d, rv)
    press(d, ".fab")
    for b in path:
        press(d, ".bub.on[data-b=%s]" % b)


def keyboard_part(d, rv, base):
    S = rv.step
    js = d.js
    # 5. Saisies au clavier : on tape vraiment, on relit le champ, puis on vérifie ce qui est enregistré
    #    et que le minuteur et la barre du bas restent en place après le clavier (bug signalé par Axel)
    ios = getattr(d, "name", "").startswith("ios")

    def typed(K, field, want):
        def f(c):
            pb, info = [], K.get("info") or {}
            v = (info.get("value") or "").replace(",", ".")
            if v.lower() != want.replace(",", ".").lower():  # la majuscule automatique dépend du clavier
                pb.append("Saisie au clavier perdue : « %s » tapé, le champ contient « %s »" % (want, info.get("value")))
            if ios and not (info.get("clavier") or {}).get("shown"):
                pb.append("Le clavier de l'iPhone ne s'est pas ouvert (zone visible %s / %s px) : saisie non vérifiée comme un parent" % ((info.get("clavier") or {}).get("vvH"), (info.get("clavier") or {}).get("H")))
            if not d.exists(".sheet"):
                pb.append("La fiche a disparu pendant la saisie")
            return pb
        return f

    def keyb(K, field, text):
        def act():
            K["info"] = d.type(field, text)
            rv.note("Saisie : " + " ; ".join(K["info"].get("essais", [])))
        return act

    K = {}
    S("Note : ouvrir la fiche", lambda: (plus(d, rv, "plus", "note"), sheet_ready(d)), lambda c: [] if (js("__qa.sheet()") or {}).get("title") == "Note ou signe" else "La fiche Note ou signe ne s'ouvre pas", wait=300)
    S("Note : taper au clavier", keyb(K, ".sheet textarea", "Test du clavier"), typed(K, ".sheet textarea", "Test du clavier"), wait=500)
    t0 = js("Date.now()")
    S("Note : enregistrer", lambda: press(d, ".sheet .btn.primary"),
      lambda c, t0=t0: ([] if any(((x or {}).get("data", {}).get("text") or "").lower() == "test du clavier" for b_ in js("__qa.posted(arguments_[0], '/rest/v1/events')", t0) for x in (b_ if isinstance(b_, list) else [b_])) else ["La note tapée n'a pas été enregistrée"])
      + ([] if sheet_gone(d) else ["La fiche Note reste ouverte après « Enregistrer »"]), wait=600)
    S("Après le clavier : position du minuteur et de la barre", None, same_pos(base), wait=600)
    S("Après le clavier : onglet Journal", lambda: press(d, '.dock [data-tab="journal"]'), same_pos(base), wait=900)
    S("Après le clavier : onglet Aujourd'hui", lambda: press(d, '.dock [data-tab="home"]'), same_pos(base), wait=900)

    # Une note se lit en entier en la touchant (bug signalé par Axel le 05/12 : rien ne s'ouvrait)
    want = (js("__qa.text('main .item[data-type=note] .what b')") or "").replace("Note · ", "", 1)
    S("Note : la toucher pour la lire en entier", lambda: (reset(d, rv), press(d, "main .item[data-type=note]"), sheet_ready(d)),
      lambda c, w=want: [] if (js("__qa.sheet()") or {}).get("title") == "Note" and js("__qa.text('.sheet .note-read')") == w else "La note ne s'ouvre pas en entier (fiche « %s », texte « %s »)" % ((js("__qa.sheet()") or {}).get("title"), js("__qa.text('.sheet .note-read')")), wait=300)
    S("Note : fermer la lecture", lambda: press(d, ".sheet .btn.ghost.small"), lambda c: ([] if sheet_gone(d) else ["La fiche ne se ferme pas"]) + same_pos(base)(c), wait=300)
    t0 = js("Date.now()")
    # Par leur nom : le milieu d'un sommeil peut appartenir à une saisie qu'il porte
    S("Toucher une autre ligne ne modifie rien", lambda: press(d, "main .item:not([data-type=note]) > .what"), lambda c, t0=t0: ([] if not js("__qa.writes(arguments_[0])", t0) else ["Un toucher a modifié une saisie"]) + ([] if not d.exists(".sheet") else ["Une fiche s'est ouverte"]), wait=500)

    K = {}
    S("Température : ouvrir", lambda: (plus(d, rv, "plus", "temp"), sheet_ready(d)), lambda c: [] if (js("__qa.sheet()") or {}).get("title") == "Température" else "La fiche Température ne s'ouvre pas", wait=300)
    S("Température : taper 37,2 au clavier", keyb(K, ".sheet input", "37,2"), typed(K, ".sheet input", "37,2"), wait=500)
    t0 = js("Date.now()")
    S("Température : enregistrer", lambda: press(d, ".sheet .btn.primary"),
      lambda c, t0=t0: ([] if any((x or {}).get("value") == 372 for b_ in js("__qa.posted(arguments_[0], '/rest/v1/measurements')", t0) for x in (b_ if isinstance(b_, list) else [b_])) else ["La température 37,2 n'a pas été enregistrée (message : « %s »)" % js("__qa.text('.toast')")])
      + ([] if sheet_gone(d) else ["La fiche Température reste ouverte"]), wait=900)
    S("Après le clavier : onglet Famille", lambda: press(d, '.dock [data-tab="famille"]'), same_pos(base), wait=900)
    S("Retour accueil", lambda: press(d, '.dock [data-tab="home"]'), same_pos(base), wait=900)

    K = {}
    S("Poids : ouvrir", lambda: (plus(d, rv, "plus", "poids"), sheet_ready(d)), lambda c: [] if (js("__qa.sheet()") or {}).get("title") == "Poids et taille" else "La fiche Poids ne s'ouvre pas", wait=300)
    S("Poids : taper 4,1 au clavier", keyb(K, ".sheet input", "4,1"), typed(K, ".sheet input", "4,1"), wait=500)
    S("Poids : fermer sans enregistrer, clavier ouvert", lambda: press(d, ".sheet .btn.ghost.small"),
      lambda c: ([] if sheet_gone(d) else ["La fiche ne se ferme pas"]) + same_pos(base)(c), wait=1000)
    S("Après le clavier : onglet Journal", lambda: press(d, '.dock [data-tab="journal"]'), same_pos(base), wait=900)
    S("Retour accueil", lambda: press(d, '.dock [data-tab="home"]'), same_pos(base), wait=900)



def run_clavier(d, rv):
    """Étage « clavier iPhone » : vrai toucher, vrai clavier iOS, vraie saisie (Appium)."""
    rv.step("Accueil connecté, sommeil en cours", lambda: (d.open("qa=auth"), rv.note("Décalage page / écran mesuré sur le bouton + : %s" % (getattr(d, "_off", None),))), lambda c: [] if d.exists(".pill") else "Le minuteur en cours n'est pas affiché")
    base = (rv.steps[-1].get("pos") or {}) if rv.steps else {}
    keyboard_part(d, rv, base)


def run_all(d, rv):
    S = rv.step
    js = d.js

    # 1. Arrivée sans compte
    S("Accueil sans compte (Safari)", lambda: d.open("qa=anon"), lambda c: [] if d.exists("main.wl") and js(BADGE_LIBRE) else "Écran d'accueil absent ou badge App Store recouvert par la carte", wait=1600)
    S("Arrivée depuis Instagram (iPhone)", lambda: d.open("qa=anon&fx=insta"), lambda c: [] if d.exists("main.wl.inapp") and not d.exists(".wl-gbox") else "Écran Instagram absent ou boutons de connexion visibles")
    S("Instagram : « Continuer dans Instagram quand même »", lambda: d.tap(".ia-skip"), lambda c: [] if d.exists("main.wl") and not d.exists("main.wl.inapp") else "L'écran d'accueil habituel n'apparaît pas")
    S("Arrivée depuis Instagram (Android)", lambda: d.open("qa=anon&fx=android"), lambda c: [] if d.exists(".ia-guide .btn.primary") else "Bouton « Ouvrir dans le navigateur » absent")
    S("Compte sans famille", lambda: d.open("qa=auth&fx=empty"))

    # 2. Accueil connecté, minuteur en cours
    S("Accueil connecté, sommeil en cours", lambda: d.open("qa=auth"), lambda c: [] if d.exists(".pill") else "Le minuteur en cours n'est pas affiché")
    # Dernier repas : heures ET minutes (bug signalé par Axel le 05/12 : « il y a 2 h » au lieu de « il y a 1 h 35 »)
    S("Dernier repas : heures et minutes", None, lambda c: [] if re.fullmatch(r"\d+\s*h\s*\d{2}|\d+\s*min", (js("__qa.text('.tiles .tile .v')") or "").replace("\u00a0", " ").strip()) and "il y a" in (js("__qa.text('.tiles .tile .pre')") or "") else "Dernier repas affiché « %s %s »" % (js("__qa.text('.tiles .tile .pre')"), js("__qa.text('.tiles .tile .v')")), shot=False, wait=100)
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

    # 3 ter. Le minuteur ne redescend et ne remonte pas à chaque rafraîchissement de l'écran (chaque minute)
    def pill_refresh():
        reset(d, rv); js("__qa.watchPills()")
        js("document.dispatchEvent(new Event('visibilitychange'))"); d.wait(1500)
    S("Rafraîchissement de l'écran : le minuteur ne bouge pas", pill_refresh, lambda c: [] if not js("__qa.pillMoves.length") else "Le minuteur s'anime tout seul au rafraîchissement : " + ", ".join(js("__qa.pillMoves")), wait=300)

    # 3 bis. Le menu + ne se referme pas tout seul quand l'écran se rafraîchit (chaque minute, saisie de l'autre parent)
    def menu_refresh():
        reset(d, rv); press(d, ".fab"); ready(d, ".bub.on[data-b=repas]")
        js("document.dispatchEvent(new Event('visibilitychange'))"); d.wait(1500)
    S("Menu + ouvert pendant un rafraîchissement : il reste ouvert", menu_refresh, lambda c: [] if d.exists(".fab-root.open .bub.on[data-b=repas]") else "Le menu + s'est refermé tout seul pendant le rafraîchissement", wait=300)
    S("Menu + : refermer", lambda: (js("__qa.reset()"), wait_until(d, lambda: d.js("__qa.idle()"), 4.0)), lambda c: [] if not d.exists(".fab-root.open") else "Le menu + ne se referme pas", wait=600)

    # 4. Le bouton + et toutes les fiches : chaque parcours part d'un écran propre, chaque bulle est touchée une fois en place,
    #    et on vérifie que c'est bien la bonne fiche qui s'est ouverte, entièrement
    fiches = [(("repas", "biberon"), "Biberon"), (("repas", "tirelait"), "Tire-lait"), (("couche", "selles"), "Selles"), (("couche", "deux"), "Pipi et selles"),
              (("plus", "temp"), "Température"), (("plus", "poids"), "Poids et taille"), (("plus", "note"), "Note ou signe"), (("plus", "bain"), None), (("plus", "sons"), "Sons apaisants")]
    for path, titre in fiches:
        nom = titre or "Bain"
        if titre:
            st = {}
            def open_sheet(p=path, st=st):
                plus(d, rv, *p); st.update(sheet_ready(d))
            def ok_sheet(c, t=titre, st=st):
                pb = []
                if st.get("state") != "ouverte":
                    pb.append("La fiche ne s'ouvre pas complètement (%s)" % (st.get("state") or "aucune"))
                elif st.get("title") != t:
                    pb.append("Mauvaise fiche ouverte : « %s » au lieu de « %s »" % (st.get("title"), t))
                elif not st.get("seated"):
                    pb.append("Fiche pas posée en bas de l'écran (haut %s, bas %s)" % (st.get("top"), st.get("bottom")))
                return pb
            S("Fiche %s" % nom, open_sheet, ok_sheet, wait=300,
              ignore=("La fiche défile",) if titre == "Sons apaisants" else ())  # bibliothèque de sons : longue liste, défilement normal
            S("Fiche %s : fermer" % nom, lambda: press(d, ".sheet .btn.ghost.small"),
              lambda c, b=base: ([] if sheet_gone(d) else ["La fiche ne se ferme pas"]) + same_pos(b)(c), wait=300)
        else:
            t0 = {}
            def bain(p=path, t0=t0):
                t0["t"] = js("Date.now()"); plus(d, rv, *p)
            S("Bain : noté en un toucher", bain, lambda c, t0=t0: ([] if any((x or {}).get("type") == "bath" for b_ in js("__qa.posted(arguments_[0], '/rest/v1/events')", t0["t"]) for x in (b_ if isinstance(b_, list) else [b_])) else ["Le bain n'a pas été enregistré"])
              + ([] if "Bain" in (js("__qa.text('.toast')") or "") else ["Pas de confirmation « Bain »"]) + same_pos(base)(c), wait=900)

    if getattr(d, "name", "") == "ios-sd":
        S("Saisies au clavier : vérifiées par l'étage « clavier iPhone » (Appium)", None)
    else:
        keyboard_part(d, rv, base)

    # 6. Gestes dans les fiches
    S("Selles : ouvrir", lambda: (plus(d, rv, "couche", "selles"), sheet_ready(d)), lambda c: [] if (js("__qa.sheet()") or {}).get("title") == "Selles" else "La fiche Selles ne s'ouvre pas", wait=300)
    S("Selles : glisser les puces en diagonale (la fiche reste)", lambda: d.drag(".sheet .chips", fx=0.8, dx=-120, dy=22, ms=300), lambda c: [] if d.exists(".sheet") and not d.exists(".backdrop.closing") else "La fiche s'est fermée en glissant les puces", wait=700)
    S("Selles : tirer la poignée vers le bas (la fiche se ferme)", lambda: d.drag(".sheet .grab", dy=220, ms=300), lambda c: [] if sheet_gone(d) else "La fiche ne se ferme pas en la tirant", wait=300)

    S("Biberon : ouvrir", lambda: (plus(d, rv, "repas", "biberon"), sheet_ready(d)), lambda c: [] if (js("__qa.sheet()") or {}).get("title") == "Biberon" else "La fiche Biberon ne s'ouvre pas", wait=300)
    ml0 = js("__qa.text('.bd-num')")
    S("Biberon : glisser vers le haut", lambda: d.drag(".bd-zone", dy=-90, ms=400), lambda c: [] if js("__qa.text('.bd-num')") != ml0 else "La quantité n'a pas changé", wait=500)
    S("Biberon : la fiche n'a pas bougé", None, lambda c: [] if d.exists(".sheet") and not js("document.querySelector('.sheet').style.transform") else "La fiche a bougé pendant le glissé")
    h0 = js("__qa.text('.ts-big')")
    S("Biberon : régler l'heure à la règle", lambda: d.drag(".ts-ruler", fx=0.5, dx=120, ms=400), lambda c: [] if js("__qa.text('.ts-big')") != h0 else "L'heure n'a pas changé", wait=700)
    S("Biberon : fermer", lambda: press(d, ".sheet .btn.ghost.small"), lambda c: ([] if sheet_gone(d) else ["La fiche ne se ferme pas"]) + same_pos(base)(c), wait=300)

    # 7 bis. Modifier une saisie par un appui long sur sa ligne (demandé par Axel le 05/12)
    BIB = 'main .item[data-type="feed.bottle"]'
    E = {}
    # L'heure d'une ligne : dans la colonne des heures, ou à côté du nom pour une saisie logée dans un sommeil
    HOUR = "function hour(x) { var h = x && x.querySelector('.when, .jl-t'); return h ? h.textContent : ''; }"
    def first_ml():
        # La ligne modifiée est retrouvée par son heure (la liste peut se réordonner) ; la quantité est à droite sur l'accueil, dans le nom ailleurs
        txt = js("(function (w) { " + HOUR + " var r = Array.prototype.find.call(document.querySelectorAll('main .item[data-type=\"feed.bottle\"]'), function (x) { return !w || hour(x) === w; }); return r ? r.textContent : ''; })(arguments_[0])", E.get("when") or "")
        m = re.search(r"(\d+)\s*ml", txt or "")
        return int(m.group(1)) if m else None
    def hold_open(sel, E=E):
        reset(d, rv); ready(d, sel)
        if sel == BIB:
            E["when"] = js("(function (s) { " + HOUR + " return hour(document.querySelector(s)); })(arguments_[0])", BIB); E["ml0"] = first_ml()
        d.gesture(sel, hold=800, clickAfter=True); E["st"] = sheet_ready(d)
    S("Appui long sur un biberon : la fiche de modification s'ouvre", lambda: hold_open(BIB),
      lambda c: ([] if (E.get("st") or {}).get("title") == "Modifier le biberon" else ["Pas de fiche « Modifier le biberon » (%s)" % (E.get("st") or {}).get("title")])
      + ([] if d.exists(".sheet") else ["La fiche s'est refermée au relâché du doigt"])
      + ([] if E.get("ml0") is not None and str(E["ml0"]) in (js("__qa.text('.sheet .bd-num')") or "") else ["Quantité non reprise : %s au lieu de %s ml" % (js("__qa.text('.sheet .bd-num')"), E.get("ml0"))]), wait=400)
    S("Modifier : glisser le biberon", lambda: d.drag(".sheet .bd-zone", dy=-60, ms=400), lambda c: [] if str(E.get("ml0")) not in (js("__qa.text('.sheet .bd-num')") or "") else "La quantité n'a pas changé", wait=500)
    def save_edit(E=E):
        E["t"] = js("Date.now()"); E["new"] = int(re.search(r"\d+", js("__qa.text('.sheet .bd-num')") or "0").group(0)); press(d, ".sheet .btn.primary")
    def check_saved(c, E=E):
        pb = []
        bodies = js("__qa.patched(arguments_[0], '/rest/v1/events')", E["t"]) or []
        if not any(((b or {}).get("data") or {}).get("ml") == E["new"] for b in bodies): pb.append("La modification n'a pas été envoyée (%s ml)" % E["new"])
        if js("__qa.posted(arguments_[0], '/rest/v1/events')", E["t"]): pb.append("Une nouvelle saisie a été créée au lieu de modifier")
        if not sheet_gone(d): pb.append("La fiche reste ouverte")
        if "Modifié" not in (js("__qa.text('.toast')") or ""): pb.append("Pas de confirmation « Modifié »")
        if first_ml() != E["new"]: pb.append("La ligne affiche %s ml au lieu de %s ml" % (first_ml(), E["new"]))
        return pb + same_pos(base)(c)
    S("Modifier : enregistrer", save_edit, check_saved, wait=700)
    S("Modifier : Annuler rétablit l'ancienne valeur", lambda: press(d, ".toast button"), lambda c: [] if first_ml() == E.get("ml0") else "La ligne affiche %s ml au lieu de %s ml" % (first_ml(), E.get("ml0")), wait=900)
    NOTE = 'main .item[data-type="note"]'
    def ensure_note():
        # Sur iPhone (sans l'étage clavier), aucune note du jour n'existe : on en crée une, sans clavier
        if d.exists(NOTE):
            return
        plus(d, rv, "plus", "note"); sheet_ready(d)
        js("(function (t) { t.value = 'Note du robot'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.sheet textarea'))")
        press(d, ".sheet .btn.primary"); sheet_gone(d)
        rv.note("Préparation : note du jour créée pour l'appui long")
    S("Appui long sur une note : modifier le texte", lambda: (reset(d, rv), ensure_note(), hold_open(NOTE)),
      lambda c: ([] if (E.get("st") or {}).get("title") == "Modifier la note" else ["Pas de fiche « Modifier la note »"])
      + ([] if (js("__qa.value('.sheet textarea')") or "") and (js("__qa.value('.sheet textarea')") or "") in (js("__qa.text(arguments_[0])", NOTE + " .what b") or "") else ["Texte de la note non repris"]), wait=400)
    S("Modifier la note : fermer sans enregistrer", lambda: press(d, ".sheet .btn.ghost.small"), lambda c: [] if sheet_gone(d) else "La fiche ne se ferme pas", wait=300)
    SLP = 'main .item[data-type="sleep"] > .what'
    S("Appui long sur un sommeil : début et fin sur l'arc", lambda: hold_open(SLP),
      lambda c: ([] if (E.get("st") or {}).get("title") == "Modifier le sommeil" else ["Pas de fiche « Modifier le sommeil »"]) + ([] if d.exists(".sheet .arc") or d.exists(".sheet .small.muted") else ["Ni arc ni heure dans la fiche"])
      + ([] if not js("!!(document.querySelector('.sheet .btn.primary') || {}).disabled") else ["« Enregistrer » grisé alors que l'heure n'a pas été touchée"]), wait=400)
    S("Modifier le sommeil : fermer", lambda: press(d, ".sheet .btn.ghost.small"), lambda c: ([] if sheet_gone(d) else ["La fiche ne se ferme pas"]) + same_pos(base)(c), wait=300)
    S("Appui court puis glissé : pas de modification", lambda: (reset(d, rv), ready(d, BIB), d.drag(BIB, fx=0.85, dx=-50, ms=250)), lambda c: [] if not d.exists(".sheet") else "Une fiche s'est ouverte pendant un glissé", wait=700)

    # 8. Supprimer une ligne puis la rétablir
    reset(d, rv)
    n0 = js("document.querySelectorAll('main .swipe').length")
    S("Glisser une ligne à moitié (elle revient)", lambda: ready(d, "main .swipe .item") or d.drag("main .swipe .item", fx=0.6, dx=-50, dy=3, ms=250), lambda c: [] if js("document.querySelectorAll('main .swipe').length") == n0 else "La ligne a été supprimée", wait=600)
    first = js("(document.querySelector('main .swipe .item') || {}).textContent")
    S("Glisser une ligne pour la supprimer", lambda: ready(d, "main .swipe .item") or d.drag("main .swipe .item", fx=0.85, dx=-240, dy=4, ms=300), lambda c: [] if "supprim" in (js("__qa.text('.toast')") or "").lower() and js("(document.querySelector('main .swipe .item') || {}).textContent") != first else "La ligne n'a pas été supprimée (bandeau « %s », 1re ligne « %s », page défilée de %s px)" % (js("__qa.text('.toast')"), (js("(document.querySelector('main .swipe .item') || {}).textContent") or "")[:40], js("Math.round(scrollY)")), wait=900)
    S("Rétablir la ligne", lambda: press(d, ".toast button"), lambda c: [] if js("(document.querySelector('main .swipe .item') || {}).textContent") == first else "La ligne n'est pas revenue", wait=1200)

    # 9. Les autres écrans
    for h, nom in (("#/journal", "Journal"), ("#/tendances", "Tendances"), ("#/famille", "Famille"), ("#/reglages", "Réglages et aide"), ("#/admin", "Tableau de bord"), ("#/installer", "Installer")):
        S("Écran %s" % nom, lambda h=h: d.open("qa=auth", h), wait=1200)
    S("Journal : vue semaine", lambda: (d.open("qa=auth", "#/journal"), d.tap(".seg button:last-child") if d.exists(".seg button") else None), wait=900)

    # 9 bis. v0.19.0 : poids et température au journal, tendances touchables, Rythme au choix
    def jliste():
        d.open("qa=auth", "#/journal"); d.tap(".seg button:first-child"); ready(d, ".seg.mini button:last-child"); d.tap(".seg.mini button:last-child")
    S("Journal : poids et température en liste", jliste, lambda c: [] if js("document.querySelectorAll('main .item[data-type=meas]').length") >= 2 and "4,12" in (js("__qa.text('main .item[data-kind=weight_g] .jl-v')") or "") else "Mesures absentes du journal (%s)" % js("__qa.text('main .list')"), wait=1500)
    S("Journal : toucher la température", lambda: d.tap('main .item[data-kind="temp_dc"]'), lambda c: [] if d.exists(".sheet input") and "Température" in (js("__qa.text('.sheet h2')") or "") else "La fiche Température ne s'ouvre pas", wait=900)
    S("Température : corriger et enregistrer", lambda: (js("(function(){var i=document.querySelector('.sheet input'); i.value='37,8'; i.dispatchEvent(new Event('input')); return 1;})()"), press(d, ".sheet .edit-acts .btn.primary")),
      lambda c: [] if "37,8" in (js("__qa.text('main .item[data-kind=temp_dc] .jl-v')") or "") else "La température n'a pas été modifiée (%s)" % js("__qa.text('.toast')"), wait=1200)
    S("Journal : frise avec les mesures", lambda: d.tap(".seg.mini button:first-child"), lambda c: [] if "4,12" in (js("Array.prototype.map.call(document.querySelectorAll('main .fz-e.c3'), function(x){return x.textContent;}).join(' ')") or "") else "Mesures absentes de la frise", wait=900)
    # Notes au journal : visibles dans la frise (non cachées par une mesure), en carte sous la frise, en semaine et en mois
    S("Journal : la note de la frise s'ouvre au toucher", lambda: (js("(function(){var n=Array.prototype.find.call(document.querySelectorAll('.fz-e.c3'), function(x){return /boutons/.test(x.getAttribute('aria-label'));}); if(!n) return 0; n.id='qa-note'; n.scrollIntoView({block:'center'}); return 1;})()"), d.wait(300), d.tap("#qa-note")), lambda c: [] if "boutons rouges" in (js("__qa.text('.sheet .note-read')") or "") else "Le détail de la note ne s'ouvre pas", wait=700)
    S("Journal : fermer la note", lambda: js("(function(){var b=Array.prototype.find.call(document.querySelectorAll('.sheet button'), function(x){return x.textContent==='Fermer';}); if(b) b.click(); return 1;})()"), wait=700)
    S("Journal : carte des notes du jour", None, lambda c: [] if "boutons rouges" in (js("__qa.text('main .day-notes')") or "") else "Carte des notes du jour absente", wait=300)
    S("Journal : notes en vue semaine", lambda: d.tap(".seg:not(.mini) button:nth-child(2)"), lambda c: [] if d.exists(".wz-n") else "Notes absentes de la semaine", wait=900, ignore=("Bouton trop petit pour le doigt (41",))  # rendez-vous en vue semaine : déjà le cas avant
    S("Journal : notes en vue mois", lambda: d.tap(".seg:not(.mini) button:nth-child(3)"), lambda c: [] if d.exists(".mo-dots .n") and "boutons rouges" in (js("__qa.text('main')") or "") else "Notes absentes du mois", wait=900)
    # Diversification (v0.21) : repas solides dès 4 mois
    S("Diversification : question « réaction ? » le lendemain", lambda: d.open("qa=auth&fx=div5"), lambda c: [] if d.exists(".react-card") else "Carte de réaction absente", wait=900)
    S("Diversification : bulle Solide dans Repas", lambda: (d.tap(".fab"), d.wait(500), d.tap('[data-b="repas"]')), lambda c: [] if d.exists('[data-b="solide"].on') else "Bulle Solide absente", wait=700)
    S("Diversification : saisie d'un repas solide", lambda: d.tap('[data-b="solide"]'), lambda c: [] if d.exists(".sd-sheet .food-chip .fi svg") else "Fiche Repas solide sans aliments", wait=900, ignore=("La fiche défile",))  # la liste d'aliments goûtés s'allonge avec le temps : défilement normal
    S("Diversification : carnet d'aliments", lambda: d.open("qa=auth&fx=div5", "#/tendances"), lambda c: [] if "allergènes" in (js("__qa.text('.fb-card')") or "") else "Carnet d'aliments absent des Tendances", wait=1500)
    S("Diversification : bulle en pointillés avant 4 mois", lambda: (d.open("qa=auth&fx=div14"), d.tap(".fab"), d.wait(500), d.tap('[data-b="repas"]')), lambda c: [] if d.exists('[data-b="solide"].on.soon') and d.exists(".div-card") else "Bulle en pointillés ou carte d'accueil absente", wait=700)
    S("Diversification : rien avant 3 mois et demi", lambda: (d.open("qa=auth&fx=jeune"), d.tap(".fab"), d.wait(500), d.tap('[data-b="repas"]')), lambda c: [] if not d.exists('[data-b="solide"].on') else "Bulle Solide visible trop tôt", wait=700)
    # Signes observés (v0.21) : saisie, question après le repas, analyse
    S("Signes : question après le biberon", lambda: d.open("qa=auth&fx=obs"), lambda c: [] if "comment ça se passe" in (js("__qa.text('.obs-card')") or "") else "Question de suivi absente", wait=900)
    S("Signes : « Rien à signaler » en un tap", lambda: d.tap(".obs-card .obs-ans .chip"), lambda c: [] if not d.exists(".obs-card .obs-ans") or "comment" not in (js("__qa.text('.obs-card')") or "") else "La question reste affichée", wait=900)
    S("Signes : Plus › Note ou signe", lambda: (d.tap(".fab"), d.wait(500), d.tap('[data-b="plus"]'), d.wait(400), d.tap('[data-b="note"]'), d.wait(600), d.tap(".obs-chip")), lambda c: [] if d.exists(".obs-sheet .seg [aria-pressed=true]") else "Intensité absente après le choix d'un signe", wait=600)
    S("Signes : carte et analyse dans Tendances", lambda: (d.open("qa=auth&fx=obs", "#/tendances"), d.wait(900), d.tap(".obs-tr .avg")), lambda c: [] if d.exists(".obs-an .obs-bars") and d.exists(".obs-lines") else "Analyse incomplète", wait=1200, ignore=("La fiche défile", "Bouton trop petit pour le doigt (10 × 10)", "Bouton trop petit pour le doigt (12 × 12) : « Taille", "Bouton trop petit pour le doigt (13 × 13) : « Taille"))  # points des courbes, derrière la fiche : déjà le cas avant  # analyse : page longue, défilement normal
    S("Tendances : courbe de température", lambda: d.open("qa=auth", "#/tendances"), lambda c: [] if d.exists(".wchart.temp .wdot") and d.exists(".wchart.temp .wdot.hot") else "Courbe de température absente ou sans relevé à 38 °C", wait=1500)
    S("Tendances : toucher un jour (couches)", lambda: d.tap(".chart:has(.tr-seg) .bars .col:nth-child(6)"), lambda c: [] if "Couches" in (js("__qa.text('.sheet h2')") or "") else "Le détail du jour ne s'ouvre pas (%s)" % js("__qa.text('.sheet h2')"), wait=900)
    S("Détail : passer à « Toutes »", lambda: d.tap(".sheet .det-seg button:last-child"), lambda c: [] if "Couches ·" in (js("__qa.text('.sheet h2')") or "") else "Le filtre ne change pas la liste (%s)" % js("__qa.text('.sheet h2')"), wait=700)
    S("Tendances : total du sommeil", lambda: (press(d, ".sheet .row .btn.ghost"), ready(d, ".chart .avg.sommeil"), d.tap(".chart .avg.sommeil")), lambda c: [] if "7 jours" in (js("__qa.text('.sheet h2')") or "") and d.exists(".sheet .det-stats") else "Le détail des 7 jours ne s'ouvre pas", wait=900, ignore=("La fiche défile",))
    S("Couches : vue « Toutes »", lambda: (press(d, ".sheet .row .btn.ghost"), ready(d, ".tr-seg button:last-child"), d.tap(".tr-seg button:last-child")), lambda c: [] if d.exists(".bars .fill.deux") and d.exists(".bars .fill.couche") else "Barres empilées absentes", wait=900)
    S("Rythme : toucher un jour montre sa vague", lambda: d.tap(".rh-days button:nth-child(5)"), lambda c: [] if "sommeil" in (js("__qa.text('.rh-top p')") or "") and d.exists('.rh-days [aria-pressed="true"]') else "La vague du jour ne s'affiche pas (%s)" % js("__qa.text('.rh-top')"), wait=1600)
    S("Sommeil : toucher un jour le détaille", lambda: (js("document.querySelector('.tw-sleep .col').scrollIntoView({block:'center'}) || 1"), d.wait(300), d.tap(".tw-sleep .col:nth-of-type(5)")), lambda c: [] if d.exists(".tw-sleep .tw-row") else "Le détail du sommeil ne s'affiche pas", wait=900)
    S("Repas : toucher un jour le détaille", lambda: (js("document.querySelector('.tw-feed .col').scrollIntoView({block:'center'}) || 1"), d.wait(300), d.tap(".tw-feed .col:nth-of-type(5)")), lambda c: [] if "ml" in (js("__qa.text('.tw-feed .tw-row')") or "") + (js("__qa.text('.tw-feed .tw-rows')") or "") else "Le détail des repas ne s'affiche pas", wait=900)

    # Google Agenda : première connexion depuis l'app iPhone (extensions natives simulées)
    gbtn = ".gc-intro .btn.primary"
    S("App iPhone : connecter Google Agenda", lambda: (d.open("qa=auth&fx=gcalapp", "#/google-agenda"), ready(d, gbtn), d.tap(gbtn)),
      lambda c: ([] if d.exists(".kpis") else ["L'agenda n'apparaît pas connecté"])
      + ([] if js("(__qa.calls.filter(function (x) { return x.b && x.b.action === 'connect'; })[0] || {b:{}}).b.code") == "code-app" else ["Le code de Google n'est pas envoyé au serveur"])
      + ([] if js("__qa.native.join(' ')").endswith("init:offline login:offline:https://www.googleapis.com/auth/calendar.app.created init:online") else ["Étapes natives inattendues : %s" % js("__qa.native.join(' ')")]), wait=1200)
    S("App iPhone : écran Google fermé", lambda: (d.open("qa=auth&fx=gcalannule", "#/google-agenda"), ready(d, gbtn), d.tap(gbtn)),
      lambda c: [] if d.exists(gbtn) and not d.exists(".toast.err") and js("__qa.native[__qa.native.length - 1]") == "init:online" else "L'annulation affiche une erreur ou laisse Google dans le mauvais mode", wait=900)

    # Invitation vers l'app de l'App Store (v0.21.2) : web app sur iPhone, une fois connecté
    S("App Store : invitation sur iPhone", lambda: d.open("qa=auth&fx=appstore"), lambda c: [] if d.exists(".asi .as-badge") and "même compte Google" in (js("__qa.text('.asi')") or "") else "Invitation App Store absente", wait=2600)
    S("App Store : « Plus tard » referme et mémorise", lambda: d.tap(".asi .btn.ghost"), lambda c: [] if not d.exists(".asi") and js("JSON.parse(localStorage.getItem('gloups.asInvite')).n") == 1 else "L'invitation reste ouverte ou n'est pas mémorisée", wait=700)

    S("Tableau de bord : effet de la pop-up", lambda: (d.open("qa=auth&fx=popup", "#/admin"), d.wait(900), d.tap(".adm-tabs button:nth-child(3)")), lambda c: [] if [x.split()[0] for x in (js("Array.prototype.map.call(document.querySelectorAll('.adm-poprow'), function (e) { return e.textContent; })") or [])] == ["Alice", "Bruno", "Chloé", "David"] else "Suivi de la pop-up absent ou incomplet", wait=700)

    # 10. Invitation à donner son avis après une saisie
    # Alarme du prochain repas (bêta) : la lune se glisse sans changer d'onglet, survit à un rafraîchissement, sonne, se coupe et se désactive
    al = lambda k: js("(JSON.parse(localStorage.getItem('gloups.alarme') || '{}'))[%r]" % k)
    haut = lambda: js("(document.querySelector('.pill') || {}).offsetHeight || 0")
    def dormir():
        d.tap(".fab"); d.wait(500); d.tap(".bub[data-b=sommeil]")
    S("Alarme du repas : la nuit, un sommeil lancé déplie le minuteur", lambda: (d.open("qa=auth&fx=alarme,nosleep"), dormir()), lambda c: ([] if haut() > 190 and d.exists(".pill.al-on") else ["Le minuteur ne se déplie pas (%s px)" % haut()]) + (["La carte est restée sur l'accueil"] if d.exists(".al-card") else []), wait=2200)
    S("Alarme du repas : sans réponse, il se replie sans alarme", lambda: wait_until(d, lambda: not d.exists(".pill.al-on"), 12.0), lambda c: [] if haut() < 90 and not al("on") else "Le minuteur reste déplié ou l'alarme est mise toute seule", wait=900)
    def lune():
        d.tap(".al-lune"); d.wait(1000)
        d.drag(".al-zone", fx=0.5, fy=0.4, dx=60, dy=20, ms=400)
    S("Alarme du repas : glisser la lune met l'alarme", lune, lambda c: ([] if al("on") and al("m") > 210 and al("at") else ["Glisser la lune n'a pas réglé l'alarme (%s min)" % al("m")]) + ([] if c.get("hash") in ("", "#/", "#/home") else ["Le glissé a changé d'onglet"]), wait=300)
    S("Alarme du repas : repliée, l'heure est dans le minuteur", lambda: wait_until(d, lambda: not d.exists(".pill.al-on"), 6.0), lambda c: [] if haut() < 90 and "Alarme à" in (js("__qa.text('.al-set .al-line2')") or "") else "L'heure de l'alarme n'est pas dans le minuteur", wait=900)
    # Un pouce descend un peu en glissant : le téléphone ne doit pas pouvoir prendre le geste pour un défilement
    S("Alarme du repas : la lune tenue ne s'arrête pas en route", lambda: (d.tap(".al-lune"), d.wait(900)), lambda c: [] if js("(function () { var e = new Event('touchstart', { bubbles: true, cancelable: true }); e.touches = [{ clientX: 0, clientY: 0 }, { clientX: 1, clientY: 1 }]; document.querySelector('.al-zone').dispatchEvent(e); return e.defaultPrevented; })()") else "Le téléphone peut encore prendre le geste pour un défilement", shot=False)
    S("Alarme du repas : un rafraîchissement garde le réglage", lambda: js("document.dispatchEvent(new Event('visibilitychange'))"), lambda c: [] if d.exists(".pill.al-on") and al("on") else "Le réglage a disparu au rafraîchissement", wait=900)
    S("Alarme du repas : écran Sonnerie", lambda: d.tap(".pill .al-spk"), lambda c: [] if d.exists(".al-full .al-tones") else "L'écran Sonnerie ne s'ouvre pas", wait=1200)
    S("Alarme du repas : choisir la Harpe", lambda: d.tap(".al-tones button:nth-child(3)"), lambda c: [] if al("tone") == 2 else "La sonnerie n'a pas changé", shot=False)
    S("Alarme du repas : essai", lambda: d.tap(".al-low .al-big"), lambda c: [] if d.exists(".al-ring .al-clock") else "L'essai ne s'affiche pas", wait=1200)
    S("Alarme du repas : revenir aux réglages", lambda: d.tap(".al-low .al-quiet"), lambda c: [] if d.exists(".al-full .al-tones") else "Le retour aux réglages ne marche pas", shot=False, wait=900)
    S("Alarme du repas : désactiver l'option", lambda: d.tap(".al-low .al-quiet"), lambda c: [] if not d.exists(".al-lune") and not d.exists(".al-full") and d.exists(".pill") and al("opt") is False else "L'alarme est toujours là", wait=1200)
    S("Alarme du repas : le jour, le minuteur reste simple", lambda: (d.open("qa=auth&fx=alarme,jour,nosleep"), dormir()), lambda c: [] if d.exists(".al-lune") and haut() < 90 else "L'alarme est proposée en dehors des heures choisies", wait=2200)
    S("Alarme du repas : réglages d'usine, 22 h à 9 h", lambda: d.open("qa=auth&fx=alarme,defaut", "#/reglages"), lambda c: [] if js("Array.prototype.map.call(document.querySelectorAll('.al-hours input'), function (e) { return e.value; }).join()") == "22:00,09:00" else "Heures par défaut absentes ou fausses", wait=1200)
    S("Alarme du repas : elle sonne à l'heure", lambda: (d.open("qa=auth&fx=sonne"), wait_until(d, lambda: d.exists(".al-ring"), 20.0)), lambda c: [] if d.exists(".al-ring .al-clock") and al("at") is None else "L'alarme n'a pas sonné", wait=1500)
    S("Alarme du repas : noter le repas depuis l'alarme", lambda: d.tap(".al-low .al-big"), lambda c: [] if not d.exists(".al-full") and d.exists(".sheet") else "La fiche du repas ne s'ouvre pas", wait=1500)
    js("localStorage.removeItem('gloups.alarme')")

    def avis():
        d.open("qa=auth&fx=avis,nosleep")
        plus(d, rv, "couche", "pipi")
    S("Avis : saisie puis attente de l'invitation", avis, lambda c: [] if d.exists(".avis-card") else "L'invitation « Votre avis compte » n'apparaît pas", wait=7000)

    # Les étapes ci-dessous rechargent la page : elles restent à la fin pour ne pas perdre les saisies des précédentes
    # Pleurs retirés (bêta 19) : plus de saisie ni de graphique, les anciennes saisies restent lisibles et un minuteur oublié s'arrête
    S("Pleurs : plus de bulle dans le +", lambda: (d.open("qa=auth&fx=pleurs,nosleep"), press(d, ".fab"), ready(d, ".bub.on[data-b=couche]")), lambda c: ([] if js("document.querySelectorAll('.bub.on').length") == 4 else ["Le + n'a pas quatre bulles"]) + (["La bulle Pleurs est encore là"] if d.exists(".bub[data-b=pleurs]") else []), wait=500)
    S("Pleurs : un minuteur déjà lancé reste arrêtable", lambda: d.open("qa=auth&fx=pleurs,nosleep"), lambda c: [] if "Pleurs" in (js("__qa.text('.pills')") or "") and d.exists(".pill button") else "Le minuteur en cours n'apparaît pas", wait=500)

    # 11. Noter après coup (appui long + arc), sur une famille sans sommeil noté : rien ne gêne la poignée
    def appui_long():
        d.open("qa=auth&fx=sansdodo"); press(d, ".fab"); ready(d, ".bub.on[data-b=sommeil]")
        r = d.gesture(".bub.on[data-b=sommeil]", hold=700); sheet_ready(d); return r
    S("Appui long sur « Sommeil » : noter après coup", appui_long, lambda c: [] if d.exists(".arc") else "L'arc ne s'ouvre pas", wait=300)
    if d.exists(".arc"):
        r0 = js("__qa.text('.arc-read')")
        S("Arc : toucher le centre (rien ne bouge)", lambda: d.gesture(".arc svg", fx=0.46, fy=0.62), lambda c: [] if js("__qa.text('.arc-read')") == r0 else "Les poignées ont sauté", wait=400)
        # Le doigt se pose sur la poignée de début (et non à un endroit fixe) : l'étape ne dépend plus de l'heure
        hp = js("(function(){var s=document.querySelector('.arc svg').getBoundingClientRect(),h=document.querySelector('.arc .arc-h').getBoundingClientRect();return {fx:(h.left+h.width/2-s.left)/s.width,fy:(h.top+h.height/2-s.top)/s.height};})()") or {"fx": 0.86, "fy": 0.42}
        S("Arc : glisser une poignée", lambda: d.drag(".arc svg", fx=hp["fx"], fy=hp["fy"], dx=-60, dy=-40, ms=500), lambda c: [] if js("__qa.text('.arc-read')") != r0 else "La poignée n'a pas bougé", wait=500)
        # Demandé par Axel le 17/12 : la poignée suit le doigt jusqu'au bout de l'arc, d'un seul geste (sans lâcher et reprendre)
        def to_left_end():
            hp2 = js("(function(){var s=document.querySelector('.arc svg').getBoundingClientRect(),h=document.querySelector('.arc .arc-h').getBoundingClientRect();return {fx:(h.left+h.width/2-s.left)/s.width,fy:(h.top+h.height/2-s.top)/s.height,w:s.width,h:s.height,x:h.left+h.width/2-s.left,y:h.top+h.height/2-s.top};})()")
            return d.drag(".arc svg", fx=hp2["fx"], fy=hp2["fy"], dx=0.06 * hp2["w"] - hp2["x"], dy=0.86 * hp2["h"] - hp2["y"], ms=700)
        def long_enough(c):
            m = re.search(r"(\d+)\s*h", js("__qa.text('.arc-read .d')") or "")
            return [] if m and int(m.group(1)) >= 3 else "Le début n'atteint pas le bout gauche en un geste : " + str(js("__qa.text('.arc-read')"))
        S("Arc : début amené au bout gauche d'un seul geste", to_left_end, long_enough, wait=500)
        S("Arc : fermer", lambda: press(d, ".sheet .btn.ghost.small"), lambda c: [] if sheet_gone(d) else "La fiche ne se ferme pas", wait=300)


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
        label = ("ios-" if a.engine == "ios-sd" else "ios-clavier-") + (a.ios_device or "iphone").replace(" ", "-").lower()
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
            (run_clavier if a.engine == "ios" else run_all)(d, rv)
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
