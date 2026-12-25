// Fabrique la fiche imprimable (PDF A4 et aperçu PNG) à partir de scripts/guides/fiche.print.
// Usage : node scripts/build-fiche.js (demande playwright, et fonts/google-sans-flex.woff2 : voir pages.yml)
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const R = path.join(__dirname, ".."), uri = (p, m) => `data:${m};base64,` + fs.readFileSync(path.join(R, p)).toString("base64");
const html = fs.readFileSync(path.join(__dirname, "guides/fiche.print"), "utf8")
  .replace("ROWS", ("<tr>" + "<td></td>".repeat(8) + "</tr>").repeat(20))
  .replace("ICON", uri("icons/icon.svg", "image/svg+xml"))
  .replace("<style>", `<style>@font-face{font-family:"Google Sans Flex";src:url(${uri("fonts/google-sans-flex.woff2", "font/woff2")});font-weight:100 900}`);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 794, height: 1123 } });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: path.join(R, "guides/fiche-suivi-nouveau-ne.pdf"), format: "A4", printBackground: true });
  await p.screenshot({ path: path.join(R, "guides/fiche-suivi-nouveau-ne.png") });
  await b.close();
})();
