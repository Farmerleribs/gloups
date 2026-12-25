"""Mode prématuré : tous les cas prévus, un par un.   python3 tests/prema/scenarios.py [--base http://localhost:8766] [--engine chromium|webkit] [--device 393|320]"""
import argparse, re, sys
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright

PARIS = ZoneInfo("Europe/Paris")
FIGE = "(()=>{const D=Date,T0=%d;class F extends D{constructor(...a){if(a.length)super(...a);else super(T0)}static now(){return T0}}window.Date=F})()"
T0 = int(datetime(2026, 12, 25, 11, 0, tzinfo=PARIS).timestamp() * 1000)
ap = argparse.ArgumentParser(); ap.add_argument("--base", default="http://localhost:8766"); ap.add_argument("--engine", default="chromium"); ap.add_argument("--device", type=int, default=393); A = ap.parse_args()
bad = n = 0


def ok(nom, cond, vu=""):
    global bad, n
    n += 1
    if not cond: bad += 1
    print(("OK  " if cond else "PB  ") + nom + ("" if cond else "  →  " + str(vu)[:400]), flush=True)


with sync_playwright() as p:
    br = getattr(p, A.engine).launch()

    def ouvrir(fx, h="", t0=T0, qa="auth"):
        o = dict(viewport={"width": A.device, "height": 852 if A.device > 350 else 568}, has_touch=True, locale="fr-FR", timezone_id="Europe/Paris", reduced_motion="reduce")
        if A.engine == "chromium": o["is_mobile"] = True
        c = br.new_context(**o); c.add_init_script(FIGE % t0); g = c.new_page(); g.set_default_timeout(6000)
        g.goto(A.base + "/?qa=%s&fx=%s%s" % (qa, fx, h)); g.wait_for_selector("main"); g.wait_for_timeout(900); return g
    def txt(g, s="main"): return (g.locator(s).first.inner_text() if g.locator(s).count() else "").replace("\u00a0", " ")
    def age(g): return txt(g, ".who .age")
    def js(g, s): r = g.evaluate(s); g.wait_for_timeout(450); return r
    def bouton(g, t, racine="document"): return js(g, "(()=>{const b=[...%s.querySelectorAll('button')].find(b=>b.textContent.replace(/\\u00a0/g,' ').includes(%r)); if(!b) return false; b.click(); return true})()" % (racine, t))
    def bulles(g, *k):
        js(g, "document.querySelector('.fab').click()")
        for x in k: js(g, "(document.querySelector('.bub.on[data-b=%s]')||{click(){}}).click()" % x)
    def ecrits(g, chemin, m=None): return g.evaluate("([p,m])=>__qa.calls.filter(c=>c.p.includes(p)&&c.m!=='GET'&&(!m||c.m===m)).map(c=>c.b)", [chemin, m])
    def sain(g, nom, defile=True):
        c = g.evaluate("__qa.check()"); pb = [x for x in c["problems"] if not (defile and "défile" in x) and not ("(29 × 119)" in x and A.device == 320)] + c["errors"]; ok(nom + " : écran sain", not pb, pb)
    def fin(g): g.context.close()

    # 1. Les deux âges
    for t, a, attendu in [(224, 0, "0 jour · 32 SA"), (224, 24, "24 jours · 35 SA"), (224, 55, "55 jours · 39 SA"), (224, 56, "56 jours · 40 SA"), (224, 57, "57 jours · âge corrigé 1 jour"), (228, 62, "2 mois · âge corrigé 10 jours"),
                          (224, 123, "4 mois · âge corrigé 2 mois"), (154, 126, "4 mois · 40 SA"), (154, 127, "4 mois · âge corrigé 1 jour"), (258, 22, "22 jours · 40 SA"), (258, 23, "23 jours · âge corrigé 1 jour"), (224, 729, "23 mois · âge corrigé 22 mois"),
                          (224, 730, "23 mois"), (224, 800, "26 mois")]:
        g = ouvrir("prema,seul,t%d,a%d" % (t, a)); ok("âge : né à %d SA + %d, jour %d" % (t // 7, t % 7, a), age(g) == attendu, "%s au lieu de %s" % (age(g), attendu)); fin(g)
    for t in (153, 259, 280):
        g = ouvrir("prema,seul,t%d,a62" % t); ok("terme hors limites (%d jours) ignoré" % t, age(g) == "2 mois", age(g)); fin(g)
    for nom, d in (("fin de l'heure d'été", datetime(2026, 11, 20, 0, 5, tzinfo=PARIS)), ("début de l'heure d'été", datetime(2027, 4, 20, 23, 55, tzinfo=PARIS))):
        g = ouvrir("prema,seul,t224,a90", t0=int(d.timestamp() * 1000)); ok("changement d'heure : " + nom, "âge corrigé 34 jours" in age(g) or "âge corrigé 1 mois" in age(g), age(g)); fin(g)

    # 2. Interrupteur éteint : même avec un terme en base, rien du mode ne s'affiche
    g = ouvrir("seul,t224,a123,nosleep"); ok("interrupteur éteint : âge habituel", age(g) == "4 mois", age(g)); ok("interrupteur éteint : pas de carte", "À décider avec son médecin" not in txt(g))
    js(g, "document.querySelector('.child-btn').click()"); ok("interrupteur éteint : pas de question", "37 semaines" not in txt(g, ".sheet")); fin(g)

    # 3. Inscription
    def inscription(g, oui=None, jumeaux=0):
        js(g, "[...document.querySelectorAll('button')].find(b=>/cr[ée]e/i.test(b.textContent)).click()"); g.fill("input[placeholder='Famille Dupont']", "Martin")
        if jumeaux: bouton(g, "Jumeaux")
        g.locator("input[placeholder^='Prénom']").first.fill("Lou")
        if jumeaux: g.fill("input[placeholder='Prénom du 2e']", "Zoé")
        g.fill("input[type=date]", "2026-10-24"); g.check(".consent-box")
        if oui is not None:
            bouton(g, "Oui", "document.querySelector('.term-box')")
            if oui: g.locator(".term-more select").nth(0).select_option(str(oui // 7)); g.locator(".term-more select").nth(1).select_option(str(oui % 7))
    def envoyer(g): js(g, "document.querySelector('form button[type=submit]').click()"); g.wait_for_timeout(1200)
    g = ouvrir("prema,empty,creer"); inscription(g); ok("inscription : « Non » par défaut", g.evaluate("[...document.querySelectorAll('.term-box .seg button')].map(b=>b.getAttribute('aria-pressed')).join()") == "true,false")
    sain(g, "inscription"); envoyer(g); ok("inscription à terme : aucune écriture de plus", not ecrits(g, "/children") and all("diversif" not in b["settings"] for b in ecrits(g, "/families")), ecrits(g, "/")); fin(g)
    g = ouvrir("prema,empty,creer"); inscription(g, 0); envoyer(g); ok("inscription : « Oui » sans terme bloqué, avec message", not ecrits(g, "create_family") and "Indiquez le terme" in txt(g, ".toast"), txt(g, ".toast")); fin(g)
    g = ouvrir("prema,empty,creer"); inscription(g, 228); envoyer(g); st = [b["settings"] for b in ecrits(g, "/families")]
    ok("inscription prématuré : terme envoyé", ecrits(g, "/children") == [{"birth_term_days": 228}], ecrits(g, "/children")); ok("inscription prématuré : consentement gardé et solides en attente", st and st[-1].get("health_consent") and list(st[-1]["diversif"].values()) == ["off"], st)
    js(g, "location.hash='#/'"); ok("inscription prématuré : l'accueil montre les deux âges", age(g) == "2 mois · âge corrigé 10 jours", age(g)); fin(g)
    g = ouvrir("prema,empty,creer"); inscription(g, 228, 1); ok("jumeaux : même terme annoncé", "même terme" in txt(g, ".term-more")); envoyer(g); st = [b["settings"] for b in ecrits(g, "/families")]
    ok("jumeaux : solides en attente pour les deux", st and len(st[-1]["diversif"]) == 2 and st[-1].get("twins"), st); fin(g)
    g = ouvrir("prema,empty,creer,colonne"); inscription(g, 228); envoyer(g); ok("base pas à jour : la famille est créée et le message le dit", ecrits(g, "create_family") and any(b.get("settings", {}).get("health_consent") for b in ecrits(g, "/families"))); fin(g)
    g = ouvrir("prema,empty,creer"); js(g, "[...document.querySelectorAll('button')].find(b=>/cr[ée]e/i.test(b.textContent)).click()"); bouton(g, "Pas encore né"); ok("pas encore né : question masquée", not g.locator(".term-box").is_visible()); bouton(g, "Déjà né"); ok("déjà né : question affichée", g.locator(".term-box").is_visible()); fin(g)

    # 4. Fiche enfant : noter, corriger, retirer
    kid = "document.querySelector('.child-btn').click()"
    g = ouvrir("prema,seul,a62"); js(g, kid); sain(g, "fiche enfant à terme"); ok("fiche à terme : pas de fiche repères", "Repères officiels" not in txt(g, ".sheet"))
    bouton(g, "Enregistrer", "document.querySelector('.sheet')"); ok("fiche à terme : écriture inchangée", ecrits(g, "/children") == [{"first_name": "Auguste", "birth_date": "2026-10-24", "color": "#2B7262", "due_date": None}] and not ecrits(g, "/families"), ecrits(g, "/")); fin(g)
    g = ouvrir("prema,seul,a62"); js(g, kid); bouton(g, "Oui", "document.querySelector('.term-box')"); g.locator(".term-more select").nth(0).select_option("32"); bouton(g, "Enregistrer", "document.querySelector('.sheet')"); g.wait_for_timeout(500)
    ok("fiche : terme ajouté", ecrits(g, "/children")[-1].get("birth_term_days") == 224 and age(g) == "2 mois · âge corrigé 6 jours", age(g)); ok("fiche : anciennes versions protégées (solides « off »)", list(ecrits(g, "/families")[-1]["settings"]["diversif"].values()) == ["off"])
    js(g, kid); bouton(g, "Non", "document.querySelector('.term-box')"); bouton(g, "Enregistrer", "document.querySelector('.sheet')"); g.wait_for_timeout(500); st = ecrits(g, "/families")[-1]["settings"]
    ok("fiche : terme retiré, tout redevient comme avant", ecrits(g, "/children")[-1]["birth_term_days"] is None and age(g) == "2 mois" and st["diversif"] == {} and st["premsolid"] == {}, st); fin(g)
    for etat in ("on", "off"):
        g = ouvrir("prema,seul,a130,div%s" % etat); js(g, kid); bouton(g, "Oui", "document.querySelector('.term-box')"); g.locator(".term-more select").nth(0).select_option("32"); bouton(g, "Enregistrer", "document.querySelector('.sheet')"); g.wait_for_timeout(400)
        ok("réglage des solides choisi avant (%s) : respecté" % etat, not ecrits(g, "/families"), ecrits(g, "/families")); fin(g)
    g = ouvrir("prema,seul,a62,colonne"); js(g, kid); bouton(g, "Enregistrer", "document.querySelector('.sheet')"); ok("base pas à jour : une fiche sans terme s'enregistre", not g.locator(".sheet").count() or "modifié" in txt(g, ".toast"), txt(g, ".toast")); fin(g)
    g = ouvrir("prema,t224,a62", "#/famille"); t = " ".join(k.inner_text() for k in g.locator(".kid-member").all()).replace("\u00a0", " "); ok("jumeaux : chacun son âge", "2 mois · âge corrigé 6 jours" in t and "30 jours" in t and t.count("corrigé") == 1, t); fin(g)

    # 5. Solides
    g = ouvrir("prema,seul,t224,a112,nosleep"); ok("2 semaines avant 4 mois : rien d'annoncé", "Diversification" not in txt(g) and "cuillères" not in txt(g)); bulles(g, "repas"); ok("pas de bulle « Solide »", not g.locator(".bub.on[data-b=solide]").count()); fin(g)
    g = ouvrir("prema,seul,t224,a121,nosleep"); ok("veille des 4 mois : pas de carte", "À décider" not in txt(g)); fin(g)
    g = ouvrir("prema,seul,t224,a122,nosleep"); ok("4 mois : carte vers le médecin, source citée", "demandez un avis médical" in txt(g) and "Santé publique France" in txt(g)); sain(g, "carte des 4 mois"); bulles(g, "repas"); ok("4 mois : aucune activation automatique", not g.locator(".bub.on[data-b=solide]").count()); js(g, "__qa.reset()")
    bouton(g, "Plus tard"); ok("« Plus tard » : la carte ne revient pas", "À décider" not in txt(g)); fin(g)
    g = ouvrir("prema,seul,t224,a123,nosleep"); bouton(g, "J'ai son accord"); sain(g, "accord du médecin"); bouton(g, "Oui, activer"); g.wait_for_timeout(400); bulles(g, "repas"); ok("accord du médecin : solides activés", g.locator(".bub.on[data-b=solide]").count() == 1); fin(g)
    g = ouvrir("prema,proche,seul,t224,a123,nosleep"); ok("un proche ne voit pas la décision", "À décider" not in txt(g) and "âge corrigé" in age(g)); fin(g)
    g = ouvrir("prema,seul,t224,a123"); js(g, kid); ok("fiche : En attente ou Activée, plus d'« Auto »", "En attente" in txt(g, ".div-set") and "Auto" not in txt(g, ".div-set"), txt(g, ".div-set")); fin(g)

    # 6. Sieste, biberon, tendances, fièvre, repères
    g = ouvrir("prema,seul,t224,a62,sm1"); ok("sieste : estimée dès le premier sommeil, dite indicative", "vers" in txt(g, ".nap") or "maintenant" in txt(g, ".nap"), txt(g, ".nap")); ok("sieste : jamais « Fiable »", "Indicatif" in txt(g, ".nap") and "iable" not in txt(g, ".nap"), txt(g, ".nap")); fin(g)
    g = ouvrir("prema,seul,t200,a40,sm1"); ok("sieste avant terme : pas d'estimation avant 3 sommeils", "à venir" in txt(g, ".nap") and "3 sommeils" in txt(g, ".nap"), txt(g, ".nap")); fin(g)
    g = ouvrir("prema,seul,t224,a62,nosleep"); ok("sieste : indicative avec ses sommeils", "Indicatif" in txt(g, ".nap") and "iable" not in txt(g, ".nap"), txt(g, ".nap")); js(g, "document.querySelector('.nap-help').click()"); ok("aide sieste : limite écrite", "pas encore sur des bébés nés prématurés" in txt(g, ".sheet") and "deux âges" in txt(g, ".sheet"), txt(g, ".sheet")); sain(g, "aide sieste"); fin(g)
    g = ouvrir("prema,seul,t224,a62,sansbib"); bulles(g, "repas", "biberon"); ok("biberon : aucune quantité proposée", txt(g, ".bd-num").startswith("0") and g.locator(".sheet .btn.primary").is_disabled(), txt(g, ".bd-num")); g.locator(".bd-zone").press("ArrowUp"); ok("biberon : le parent règle, l'enregistrement s'ouvre", g.locator(".sheet .btn.primary").is_enabled() and "5 ml" in txt(g, ".sheet .btn.primary")); fin(g)
    g = ouvrir("prema,seul,t224,a62"); bulles(g, "repas", "biberon"); ok("biberon : reprend le dernier noté", txt(g, ".bd-num").startswith("90"), txt(g, ".bd-num")); fin(g)
    g = ouvrir("prema,seul,t224,a62", "#/tendances"); t = txt(g); ok("tendances : courbes et zones gardées, nommées « né à terme », sans alerte", g.locator(".band").count() == 3 and not g.locator(".fill.low").count() and all(x in t for x in ("né à terme : 14 à 17 h", "né à terme : 8 à 12", "né à terme : 6 à 8", "bébés nés à terme")) and "repère 8" not in t, t[-400:]); sain(g, "tendances")
    for i, nom in enumerate(("Sommeil", "Repas", "Couches")):
        js(g, "document.querySelectorAll('.card.chart .avg.tap')[%d].click()" % i); ok("détail %s : repère dit « né à terme »" % nom, "né à terme" in txt(g, ".sheet") and "epère" not in txt(g, ".sheet"), txt(g, ".sheet")); js(g, "__qa.reset()")
    fin(g)
    for a, veut in ((60, True), (120, False)):
        g = ouvrir("prema,seul,t224,a%d" % a); bulles(g, "plus", "temp"); g.locator(".sheet input").first.fill("38,4"); bouton(g, "Enregistrer", "document.querySelector('.sheet')"); ok("fièvre à %d jours : règle actuelle inchangée" % a, ("avant 3 mois" in txt(g, ".toast")) == veut, txt(g, ".toast")); fin(g)
    g = ouvrir("prema,seul,t224,a62"); js(g, kid); bouton(g, "Repères officiels", "document.querySelector('.sheet')"); ok("repères : une source publique par ligne", g.evaluate("[...document.querySelectorAll('.prem-fact')].length===4 && [...document.querySelectorAll('.prem-fact')].every(f=>/^https:\\/\\/(www\\.has-sante\\.fr|professionnels\\.vaccination-info-service\\.fr|www\\.santepubliquefrance\\.fr|www\\.ameli\\.fr)\\//.test(f.querySelector('a').href))")); sain(g, "repères"); fin(g)

    # 7. Alarme (bêta) et fiche pédiatre
    g = ouvrir("prema,seul,t224,a62,alarme"); js(g, "document.querySelector('.al-lune').click()"); ok("alarme : délai demandé, aucun proposé", "équipe qui suit" in txt(g, ".sheet") and g.evaluate("document.querySelector('.sheet select').value") == ""); bouton(g, "Régler l'alarme"); ok("alarme : impossible sans délai", g.locator(".sheet select").count() == 1)
    g.locator(".sheet select").select_option("180"); bouton(g, "Régler l'alarme"); g.wait_for_timeout(900); r = g.evaluate("JSON.parse(localStorage.getItem('gloups.alarme'))"); ok("alarme : délai du parent gardé", r["m"] == 180 and r["cons"], r); fin(g)
    g = ouvrir("seul,a62,alarme"); js(g, "document.querySelector('.al-lune').click()"); ok("alarme : bébé à terme, tiroir habituel", not g.locator(".sheet").count() and g.locator(".al-on").count() == 1); fin(g)
    g = ouvrir("prema,seul,t228,a62,obs", "#/tendances"); g.evaluate("window.__p=null; navigator.share=undefined; Object.defineProperty(navigator,'share',{value:d=>{window.__p=d.text;return Promise.resolve()},configurable:true})")
    js(g, "document.querySelector('.avg.tap.obs').click()"); vu = bouton(g, "fiche pour le pédiatre"); f = g.evaluate("window.__p") or ""
    ok("fiche pédiatre : âges et terme", vu and "âge corrigé" in f and "Naissance à 32" in f and "+ 4" in f, f[:200] or txt(g, ".sheet")[:200]); fin(g)

    # 8. Vie privée : aucune trace du mode dans les compteurs d'usage
    g = ouvrir("prema,seul,t224,a123,nosleep"); js(g, kid); bouton(g, "Repères officiels", "document.querySelector('.sheet')"); g.evaluate("window.dispatchEvent(new Event('pagehide')); document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(400)
    ok("compteurs d'usage : rien sur la prématurité", not re.search(r"prem|terme|corrig|SA\b", str(ecrits(g, "api_v1_track")) + str(ecrits(g, "api_v1_ping"))), ecrits(g, "api_v1_track")); fin(g)
    br.close()
print("%d contrôles, %d problème(s)" % (n, bad)); sys.exit(1 if bad else 0)
