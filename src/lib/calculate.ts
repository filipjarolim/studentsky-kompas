import {
  CITY_BY_ID,
  FLAT_M2,
  LOAN_YEARS,
  OWN_YEAR_LIMIT,
  PATH_META,
  PATH_ORDER,
  PRICE_CITED,
  PRICE_DISTRICT,
  RATE_LTV80,
  RATE_LTV90,
  RATIO_OK,
  RATIO_TIGHT,
  SHARED_CITED,
  SHARED_DEPOSIT_MONTHS,
  SOLO_CITED,
  SOLO_DEPOSIT_MONTHS,
  VAT,
  type CityId,
  type CityMarket,
  type PathId,
} from "../data/housingData";
import { formatCzk, formatPct, formatRate, formatYears, horizonLabel } from "./format";

export type Status = "ok" | "tight" | "blocked";

export interface Inputs {
  cityId: CityId;
  budget: number;
  savings: number;
  viaAgency: boolean;
  horizonYears: 1 | 3 | 5;
  downPaymentRate: 0.1 | 0.2;
}

export interface MoneyLine {
  label: string;
  amount: number | null;
  hint: string;
}

export interface PathResult {
  id: PathId;
  title: string;
  subtitle: string;
  listed: number;
  monthly: number;
  ratio: number;
  status: Status;
  statusLabel: string;
  reason: string;
  source: string;
  entry: {
    total: number;
    lines: MoneyLine[];
    shortfall: number;
    leftover: number;
  };
  horizon: {
    label: string;
    nonRefundable: number;
    retained: number;
    retainedLabel: string;
    nonRefundableLabel: string;
    total: number;
  };
  notes: readonly string[];
  ownership: null | {
    price: number;
    perM2: number;
    downPayment: number;
    loan: number;
    installment: number;
    rate: number;
    interest: number;
    surplus: number;
    years: number | null;
    dormMonthly: number;
  };
}

export interface Model {
  inputs: Inputs;
  city: CityMarket;
  paths: PathResult[];
  verdict: string;
  shock: string;
}

const STATUS_LABEL: Record<Status, string> = {
  ok: "Zvládnutelné",
  tight: "Napjaté",
  blocked: "Nedostupné",
};

export function annuity(principal: number, annualRate: number, years: number): number {
  if (principal <= 0) return 0;
  const months = years * 12;
  const monthlyRate = annualRate / 12;
  if (monthlyRate === 0) return principal / months;
  const growth = (1 + monthlyRate) ** months;
  return (principal * monthlyRate * growth) / (growth - 1);
}

function amortizeInterest(principal: number, annualRate: number, payment: number, months: number): number {
  const monthlyRate = annualRate / 12;
  let balance = principal;
  let interest = 0;
  for (let month = 0; month < months; month += 1) {
    if (balance <= 0) break;
    const interestPart = balance * monthlyRate;
    const principalPart = Math.min(Math.max(payment - interestPart, 0), balance);
    interest += interestPart;
    balance -= principalPart;
  }
  return interest;
}

function yearsToSave(target: number, monthlySurplus: number): number | null {
  if (target <= 0) return 0;
  if (monthlySurplus <= 0) return null;
  return target / monthlySurplus / 12;
}

function classify(ratio: number, missingCash: boolean, unattainable = false): Status {
  if (ratio > RATIO_TIGHT || unattainable) return "blocked";
  if (ratio > RATIO_OK || missingCash) return "tight";
  return "ok";
}

function rentReason(status: Status, ratio: number, shortfall: number, leftover: number): string {
  const share = formatPct(ratio);
  if (status === "blocked" && shortfall > 0) {
    return `${share} rozpočtu a na vstup chybí ${formatCzk(shortfall)}.`;
  }
  if (status === "blocked") return `${share} rozpočtu. Nad 65 % už nejde o volbu.`;
  if (status === "tight" && shortfall > 0) return `${share} rozpočtu a na vstup chybí ${formatCzk(shortfall)}.`;
  if (status === "tight") return `${share} rozpočtu. Do úspor se vejdete, měsíc bude těsný.`;
  if (leftover === 0) return `${share} rozpočtu a úspory vyjdou přesně.`;
  return `${share} rozpočtu. Po vstupu zbývá ${formatCzk(leftover)}.`;
}

function entryFrom(savings: number, lines: MoneyLine[]) {
  const total = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  return {
    total,
    lines,
    shortfall: Math.max(0, total - savings),
    leftover: Math.max(0, savings - total),
  };
}

function rentalHorizon(monthly: number, deposit: number, agency: number, years: 1 | 3 | 5): PathResult["horizon"] {
  const months = years * 12;
  const nonRefundable = monthly * months + agency;
  return {
    label: horizonLabel(years),
    nonRefundable,
    retained: deposit,
    retainedLabel: "vratná jistina",
    nonRefundableLabel: "nájem a provize",
    total: nonRefundable + deposit,
  };
}

function buildDorm(city: CityMarket, inputs: Inputs): PathResult {
  const monthly = city.dorm.monthly;
  const ratio = monthly / inputs.budget;
  const entry = entryFrom(inputs.savings, [
    { label: "První měsíc", amount: monthly, hint: "kolejné podle ceníku, bez vymyšlených energií navíc" },
    {
      label: "Kauce",
      amount: city.dorm.deposit,
      hint: "kauce se mezi školami nesčítá ani neprůměruje",
    },
  ]);
  const status = classify(ratio, entry.shortfall > 0);
  const span =
    city.dorm.min === city.dorm.max
      ? formatCzk(monthly)
      : `${formatCzk(city.dorm.min)}–${formatCzk(city.dorm.max)}`;
  return {
    id: "dorm",
    title: PATH_META.dorm.title,
    subtitle: PATH_META.dorm.short,
    listed: monthly,
    monthly,
    ratio,
    status,
    statusLabel: STATUS_LABEL[status],
    reason: rentReason(status, ratio, entry.shortfall, entry.leftover),
    source: city.dorm.schools.map((item) => item.name).join(", "),
    entry,
    horizon: rentalHorizon(monthly, city.dorm.deposit ?? 0, 0, inputs.horizonYears),
    notes: [
      `${city.dorm.method}: ${formatCzk(monthly)}. Rozsah ${span}.`,
      city.dorm.line,
      ...city.dorm.schools.map((item) => item.note),
    ],
    ownership: null,
  };
}

function buildShared(city: CityMarket, inputs: Inputs): PathResult {
  const monthly = city.shared.monthly;
  const deposit = monthly * SHARED_DEPOSIT_MONTHS;
  const ratio = monthly / inputs.budget;
  const entry = entryFrom(inputs.savings, [
    { label: "První měsíc", amount: monthly, hint: "medián bez energií a služeb" },
    { label: "Kauce", amount: deposit, hint: "předpoklad 1× podíl. Zákonný strop jistiny je 3× nájem" },
  ]);
  const status = classify(ratio, entry.shortfall > 0);
  return {
    id: "shared",
    title: PATH_META.shared.title,
    subtitle: PATH_META.shared.short,
    listed: monthly,
    monthly,
    ratio,
    status,
    statusLabel: STATUS_LABEL[status],
    reason: rentReason(status, ratio, entry.shortfall, entry.leftover),
    source: `${SHARED_CITED.publisher}, ${SHARED_CITED.published}`,
    entry,
    horizon: rentalHorizon(monthly, deposit, 0, inputs.horizonYears),
    notes: [
      "Sreality přepočetly cenu velkého bytu na jeden pokoj. Není to ceník samostatně visícího inzerátu pokoje.",
      "Energie v téhle řadě nejsou. Kauce 1× podíl je předpoklad nástroje, ne výsledek měření.",
    ],
    ownership: null,
  };
}

function buildSolo(city: CityMarket, inputs: Inputs): PathResult {
  const monthly = city.solo.monthly;
  const deposit = monthly * SOLO_DEPOSIT_MONTHS;
  const agency = inputs.viaAgency ? Math.round(monthly * (1 + VAT)) : 0;
  const ratio = monthly / inputs.budget;
  const entry = entryFrom(inputs.savings, [
    { label: "První nájem", amount: monthly, hint: "nabídka 1+kk 30 m², bez energií" },
    { label: "Kauce", amount: deposit, hint: "předpoklad 2× nájem. Zákon dovoluje až 3×" },
    {
      label: "Provize",
      amount: agency,
      hint: inputs.viaAgency ? "předpoklad: jeden nájem + DPH 21 %, ne statistika provizí" : "hledáš napřímo, provize je vypnutá",
    },
  ]);
  const status = classify(ratio, entry.shortfall > 0);
  return {
    id: "solo",
    title: PATH_META.solo.title,
    subtitle: PATH_META.solo.short,
    listed: monthly,
    monthly,
    ratio,
    status,
    statusLabel: STATUS_LABEL[status],
    reason: rentReason(status, ratio, entry.shortfall, entry.leftover),
    source: `${SOLO_CITED.publisher}, ${SOLO_CITED.published}`,
    entry,
    horizon: rentalHorizon(monthly, deposit, agency, inputs.horizonYears),
    notes: [
      "UlovDomov udává nabídkové nájemné modelového bytu. Energie a služby v tabulce nejsou, proto je nepřičítáme.",
      "Provize se zapíná přepínačem. Není to průměr z realitních smluv.",
    ],
    ownership: null,
  };
}

function buildOwn(city: CityMarket, inputs: Inputs, dormMonthly: number): PathResult {
  const price = Math.round(city.perM2 * FLAT_M2);
  const rate = inputs.downPaymentRate === 0.1 ? RATE_LTV90 : RATE_LTV80;
  const downPayment = Math.round(price * inputs.downPaymentRate);
  const loan = price - downPayment;
  const installment = Math.round(annuity(loan, rate, LOAN_YEARS));
  const ratio = installment / inputs.budget;
  const surplus = Math.max(0, inputs.budget - dormMonthly);
  const years = yearsToSave(downPayment, surplus);
  const unattainable = years === null || years > OWN_YEAR_LIMIT;
  const entry = entryFrom(inputs.savings, [
    {
      label: `Akontace ${Math.round(inputs.downPaymentRate * 100)} %`,
      amount: downPayment,
      hint: "podíl z ceny dopočtené z ČSÚ, není to vratná kauce",
    },
  ]);
  const status = classify(ratio, entry.shortfall > 0, unattainable);
  const months = inputs.horizonYears * 12;
  const interest = Math.round(amortizeInterest(loan, rate, installment, months));
  const total = downPayment + installment * months;
  const share = formatPct(ratio);
  const yearText = years === null ? "z rozpočtu po kolejí nic nezbývá" : `šetření by trvalo ${formatYears(years)}`;
  let reason = `${share} rozpočtu je jen anuita.`;
  if (status === "blocked" && ratio > RATIO_TIGHT) reason = `Anuita bere ${share} rozpočtu a ${yearText}.`;
  else if (status === "blocked") reason = `Anuita by byla ${share} rozpočtu, ale ${yearText}.`;
  else if (entry.shortfall > 0) reason = `Anuita je ${share} rozpočtu, na akontaci chybí ${formatCzk(entry.shortfall)}.`;

  return {
    id: "own",
    title: PATH_META.own.title,
    subtitle: PATH_META.own.short,
    listed: installment,
    monthly: installment,
    ratio,
    status,
    statusLabel: STATUS_LABEL[status],
    reason,
    source: `${PRICE_CITED.publisher}, ${PRICE_CITED.published}`,
    entry,
    horizon: {
      label: horizonLabel(inputs.horizonYears),
      nonRefundable: interest,
      retained: total - interest,
      retainedLabel: "akontace a úmor",
      nonRefundableLabel: "úrok",
      total,
    },
    notes: [
      `${PRICE_DISTRICT[city.id]}: ${formatCzk(city.perM2)} za m² × ${FLAT_M2} m². Průměr všech bytů, ne ceník garsonky.`,
      `Sazba ${formatRate(rate)} je řádek pětileté fixace v Hypoindexu z listopadu 2026. Splatnost ${LOAN_YEARS} let je délka úvěru ve vzorci, ne délka fixace. Fond oprav v datech není.`,
    ],
    ownership: {
      price,
      perM2: city.perM2,
      downPayment,
      loan,
      installment,
      rate,
      interest,
      surplus,
      years,
      dormMonthly,
    },
  };
}

function verdictFor(city: CityMarket, budget: number, paths: PathResult[]): string {
  const rentals = paths.filter((path) => path.id !== "own");
  const ok = rentals.filter((path) => path.status === "ok");
  const place = `Při ${formatCzk(budget)} v ${city.locative}`;
  if (ok.length === 1) return `${place} je v zeleném jen ${ok[0].title.toLowerCase()} (${formatPct(ok[0].ratio)}).`;
  if (ok.length > 1) {
    const names = ok.map((path) => path.title.toLowerCase());
    const list = names.length === 2 ? `${names[0]} a ${names[1]}` : names.join(", ");
    return `${place} jsou v zeleném ${list}.`;
  }
  if (rentals.every((path) => path.status === "blocked")) {
    return `${place} je každá nájemní cesta nad 65 % rozpočtu.`;
  }
  const least = [...rentals].sort((a, b) => a.ratio - b.ratio)[0];
  return `${place} není nic v zeleném. Nejmíň bere ${least.title.toLowerCase()} (${formatPct(least.ratio)}).`;
}

function shockFor(city: CityMarket, solo: PathResult, inputs: Inputs): string {
  const listed = formatCzk(solo.listed);
  const day = formatCzk(solo.entry.total);
  const gap = formatCzk(solo.entry.total - solo.listed);
  const cash =
    solo.entry.shortfall > 0
      ? `chybí ${formatCzk(solo.entry.shortfall)} proti úsporám ${formatCzk(inputs.savings)}`
      : `úspory ${formatCzk(inputs.savings)} stačí, zbývá ${formatCzk(solo.entry.leftover)}`;
  const fee = inputs.viaAgency ? "Kauci a provizi počítá model jako předpoklad." : "Provize je vypnutá, kauce je předpoklad dvou nájmů.";
  return `V ${city.locative} stojí nabídka 1+kk o 30 m² ${listed} bez energií. Den podpisu v modelu vyjde na ${day}, tedy o ${gap} víc než inzerát — ${cash}. ${fee}`;
}

export function calculate(inputs: Inputs, perM2?: Partial<Record<CityId, number>>): Model {
  const base = CITY_BY_ID[inputs.cityId];
  const override = perM2?.[inputs.cityId];
  const city = override === undefined ? base : { ...base, perM2: override };
  const budget = Math.max(1, inputs.budget);
  const safe = { ...inputs, budget };
  const dorm = buildDorm(city, safe);
  const paths = PATH_ORDER.map((id) => {
    if (id === "dorm") return dorm;
    if (id === "shared") return buildShared(city, safe);
    if (id === "solo") return buildSolo(city, safe);
    return buildOwn(city, safe, dorm.monthly);
  });
  const solo = paths.find((path) => path.id === "solo");
  if (!solo) throw new Error("Chybí samostatný nájem.");
  return {
    inputs: safe,
    city,
    paths,
    verdict: verdictFor(city, budget, paths),
    shock: shockFor(city, solo, safe),
  };
}
