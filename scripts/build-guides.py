#!/usr/bin/env python3
"""Fabrique les pages publiques guides/*.html et sitemap.xml à partir de scripts/guides/*.html.
Chaque source commence par des lignes « clé: valeur » (titre, description, h1, maj), puis une ligne vide, puis le contenu.
Usage : python3 scripts/build-guides.py"""
import datetime, html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://gloups.info/"
APP = "https://apps.apple.com/fr/app/id6846200652"
MOIS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split()

PAGE = """<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; base-uri 'self'; form-action 'none'; object-src 'none'">
<title>{titre}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{url}">
<meta name="apple-itunes-app" content="app-id=6846200652">
<meta property="og:type" content="article">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="Gloups">
<meta property="og:title" content="{titre}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{site}icons/icon-512.png">
<link rel="icon" href="../icons/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../css/app.css">
<link rel="stylesheet" href="../css/guides.css">
<script type="application/ld+json">{ld}</script>
</head>
<body>
<main class="screen plain doc guide">
<a href="{accueil}" class="row small retour"><img src="../icons/icon.svg" alt="" width="32" height="32" class="logo s">{retour}</a>
<h1 class="title-l">{h1}</h1>
{corps}
<aside class="card green essai">
<h2 class="title-m">Notez tout ça en un geste</h2>
<p>Gloups est le carnet de bébé partagé entre les deux parents : tétées, biberons, siestes et couches. L'app est gratuite et sans publicité.</p>
<p class="row wrap"><a class="as-badge" href="{app}"><img src="../icons/app-store-fr.svg" alt="Télécharger dans l'App Store" width="152" height="48"></a>
<a class="btn light" href="../?src=guide">Android ou ordinateur</a></p>
</aside>
{autres}
<p class="small muted">Mis à jour le {date}. Ces repères sont des moyennes et ne remplacent pas l'avis d'un professionnel de santé. <a href="../confidentialite.html">Confidentialité</a> · <a href="../support.html">Contact</a></p>
</main>
</body>
</html>
"""

def lire(p):
    tete, corps = p.read_text(encoding="utf-8").split("\n\n", 1)
    d = dict(l.split(": ", 1) for l in tete.splitlines())
    d.update(slug=p.stem, corps=corps.strip())
    return d

def main():
    pages = [lire(p) for p in sorted((ROOT / "scripts/guides").glob("*.html"))]
    guides = [g for g in pages if g["slug"] != "index"]
    urls = [(SITE, max(g["maj"] for g in pages))]
    for g in pages:
        accueil = g["slug"] == "index"
        url = SITE + "guides/" + ("" if accueil else g["slug"] + ".html")
        d = datetime.date.fromisoformat(g["maj"])
        # Accueil des guides : tous. Ailleurs : les six suivants dans l'ordre, pour que chaque page soit liée autant que les autres
        i = 0 if accueil else guides.index(g) + 1
        voisins = guides if accueil else (guides + guides)[i:i + 6]
        liens = "\n".join(f'<li><a href="{o["slug"]}.html">{html.escape(o["h1"])}</a></li>' for o in voisins)
        ld = {"@context": "https://schema.org", "@type": "WebPage" if accueil else "Article", "headline": g["h1"],
              "description": g["description"], "dateModified": g["maj"], "inLanguage": "fr", "url": url,
              "publisher": {"@type": "Organization", "name": "Gloups", "url": SITE}}
        if g["slug"].startswith("application-"):
            ld = {"@context": "https://schema.org", "@graph": [{k: v for k, v in ld.items() if k != "@context"},
                  {"@type": "MobileApplication", "name": "Gloups", "operatingSystem": "iOS, Android (navigateur)", "applicationCategory": "HealthApplication",
                   "inLanguage": "fr", "url": SITE, "installUrl": APP, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"},
                   "description": "Carnet de bébé partagé entre parents : tétées, biberons, siestes et couches. Gratuit et sans publicité."}]}
        e = lambda k: html.escape(g[k], quote=True)
        out = PAGE.format(titre=e("titre"), description=e("description"), h1=html.escape(g["h1"]), url=url, site=SITE, app=APP,
                          ld=json.dumps(ld, ensure_ascii=False).replace("<", "\\u003c"), corps=g["corps"],
                          accueil="../" if accueil else "./", retour="Gloups" if accueil else "Tous les guides",
                          autres=f'<h2 class="title-m">{"Les guides" if accueil else "À lire aussi"}</h2>\n<ul>\n{liens}\n</ul>',
                          date=f"{d.day}{'er' if d.day == 1 else ''} {MOIS[d.month - 1]} {d.year}")
        out = re.sub(r" ([?!:;»])", "\u00a0\\1", out).replace("« ", "«\u00a0")  # espaces insécables à la française
        (ROOT / "guides" / (g["slug"] + ".html")).write_text(out, encoding="utf-8")
        urls.append((url, g["maj"]))
    corps = "".join(f"  <url><loc>{u}</loc><lastmod>{m}</lastmod></url>\n" for u, m in urls)
    (ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + corps + "</urlset>\n", encoding="utf-8")
    # Résumé en texte simple pour les assistants qui le lisent (llms.txt)
    t = ("# Gloups\n\n> Application gratuite et sans publicité, en français, pour suivre bébé à deux : tétées, biberons, siestes, couches, poids, santé. "
         f"iPhone : {APP} ; Android et ordinateur : {SITE}\n\n## Guides\n\n")
    t += "".join(f"- [{g['h1']}]({SITE}guides/{g['slug']}.html) : {g['description']}\n" for g in guides)
    (ROOT / "llms.txt").write_text(t, encoding="utf-8")
    print(len(pages), "pages")

main()
