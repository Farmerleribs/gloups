"""Gloups : écrans d'arrivée (accueil avant connexion, invitation, Instagram, compte sans famille), sur le web et dans l'app iPhone.

  python3 tests/qa/arrivee.py --engine webkit|chromium [--base http://localhost:8765]

À chaque taille d'écran, la mèche du bébé et la lune sont entières (vérifié sur l'image), la mèche ne touche pas la pastille
« Invitation » même quand le bébé se balance, la carte ne recouvre jamais le texte et rien ne déborde en largeur.
L'app iPhone est imitée : pont Capacitor factice, place de la barre d'état et de l'îlot.
Captures : tests/qa/out/arrivee-<moteur>/. Code de sortie 1 si un problème est trouvé."""
import argparse, base64, os, sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"
ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"
MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15"
# Navigateur : la page visible, sans les barres de Safari ou de Chrome
WEB = [(320, 454, IPHONE), (375, 548, IPHONE), (375, 635, IPHONE), (393, 659, IPHONE), (440, 763, IPHONE), (360, 640, ANDROID),
       (384, 781, ANDROID), (412, 839, ANDROID), (820, 1180, IPHONE), (1440, 900, MAC)]
# App iPhone : tout l'écran, avec la hauteur de la barre d'état ou de l'îlot
APP = [(320, 568, 20), (375, 667, 20), (375, 812, 50), (390, 844, 47), (393, 852, 59), (414, 736, 20), (440, 956, 62)]
SCREENS = {"accueil": "qa=anon", "invitation": "qa=anon&invite=952W-B5F", "sans-famille": "qa=auth&fx=empty",
           "rejoint": "qa=auth&invite=952W-B5F", "instagram": "qa=anon&fx=insta", "instagram-android": "qa=anon&fx=android"}
IN_APP = ("accueil", "invitation", "sans-famille")

BRIDGE = """(() => {
  const plugin = () => new Proxy({}, { get: (t, m) => m === 'then' ? undefined : m === 'addListener' ? () => ({ remove() {} }) : () => Promise.resolve({}) });
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: new Proxy({}, { get: plugin }), registerPlugin: plugin };
})()"""

# Mesures en coordonnées du dessin (wlBaby et wlMoon, js/app.js), ramenées à l'écran
CHECK = """(safe) => {
  const q = s => document.querySelector(s), box = e => e && e.getBoundingClientRect(), out = [];
  const place = svg => { const v = svg.viewBox.baseVal, b = box(svg), k = b.width / v.width; return (x, y) => [b.left + (x - v.x) * k, b.top + (y - v.y) * k]; };
  const baby = q('.wl-baby svg, .ia-logo svg'), moon = q('.wl-moon');
  if (!baby) return { out: ['pas de bébé à l’écran'], points: [] };
  const at = place(baby), BOB = 9, tip = at(45, 16.4)[1], chin = at(46, 83)[1], right = at(72, 57)[0];
  const points = [['mèche du bébé', ...at(45, 18), [244, 239, 228]]];
  const chip = box(q('.wl-chip')), logo = box(q('.ia-logo')), title = box(q('.wl-title, .ia-title')), card = box(q('.wl-card')), hero = box(q('.wl-hero'));
  const end = Math.max(...[...document.querySelectorAll('.wl-tag, .ia-text, .as-hero')].map(e => box(e).bottom));
  if (chip) { if (tip - BOB < chip.bottom) out.push('la mèche touche « Invitation »'); }
  else if (logo) { const r = logo.width / 2, y = logo.top + r; if (y - tip > r - 4 || chin - y > r - 4) out.push('le visage sort de la pastille ronde'); }
  else if (tip - BOB < safe + 4) out.push('la mèche monte trop haut');
  if (title.top < chin + 4) out.push('le titre touche le visage');
  if (card && card.top - end < 8) out.push('la carte recouvre le texte de ' + Math.round(end - card.top) + ' px');
  if (hero && end > hero.bottom - 8) out.push('le texte sort du vert');
  if (moon) {
    const m = box(moon.querySelector('path'));
    points.push(['lune', ...place(moon)(-1.75, 10), [233, 185, 122]]);
    if (m.left < right + 4 || m.right > innerWidth - 8) out.push('lune mal placée');
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push('la page déborde en largeur');
  return { out, points };
}"""
# Un dessin coupé laisse voir le fond à la place de sa couleur
PIXELS = """async ([png, points]) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'), g = c.getContext('2d'), k = im.width / innerWidth; c.width = im.width; c.height = im.height; g.drawImage(im, 0, 0);
  return points.filter(([n, x, y, rgb]) => { const d = g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data; return rgb.some((v, i) => Math.abs(v - d[i]) > 20); }).map(p => p[0] + ' : dessin coupé');
}"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--engine", default="chromium"); ap.add_argument("--base", default="http://localhost:8765")
    a = ap.parse_args()
    out = os.path.join(HERE, "out", "arrivee-" + a.engine); os.makedirs(out, exist_ok=True)
    seen, bad = 0, 0
    with sync_playwright() as p:
        opts = {"executable_path": "/usr/bin/google-chrome"} if a.engine == "chromium" and os.path.exists("/usr/bin/google-chrome") else {}
        browser = getattr(p, a.engine).launch(**opts)
        for w, h, agent, safe in [(w, h, ua, None) for w, h, ua in WEB] + [(w, h, IPHONE, s) for w, h, s in APP]:
            app = safe is not None
            for screen in IN_APP if app else SCREENS:
                ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, reduced_motion="reduce", locale="fr-FR", timezone_id="Europe/Paris", service_workers="block", user_agent=agent)
                page = ctx.new_page(); errors = []
                page.on("pageerror", lambda e: errors.append("erreur : " + str(e)[:120]))
                # Rien ne sort vers Google : le bouton de secours s'affiche
                page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(a.base) else r.abort())
                if app: page.add_init_script(BRIDGE)
                page.goto(a.base + "/?" + SCREENS[screen]); page.wait_for_selector("main")
                if app: page.add_style_tag(content=":root { --safe-top: %dpx; --safe-bottom: %dpx; }" % (safe, 34 if safe > 20 else 0))
                if screen == "rejoint":
                    page.get_by_role("button", name="Rejoindre la famille").click(); page.wait_for_selector("main.joined")
                page.evaluate("document.fonts.ready.then(() => 1)"); page.wait_for_timeout(300)
                name = "%s-%s-%dx%d" % ("app" if app else "web", screen, w, h)
                shot = page.screenshot(path=os.path.join(out, name + ".png"))
                r = page.evaluate(CHECK, safe or 0)
                found = r["out"] + page.evaluate(PIXELS, [base64.b64encode(shot).decode(), r["points"]]) + errors
                seen += 1
                if found: bad += 1; print("KO  ", name, ":", " ; ".join(found), flush=True)
                ctx.close()
        browser.close()
    print("%d écrans d'arrivée, %d problème(s)" % (seen, bad)); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
