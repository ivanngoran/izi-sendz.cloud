// Recopie data/pricing.json dans le HTML statique (lu sans JavaScript et par les robots).
// Usage : node tools/render-prices.mjs           met à jour index.html et tarifs.html
//         node tools/render-prices.mjs --check   échoue si le HTML n'est plus à jour
import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const data = JSON.parse(await readFile(new URL("data/pricing.json", root), "utf8"));
const rates = data.rates.ratesPerEUR;
const conv = (xof, cur) => (xof / rates.XOF) * rates[cur];

// Mêmes règles d'arrondi que app.js.
function money(v, currency) {
  const o = { style: "currency", currency };
  if (v >= 100) o.minimumFractionDigits = o.maximumFractionDigits = 0;
  else if (v < 1) o.maximumSignificantDigits = 2;
  // L'espace de « F CFA » varie selon la version de Node : on la fixe.
  return new Intl.NumberFormat("fr-FR", o).format(v).replace(/F\sCFA/, "F CFA");
}
const prices = (xof, cur) => [cur, "EUR", "USD"].map((c) => money(conv(xof, c), c));

function setOut(html, key, value) {
  const re = new RegExp(`(data-out="${key}">)[^<]*`, "g");
  if (!re.test(html)) throw new Error(`data-out="${key}" introuvable`);
  return html.replace(re, (_, tag) => tag + value);
}

const home = data.countries.find((c) => c.code === data.defaultCountry);
const rows = data.countries.map((c) => {
  const cells = [c.sms, c.whatsapp].flatMap((p) => prices(p, c.currency)).map((v) => `<td class="num">${v}</td>`).join("");
  return `<tr data-name="${c.name.toLowerCase()}"><td>${c.name}</td><td><code>${c.currency}</code></td>${cells}</tr>`;
}).join("");

const check = process.argv.includes("--check");
for (const name of ["index.html", "tarifs.html"]) {
  const file = new URL(name, root);
  const before = await readFile(file, "utf8");
  let html = before;
  for (const [key, xof] of [["sms", home.sms], ["wa", home.whatsapp]]) {
    const [local, eur, usd] = prices(xof, home.currency);
    html = setOut(html, `${key}-local`, local);
    html = setOut(html, `${key}-eur`, eur);
    html = setOut(html, `${key}-usd`, usd);
    html = setOut(html, `${key}-tot`, prices(xof * 1000, home.currency).join(" · "));
  }
  html = html.replace(/(<tbody id="pf-table">).*?(<\/tbody>)/s, (_, open, close) => open + rows + close);
  html = html.replace(/(id="pf-date">)[^<]*/, (_, tag) => tag + data.rates.updatedAt.split("-").reverse().join("/"));
  if (html === before) continue;
  if (check) {
    console.error(`${name} : prix statiques périmés, lancer node tools/render-prices.mjs`);
    process.exitCode = 1;
  } else {
    await writeFile(file, html);
    console.log(`${name} mis à jour.`);
  }
}
