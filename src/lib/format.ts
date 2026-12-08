const NBSP = "\u00a0";

/** Ruční formát kvůli shodě serveru a prohlížeče. Intl umí mezi běhy měnit mezeru. */
export function formatCzk(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "−" : "";
  const digits = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return `${sign}${digits}${NBSP}Kč`;
}

export function formatPct(ratio: number): string {
  const percent = ratio * 100;
  const rounded = Math.round(percent);
  // 45,4 % by se zaokrouhlilo na 45, ale hranice stavu je ostře nad 45. Stejně u 65.
  const crossesCut = (rounded === 45 && percent > 45) || (rounded === 65 && percent > 65);
  const text = crossesCut ? percent.toFixed(1).replace(".", ",") : String(rounded);
  return `${text}${NBSP}%`;
}

export function formatRate(rate: number): string {
  return `${(rate * 100).toFixed(2).replace(".", ",")}${NBSP}%`;
}

function czechCount(value: number, one: string, few: string, many: string): string {
  if (value === 1) return `1${NBSP}${one}`;
  if (value >= 2 && value <= 4) return `${value}${NBSP}${few}`;
  return `${value}${NBSP}${many}`;
}

export function formatYears(years: number | null): string {
  if (years === null) return "nejde našetřit";
  if (years <= 0) return "hned";
  const totalMonths = Math.max(1, Math.round(years * 12));
  const wholeYears = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const yearText =
    wholeYears > 0 ? czechCount(wholeYears, "rok", "roky", "let") : "";
  const monthText =
    months > 0 ? czechCount(months, "měsíc", "měsíce", "měsíců") : "";
  if (yearText && monthText) return `${yearText} a ${monthText}`;
  return yearText || monthText;
}

export function horizonLabel(years: 1 | 3 | 5): string {
  if (years === 1) return "1 rok";
  if (years === 3) return "3 roky";
  return "5 let";
}
