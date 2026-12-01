import { readFile, access } from "node:fs/promises";
import assert from "node:assert/strict";
const offers = JSON.parse(await readFile("dist/offers.json", "utf8"));
assert(offers.length >= 4);
assert.equal(new Set(offers.map((o) => o.id)).size, offers.length);
for (const o of offers) {
  for (const field of [
    "id",
    "name",
    "tagline",
    "quota",
    "limitations",
    "privacy",
    "checkedAt",
  ])
    assert(
      typeof o[field] === "string" && o[field].length > 0,
      `${o.id}: ${field}`,
    );
  assert(["free-tier", "trial", "startup"].includes(o.kind));
  assert(["yes", "no", "varies"].includes(o.cardRequired));
  for (const field of ["signupUrl", "sourceUrl"])
    assert.equal(new URL(o[field]).protocol, "https:");
  assert(o.steps.length >= 3);
  assert(o.capabilities.length > 0);
}
for (const file of ["index.html", "style.css", "app.js", "core.js", "icon.svg"])
  await access("dist/" + file);
const html = await readFile("dist/index.html", "utf8");
assert(html.includes('lang="en"'));
assert(html.includes("Content-Security-Policy"));
assert(!html.includes("http://"));
console.log(
  `Validated ${offers.length} offers, source links, static assets, English document, and CSP.`,
);
