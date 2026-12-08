import {
  BUDGET_DEFAULT,
  BUDGET_MAX,
  BUDGET_MIN,
  CITIES,
  SAVINGS_DEFAULT,
  SAVINGS_MAX,
  type CityId,
} from "../data/housingData";

export interface AskTune {
  budget: number;
  savings: number;
  viaAgency: boolean;
  horizonYears: 1 | 3 | 5;
  downPaymentRate: 0.1 | 0.2;
  /** Města jmenovaná v dotazu. Prázdné znamená, že se ptá obecně. */
  cities: CityId[];
}

const CITY_PATTERNS: { id: CityId; re: RegExp }[] = [
  { id: "brno", re: /brn[ěeo]/iu },
  { id: "praha", re: /pra(?:ha|hy|hu|ze|zě)/iu },
  { id: "ostrava", re: /ostrav/iu },
  { id: "olomouc", re: /olomouc/iu },
  { id: "plzen", re: /plz(?:e[nň]|ni|ně)/iu },
];

function citiesIn(text: string): CityId[] {
  return CITIES.map((city) => city.id).filter((id) => CITY_PATTERNS.find((item) => item.id === id)?.re.test(text));
}

function amountsIn(text: string): number[] {
  const stripped = text
    .replace(/\d{1,2}\s*%/g, " ")
    .replace(/\d+(?:[.,]\d+)?\s*m\s*(?:²|2)/gi, " ")
    .replace(/\b20(?:2[0-9]|3[0-5])\b/g, " ");
  const found = new Set<number>();
  for (const match of stripped.matchAll(/(\d{1,3})\s*tis[íi]c/giu)) {
    found.add(Number(match[1]) * 1000);
  }
  for (const match of stripped.matchAll(/\d{1,3}(?:[ .\u00a0]\d{3})+|\d{4,6}/g)) {
    found.add(Number(match[0].replace(/[ .\u00a0]/g, "")));
  }
  return [...found].filter((value) => Number.isFinite(value));
}

function pickMoney(text: string, amounts: number[], budget: number): { budget: number; savings: number } {
  const noSavings = /bez úspor|žádn[ée] úspory|nemám úspory|úspory\s*0|uspory\s*0/iu.test(text);
  if (noSavings) return { budget, savings: 0 };

  const inBudget = amounts.filter((value) => value >= BUDGET_MIN && value <= BUDGET_MAX);
  const inSavings = amounts.filter((value) => value >= 0 && value <= SAVINGS_MAX && value !== budget);
  const savingsWord = /úspor|uspor|naspořen|našetřen|hotovost/iu.test(text);
  let savings = SAVINGS_DEFAULT;
  let nextBudget = budget;

  if (inBudget.length > 0) nextBudget = inBudget[inBudget.length - 1];
  if (savingsWord) {
    const explicit = inSavings.find((value) => value > BUDGET_MAX) ?? inSavings[inSavings.length - 1];
    if (explicit !== undefined && explicit !== nextBudget) savings = explicit;
  } else {
    const large = amounts.find((value) => value > BUDGET_MAX && value <= SAVINGS_MAX);
    if (large !== undefined) savings = large;
  }
  return { budget: nextBudget, savings };
}

function tuneFrom(text: string): AskTune {
  const amounts = amountsIn(text);
  const money = pickMoney(text, amounts, BUDGET_DEFAULT);
  let viaAgency = true;
  if (/napřímo|naprimo|bez realitky|bez provize/iu.test(text)) viaAgency = false;
  else if (/přes realitku|realitkou|s realitkou/iu.test(text)) viaAgency = true;

  let horizonYears: 1 | 3 | 5 = 1;
  if (!/sazb|fixac|hypoindex/iu.test(text)) {
    if (/\b5\s*let\b/iu.test(text)) horizonYears = 5;
    else if (/\b3\s*roky\b/iu.test(text)) horizonYears = 3;
    else if (/\b1\s*rok\b/iu.test(text)) horizonYears = 1;
  }

  let downPaymentRate: 0.1 | 0.2 = 0.2;
  if (/10\s*%|deset procent|do 36/iu.test(text)) downPaymentRate = 0.1;
  if (/20\s*%|dvacet procent/iu.test(text) && !/10\s*%|do 36/iu.test(text)) downPaymentRate = 0.2;

  return {
    ...money,
    viaAgency,
    horizonYears,
    downPaymentRate,
    cities: citiesIn(text),
  };
}

/** Poslední zpráva má přednost. Starší zprávy doplní město a částku, když v poslední nejsou. */
export function parseAsk(latest: string, earlier = ""): AskTune {
  const fresh = tuneFrom(latest);
  const prior = tuneFrom(earlier);
  const freshAmounts = amountsIn(latest);
  const namedBudget = freshAmounts.some((value) => value >= BUDGET_MIN && value <= BUDGET_MAX);
  const namedSavings =
    /bez úspor|žádn[ée] úspory|nemám úspory|úspor|uspor/iu.test(latest) ||
    freshAmounts.some((value) => value > BUDGET_MAX && value <= SAVINGS_MAX);
  return {
    budget: namedBudget ? fresh.budget : earlier ? prior.budget : fresh.budget,
    savings: namedSavings ? fresh.savings : earlier ? prior.savings : fresh.savings,
    viaAgency: /napřímo|naprimo|bez realitky|bez provize|realitk/iu.test(latest) ? fresh.viaAgency : earlier ? prior.viaAgency : fresh.viaAgency,
    horizonYears: /\b(?:1\s*rok|3\s*roky|5\s*let)\b/iu.test(latest) && !/sazb|fixac|hypoindex/iu.test(latest)
      ? fresh.horizonYears
      : earlier
        ? prior.horizonYears
        : fresh.horizonYears,
    downPaymentRate: /10\s*%|20\s*%|do 36|procent/iu.test(latest) ? fresh.downPaymentRate : earlier ? prior.downPaymentRate : fresh.downPaymentRate,
    cities: fresh.cities.length > 0 ? fresh.cities : prior.cities,
  };
}
