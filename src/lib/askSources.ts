import {
  CITIES,
  CITY_BY_ID,
  LTV_CITED,
  PRICE_CITED,
  RATE_CITED,
  SHARED_CITED,
  SOLO_CITED,
  type CityMarket,
} from "../data/housingData";
import { parseAsk } from "./askParse";

export interface AskSource {
  publisher: string;
  title: string;
  url: string;
}

function push(out: AskSource[], item: AskSource) {
  if (!out.some((source) => source.url === item.url)) out.push(item);
}

function dormsOf(out: AskSource[], cities: readonly CityMarket[]) {
  for (const city of cities) {
    for (const school of city.dorm.schools) push(out, school.cited);
  }
}

export function sourcesFor(latest: string, earlier = ""): AskSource[] {
  const text = `${earlier}\n${latest}`;
  const named = parseAsk(latest, earlier).cities.map((id) => CITY_BY_ID[id]);
  const kolej = /kolej|ubytov|lůž|lužk/iu.test(text);
  const shared = /spolubyd|sdílen|sdilen/iu.test(text);
  const rent = /1\s*\+\s*kk|garson|nájem|najem/iu.test(text);
  const own = /koup|splát|splat|hypot|vlastn|akontac/iu.test(text);
  const rate = /sazb|fixac|hypoindex/iu.test(text);
  const ltv = /\bltv\b|do 36|čnb|cnb/iu.test(text);
  const topical = kolej || shared || rent || own || rate || ltv;
  const out: AskSource[] = [];

  if (kolej) dormsOf(out, named.length ? named : CITIES);
  if (shared || (rent && !/1\s*\+\s*kk|garson/iu.test(text))) push(out, SHARED_CITED);
  if (rent) push(out, SOLO_CITED);
  if (own) push(out, PRICE_CITED);
  if (rate || own) push(out, RATE_CITED);
  if (ltv || (own && /10\s*%|do 36/iu.test(text))) push(out, LTV_CITED);

  if (!topical) {
    dormsOf(out, named);
    push(out, SHARED_CITED);
    push(out, SOLO_CITED);
    if (named.length) push(out, PRICE_CITED);
  }

  return out;
}
