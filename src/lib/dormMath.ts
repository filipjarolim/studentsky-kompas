/** Jedna srovnatelná nabídka: dvoulůžkový pokoj při plném obsazení. */
export interface DormOffer {
  label: string;
  /** Kč za lůžko a noc. Měsíc je nights × tahle sazba. */
  nightly?: number;
  /** Kč za lůžko a měsíc, jak ji ceník stanoví. Násobit nocí se nesmí. */
  monthly?: number;
  /** Počet lůžek. Když ceník kapacitu nemá, váha chybí a do mediánu lůžek řádek nevstupuje. */
  beds?: number;
}

export type DormKind = "beds" | "rows" | "month" | "nights";

export const DORM_METHOD: Record<DormKind, string> = {
  beds: "medián lůžek",
  rows: "medián řádků",
  month: "zveřejněný měsíc",
  nights: "30 nocí",
};

export const MODEL_NIGHTS = 30;

export function monthOf(offer: DormOffer, nights = MODEL_NIGHTS): number {
  if (offer.monthly !== undefined) return offer.monthly;
  if (offer.nightly === undefined) throw new Error(`Nabídka ${offer.label} nemá cenu`);
  return offer.nightly * nights;
}

/** Lichý počet: prostřední hodnota. Sudý: průměr dvou prostředních. */
export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error("Prázdná řada nemá medián");
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Medián podle počtu lůžek. Sudý počet lůžek bere hodnoty na pozicích n/2 a n/2+1
 * a zprůměruje je, i když leží v jiné ceně.
 */
export function weightedMedian(items: readonly { value: number; weight: number }[]): number {
  const sorted = items.filter((item) => item.weight > 0).sort((a, b) => a.value - b.value);
  const total = sorted.reduce((sum, item) => sum + item.weight, 0);
  if (total <= 0) throw new Error("Vážený medián nemá žádná lůžka");
  const positions = total % 2 === 1 ? [(total + 1) / 2] : [total / 2, total / 2 + 1];
  const picked = positions.map((position) => valueAt(sorted, position));
  return picked.reduce((sum, value) => sum + value, 0) / picked.length;
}

function valueAt(sorted: readonly { value: number; weight: number }[], position: number): number {
  let covered = 0;
  for (const item of sorted) {
    covered += item.weight;
    if (covered >= position) return item.value;
  }
  return sorted[sorted.length - 1].value;
}

export interface OfferSummary {
  monthly: number;
  min: number;
  max: number;
  kind: DormKind;
}

export function summarizeOffers(offers: readonly DormOffer[], nights = MODEL_NIGHTS): OfferSummary {
  if (offers.length === 0) throw new Error("Škola nemá žádnou srovnatelnou nabídku");
  const months = offers.map((offer) => monthOf(offer, nights));
  const min = Math.min(...months);
  const max = Math.max(...months);
  const weighted = offers.filter((offer) => (offer.beds ?? 0) > 0);
  if (weighted.length > 0) {
    return {
      monthly: weightedMedian(weighted.map((offer) => ({ value: monthOf(offer, nights), weight: offer.beds ?? 0 }))),
      min,
      max,
      kind: "beds",
    };
  }
  if (offers.length === 1 && offers[0].monthly !== undefined) {
    return { monthly: offers[0].monthly, min, max, kind: "month" };
  }
  if (offers.length === 1 && offers[0].nightly !== undefined) {
    return { monthly: months[0], min, max, kind: "nights" };
  }
  return { monthly: median(months), min, max, kind: "rows" };
}

export function summarizeSchools(schools: readonly { monthly: number; min: number; max: number }[]): {
  monthly: number;
  min: number;
  max: number;
} {
  if (schools.length === 0) throw new Error("Město nemá školu");
  return {
    monthly: median(schools.map((school) => school.monthly)),
    min: Math.min(...schools.map((school) => school.min)),
    max: Math.max(...schools.map((school) => school.max)),
  };
}
