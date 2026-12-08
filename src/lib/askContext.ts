import {
  CITIES,
  CITY_BY_ID,
  FLAT_M2,
  LOAN_YEARS,
  RATE_INDEX,
  RATE_LTV80,
  RATE_LTV90,
  type CityMarket,
} from "../data/housingData";
import { calculate } from "./calculate";
import { formatYears } from "./format";
import { parseAsk } from "./askParse";
import type { PriceLoad } from "./csuPrices";

function kc(value: number): string {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function dormLine(city: CityMarket, detailed: boolean): string {
  const head = `Kolej ${city.name}: medián škol ${kc(city.dorm.monthly)} Kč, rozsah ${kc(city.dorm.min)}–${kc(city.dorm.max)}.`;
  if (!detailed) {
    const schools = city.dorm.schools
      .map((school) => {
        const sorted = [...school.rows].sort((a, b) => a.monthly - b.monthly);
        const cheap = sorted[0];
        return `${school.name} ${kc(school.monthly)}, nejlevnější ${cheap.label} ${kc(cheap.monthly)}`;
      })
      .join(", ");
    return `${head} ${schools}.`;
  }
  const schools = city.dorm.schools.map((school) => {
    const rows = school.rows.map((row) => `${row.label} ${kc(row.monthly)}`).join(", ");
    return `${school.name} medián ${kc(school.monthly)} (${school.cited.publisher}): ${rows}`;
  });
  return `${head} ${schools.join(". ")}.`;
}

export function buildKnowledge(prices: PriceLoad, latest: string, earlier = ""): string {
  const tune = parseAsk(latest, earlier);
  const focus = tune.cities.length ? tune.cities.map((id) => CITY_BY_ID[id].name).join(", ") : "všechna města";
  const origin = prices.origin === "datastat" ? "DataStat CEN0402, byty 2025" : "snímek CEN0402 z 8. 12. 2026";
  const lines = [
    `Ptá se na: ${focus}.`,
    `Přepočet používá rozpočet ${kc(tune.budget)} Kč, úspory ${kc(tune.savings)} Kč, realitku ${tune.viaAgency ? "zapnutou" : "vypnutou"}, horizont ${tune.horizonYears} ${tune.horizonYears === 1 ? "rok" : tune.horizonYears === 3 ? "roky" : "let"} a akontaci ${Math.round(tune.downPaymentRate * 100)} %.`,
    `Sazby Hypoindex listopad 2026: index všech fixací ${RATE_INDEX}, pětiletá fixace do 80 % LTV ${RATE_LTV80}, nad 80 % LTV ${RATE_LTV90}. Do anuity jde jen pětiletá fixace. Úvěr má ${LOAN_YEARS} let, kupovaný byt ${FLAT_M2} m².`,
    "Energie, služby a fond oprav se nepřičítají. Kolejní kauce se mezi školami nemíchá. Kauce 1× u spolubydlení, 2× u 1+kk a provize jednoho nájmu plus DPH jsou předpoklad nástroje. Zelená je do 45 % rozpočtu a úspory kryjí první den, oranžová mezi 45 a 65 % nebo chybí hotovost, červená nad 65 % nebo akontace nejde našetřit do 10 let. Není to nabídka banky.",
    `Kč/m² (${origin}): ${CITIES.map((city) => `${city.name} ${kc(prices.perM2[city.id])}`).join(", ")}.`,
    ...CITIES.map((city) => dormLine(city, tune.cities.includes(city.id))),
    `Nájem bez energií: ${CITIES.map((city) => `${city.name} spolubydlení ${kc(city.shared.monthly)}, 1+kk ${kc(city.solo.monthly)}`).join("; ")}.`,
    ...CITIES.map((city) => {
      const detailed = tune.cities.includes(city.id);
      const model = calculate(
        {
          cityId: city.id,
          budget: tune.budget,
          savings: tune.savings,
          viaAgency: tune.viaAgency,
          horizonYears: tune.horizonYears,
          downPaymentRate: tune.downPaymentRate,
        },
        prices.perM2,
      );
      if (!detailed) {
        return `${model.verdict} ${model.paths.map((path) => `${path.title} ${kc(path.monthly)} ${path.statusLabel}`).join(", ")}.`;
      }
      const paths = model.paths
        .map((path) => {
          const own = path.ownership
            ? `, cena ${kc(path.ownership.price)}, akontace ${kc(path.ownership.downPayment)}, na akontaci ${formatYears(path.ownership.years)}`
            : "";
          return `${path.title} ${kc(path.monthly)} měsíčně, ${path.statusLabel}, první den ${kc(path.entry.total)}, chybí ${kc(path.entry.shortfall)}${own}`;
        })
        .join("; ");
      return `${model.verdict} ${paths}.`;
    }),
  ];
  return lines.join("\n");
}
