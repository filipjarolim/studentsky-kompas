import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CITIES } from "../data/housingData";
import { buildKnowledge } from "./askContext";
import { parseAsk } from "./askParse";
import { sourcesFor } from "./askSources";

describe("dotaz na kompas", () => {
  it("pozná město, rozpočet a úspory", () => {
    const tune = parseAsk("V Praze při 12 000 Kč a úsporách 40 000, napřímo, na 3 roky, akontace 10 %");
    assert.deepEqual(tune.cities, ["praha"]);
    assert.equal(tune.budget, 12_000);
    assert.equal(tune.savings, 40_000);
    assert.equal(tune.viaAgency, false);
    assert.equal(tune.horizonYears, 3);
    assert.equal(tune.downPaymentRate, 0.1);
  });

  it("následná otázka si nechá město z předchozí", () => {
    const tune = parseAsk("a kolej?", "Jak vyjde Brno při 16 tisících");
    assert.deepEqual(tune.cities, ["brno"]);
    assert.equal(tune.budget, 16_000);
  });

  it("fixace 5 let nemění horizont bydlení", () => {
    const tune = parseAsk("Jaká je sazba fixace na 5 let?");
    assert.equal(tune.horizonYears, 1);
  });

  it("přepočet obsahuje koleje a verdikt", () => {
    const perM2 = Object.fromEntries(CITIES.map((city) => [city.id, city.perM2])) as Record<
      (typeof CITIES)[number]["id"],
      number
    >;
    const text = buildKnowledge({ perM2, origin: "snapshot" }, "Která kolej v Brně je nejlevnější?");
    assert.match(text, /Ptá se na: Brno/);
    assert.match(text, /SKM MUNI/);
    assert.match(text, /KaM VUT/);
    assert.match(text, /Při .* v Brně/);
    assert.match(text, /Kolej /);
    assert.match(text, /1\+kk/);
  });

  it("ke koleji v Brně přiloží ceníky škol, ne nájem", () => {
    const sources = sourcesFor("Která kolej v Brně je nejlevnější?");
    const publishers = sources.map((source) => source.publisher);
    assert.deepEqual(publishers, ["SKM MUNI", "Koleje a menzy VUT", "SKM MENDELU"]);
    assert.ok(sources.every((source) => source.url.startsWith("https://")));
  });

  it("u spolubydlení v Praze je zdroj Sreality", () => {
    const sources = sourcesFor("Vyjde v Praze spolubydlení při 16 000 Kč?");
    assert.deepEqual(
      sources.map((source) => source.publisher),
      ["Sreality.cz"],
    );
  });

  it("obecný dotaz má aspoň jeden zdroj", () => {
    const sources = sourcesFor("Co kompas u nájmu nepočítá?");
    assert.ok(sources.length > 0);
    assert.ok(sources.some((source) => source.publisher === "UlovDomov"));
  });
});
