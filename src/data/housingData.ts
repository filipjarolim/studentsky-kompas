/**
 * Čísla stažená 8. 12. 2026 z veřejných ceníků a statistik.
 * Kde řada něco neměří (energie, fond oprav, kauce), model to nevymýšlí.
 */

import { DORM_BY_CITY, type DormCity } from "./dorms";
export { MODEL_NIGHTS } from "../lib/dormMath";

export type CityId = "brno" | "praha" | "ostrava" | "olomouc" | "plzen";
export type PathId = "dorm" | "shared" | "solo" | "own";

export const BUDGET_MIN = 8_000;
export const BUDGET_MAX = 35_000;
export const BUDGET_STEP = 500;
export const BUDGET_DEFAULT = 16_000;

export const SAVINGS_MIN = 0;
export const SAVINGS_MAX = 100_000;
export const SAVINGS_STEP = 1_000;
export const SAVINGS_DEFAULT = 25_000;

/** Střed pásma 35–40 m². Násobí se jím cena ČSÚ za metr, není to prodej konkrétního bytu. */
export const FLAT_M2 = 38;
export const LOAN_YEARS = 30;
/** Swiss Life Hypoindex, listopad 2026. Průměr všech fixací při LTV do 80 %. Do anuity nevstupuje. */
export const RATE_INDEX = 0.0596;
/** Stejná zpráva, řádek fixace 5 let, LTV do 80 %. Tahle sazba jde do anuity při akontaci 20 %. */
export const RATE_LTV80 = 0.0603;
/** Stejná zpráva, řádek fixace 5 let, LTV nad 80 %. Tahle sazba jde do anuity při akontaci 10 %. */
export const RATE_LTV90 = 0.0634;
export const VAT = 0.21;
export const RATIO_OK = 0.45;
export const RATIO_TIGHT = 0.65;
export const OWN_YEAR_LIMIT = 10;
/** Předpoklad nástroje, ne statistika. Zákonný strop jistiny je 3× nájem. */
export const SOLO_DEPOSIT_MONTHS = 2;
export const SHARED_DEPOSIT_MONTHS = 1;

export const PATH_ORDER: readonly PathId[] = ["dorm", "shared", "solo", "own"];

export const PATH_META: Record<PathId, { title: string; short: string }> = {
  dorm: { title: "Kolej", short: "Lůžko ve dvoulůžkovém pokoji" },
  shared: { title: "Spolubydlení", short: "Podíl na velkém bytě" },
  solo: { title: "1+kk", short: "Nabídka bytu 30 m²" },
  own: { title: "Vlastní byt", short: "Realizovaná cena × 38 m²" },
};

export interface Cited {
  publisher: string;
  title: string;
  url: string;
  published: string;
}

export interface CityMarket {
  id: CityId;
  name: string;
  locative: string;
  dorm: DormCity;
  shared: { monthly: number };
  solo: { monthly: number };
  perM2: number;
}

const sharedCited: Cited = {
  publisher: "Sreality.cz",
  title: "Medián nabídky pokoje ve velkém sdíleném bytě, 2. čtvrtletí 2026, bez energií",
  url: "https://blog.seznam.cz/2026/08/studenti-letos-za-najemni-bydleni-zaplati-vice-nez-pred-rokem-draz-vyjdou-male-byty-i-pokoje-ve-sdilenych-bytech/",
  published: "6. 8. 2026",
};

const soloCited: Cited = {
  publisher: "UlovDomov",
  title: "Nabídkové nájemné 1+kk o 30 m², 3. čtvrtletí 2026, bez energií",
  url: "https://www.bydlet.cz/879441-trh-s-najmy-se-ve-tretim-ctvrtleti-uklidnil-plosny-rust-vystridal-rozdilny-vyvoj-podle-mest-a/",
  published: "26. 10. 2026",
};

const priceCited: Cited = {
  publisher: "ČSÚ",
  title: "Ceny nemovitostí 2023–2025, realizované kupní ceny bytů za rok 2025",
  url: "https://csu.gov.cz/produkty/ceny-nemovitosti",
  published: "15. 7. 2026",
};

export const SHARED_CITED = sharedCited;
export const SOLO_CITED = soloCited;
export const PRICE_CITED = priceCited;

export const RATE_CITED: Cited = {
  publisher: "Swiss Life Hypoindex",
  title: "Průměrné nabídkové sazby, listopad 2026",
  url: "https://www.swisslifeselect.cz/content/dam/sls-cz/pro-media/hypoindex/hypoindex-112026/TZ_Swiss%20Life_Hypoindex_LISTOPAD_2026.pdf",
  published: "10. 11. 2026",
};

export const LTV_CITED: Cited = {
  publisher: "ČNB",
  title: "Limit LTV 80 %, pro žadatele do 36 let 90 %. Pravidla ponechána",
  url: "https://www.hypoindex.cz/kratke-zpravy/cnb-nezmenila-pravidla-pro-hypoteky-ani-rezervu-na-ochranu-uveroveho-trhu/",
  published: "26. 11. 2026",
};

export const CITIES: readonly CityMarket[] = [
  {
    id: "brno",
    name: "Brno",
    locative: "Brně",
    dorm: DORM_BY_CITY.brno,
    shared: { monthly: 9_450 },
    solo: { monthly: 14_880 },
    perM2: 99_713,
  },
  {
    id: "praha",
    name: "Praha",
    locative: "Praze",
    dorm: DORM_BY_CITY.praha,
    shared: { monthly: 11_950 },
    solo: { monthly: 16_440 },
    perM2: 131_520,
  },
  {
    id: "ostrava",
    name: "Ostrava",
    locative: "Ostravě",
    dorm: DORM_BY_CITY.ostrava,
    shared: { monthly: 6_225 },
    solo: { monthly: 9_480 },
    perM2: 60_498,
  },
  {
    id: "olomouc",
    name: "Olomouc",
    locative: "Olomouci",
    dorm: DORM_BY_CITY.olomouc,
    shared: { monthly: 7_000 },
    solo: { monthly: 10_710 },
    perM2: 67_418,
  },
  {
    id: "plzen",
    name: "Plzeň",
    locative: "Plzni",
    dorm: DORM_BY_CITY.plzen,
    shared: { monthly: 7_250 },
    solo: { monthly: 11_100 },
    perM2: 73_399,
  },
];

export const CITY_BY_ID: Record<CityId, CityMarket> = Object.fromEntries(
  CITIES.map((city) => [city.id, city]),
) as Record<CityId, CityMarket>;

export const PRICE_DISTRICT: Record<CityId, string> = {
  brno: "okres Brno-město",
  praha: "Hlavní město Praha",
  ostrava: "okres Ostrava-město",
  olomouc: "okres Olomouc",
  plzen: "okres Plzeň-město",
};
