"""Assemble les rapports (WebKit et iPhone simulé) en une page : tests/qa/site/index.html, captures réduites en JPEG."""
import glob, html, json, os, sys
from PIL import Image

src = sys.argv[1] if len(sys.argv) > 1 else "tests/qa/out"
dst = sys.argv[2] if len(sys.argv) > 2 else "tests/qa/site"
os.makedirs(dst, exist_ok=True)
reports = []
for f in sorted(glob.glob(os.path.join(src, "**", "report.json"), recursive=True)):
    r = json.load(open(f)); r["dir"] = os.path.dirname(f); reports.append(r)
total = sum(r["problems"] for r in reports)
summary = {"total": total, "runs": [{"label": r["label"], "problems": r["problems"], "steps": len(r["steps"]),
           "failed": [{"n": s["n"], "name": s["name"], "problems": s["problems"]} for s in r["steps"] if s["problems"]],
           "notes": [{"n": s["n"], "name": s["name"], "notes": s.get("notes", [])} for s in r["steps"] if s.get("notes")]} for r in reports]}
summary["logs"] = {os.path.relpath(f, src): open(f, errors="replace").read()[-6000:] for f in glob.glob(os.path.join(src, "**", "*.log"), recursive=True)}
json.dump(summary, open(os.path.join(dst, "summary.json"), "w"), ensure_ascii=False, indent=1)
parts = ['<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Gloups : rapport de tests</title>',
         '<style>body{font:15px system-ui;margin:20px;color:#1E2A24;background:#F7F2E8}h2{margin-top:32px}.s{display:inline-block;vertical-align:top;width:210px;margin:6px;background:#fff;border-radius:12px;padding:8px}.s img{width:100%;border-radius:8px}.pb{outline:3px solid #C0392B}.ok{color:#2B7262}.ko{color:#C0392B}.nt{color:#7A776E}small{display:block}</style>',
         "<h1>Gloups : rapport de tests</h1><p>%d problème(s)</p>" % total]
for r in reports:
    lab = r["label"]; os.makedirs(os.path.join(dst, lab), exist_ok=True)
    parts.append('<h2>%s : <span class="%s">%d problème(s)</span> sur %d étapes</h2>' % (html.escape(lab), "ko" if r["problems"] else "ok", r["problems"], len(r["steps"])))
    for s in r["steps"]:
        img = ""
        if s.get("shot") and os.path.exists(os.path.join(r["dir"], s["shot"])):
            out = os.path.join(lab, s["shot"].replace(".png", ".jpg"))
            im = Image.open(os.path.join(r["dir"], s["shot"])).convert("RGB"); im.thumbnail((480, 1040)); im.save(os.path.join(dst, out), quality=72)
            img = '<a href="%s"><img src="%s" loading="lazy"></a>' % (out, out)
        pb = "".join("<small class=ko>%s</small>" % html.escape(p) for p in s["problems"]) + "".join("<small class=nt>%s</small>" % html.escape(p) for p in s.get("notes", []))
        parts.append('<div class="s%s"><b>%d. %s</b>%s%s</div>' % (" pb" if s["problems"] else "", s["n"], html.escape(s["name"]), pb, img))
open(os.path.join(dst, "index.html"), "w").write("\n".join(parts))
print("Rapport :", total, "problème(s)")
