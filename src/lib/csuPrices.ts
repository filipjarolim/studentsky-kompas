import { CITIES, type CityId } from "../data/housingData";

const QUERY = "https://data.csu.gov.cz/api/dotaz/v1/data/sady/CEN0402/vlastni?verzeSady=1&format=CSV&kodZvlast=true";

const BODY = {
  sloupce: [
    { kodDimenze: "IndicatorType", filtr: [{ zobrazitPolozky: ["7432"] }] },
    { kodDimenze: "CasR", filtr: [{ zobrazitPolozky: ["2025"] }] },
    { kodDimenze: "REPRCENNEM", filtr: [{ zobrazitPolozky: ["10602"] }] },
    { kodDimenze: "Uz023h22", filtr: [] },
    { kodDimenze: "VELSKUPOBC", filtr: [{ zobrazitPolozky: ["0"] }] },
  ],
  radky: [],
  filtryTabulky: [],
};

const DISTRICT: Record<string, CityId> = {
  "Brno-město": "brno",
  "Hlavní město Praha": "praha",
  "Ostrava-město": "ostrava",
  Olomouc: "olomouc",
  "Plzeň-město": "plzen",
};

export interface PriceLoad {
  perM2: Record<CityId, number>;
  origin: "datastat" | "snapshot";
}

export async function loadFlatPrices(): Promise<PriceLoad> {
  "use cache";
  const snapshot = Object.fromEntries(CITIES.map((city) => [city.id, city.perM2])) as Record<CityId, number>;
  try {
    const response = await fetch(QUERY, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "text/csv" },
      body: JSON.stringify(BODY),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { perM2: snapshot, origin: "snapshot" };
    const parsed = parseFlats(await response.text());
    if (!parsed) return { perM2: snapshot, origin: "snapshot" };
    return { perM2: parsed, origin: "datastat" };
  } catch {
    return { perM2: snapshot, origin: "snapshot" };
  }
}

export function parseFlats(csv: string): Record<CityId, number> | null {
  const rows = parseCsv(csv);
  const header = rows[0];
  if (!header) return null;
  const col = (name: string) => header.indexOf(name);
  const kind = col("REPRCENNEM");
  const year = col("CasR");
  const size = col("VELSKUPOBC");
  const district = col("Území-Okres");
  const region = col("Území-Kraj");
  const value = col("Hodnota");
  if ([kind, year, size, district, region, value].some((index) => index < 0)) return null;

  const found = {} as Partial<Record<CityId, number>>;
  for (const row of rows.slice(1)) {
    if (row[kind] !== "10602" || row[year] !== "2025" || row[size] !== "0") continue;
    const place = row[district] || row[region];
    const city = DISTRICT[place];
    if (!city || (city === "praha" && row[district])) continue;
    const price = Number(row[value]);
    if (!Number.isFinite(price) || price <= 0) continue;
    found[city] = price;
  }

  if (CITIES.some((city) => found[city.id] === undefined)) return null;
  return found as Record<CityId, number>;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((line) => line.some((item) => item.length > 0));
}
