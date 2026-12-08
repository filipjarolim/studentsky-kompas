import { formatCzk } from "../lib/format";
import {
  DORM_METHOD,
  MODEL_NIGHTS,
  monthOf,
  summarizeOffers,
  summarizeSchools,
  type DormOffer,
} from "../lib/dormMath";

export interface DormCited {
  publisher: string;
  title: string;
  url: string;
  published: string;
}

export interface DormRow {
  label: string;
  monthly: number;
  beds: number | null;
}

export interface DormSchool {
  name: string;
  monthly: number;
  min: number;
  max: number;
  method: string;
  cited: DormCited;
  note: string;
  rows: readonly DormRow[];
}

export interface DormCity {
  monthly: number;
  min: number;
  max: number;
  /** Kauce města. Vždy null: kauce jedné školy se do ostatních škol nepřenáší. */
  deposit: number | null;
  method: string;
  line: string;
  schools: readonly DormSchool[];
}

interface SchoolInput {
  name: string;
  offers: readonly DormOffer[];
  cited: DormCited;
  extra?: string;
}

function school(input: SchoolInput): DormSchool {
  const summary = summarizeOffers(input.offers);
  const range = summary.min === summary.max ? "" : `, nabídky ${formatCzk(summary.min)}–${formatCzk(summary.max)}`;
  const note = `${input.name}: ${DORM_METHOD[summary.kind]}${range}${input.extra ? `. ${input.extra}` : ""}`;
  return {
    name: input.name,
    monthly: summary.monthly,
    min: summary.min,
    max: summary.max,
    method: DORM_METHOD[summary.kind],
    cited: input.cited,
    note,
    rows: input.offers.map((offer) => ({
      label: offer.label,
      monthly: monthOf(offer),
      beds: offer.beds ?? null,
    })),
  };
}

function city(schools: readonly DormSchool[], line: string): DormCity {
  const summary = summarizeSchools(schools);
  return {
    monthly: summary.monthly,
    min: summary.min,
    max: summary.max,
    deposit: null,
    method: schools.length === 1 ? schools[0].method : "medián škol",
    line,
    schools,
  };
}

const nights = `Měsíc v modelu je ${MODEL_NIGHTS} nocí.`;

const brnoSchools = [
  school({
    name: "SKM MUNI",
    offers: [
      { label: "Vinařská", nightly: 255, beds: 1120 },
      { label: "Tvrdého", nightly: 170, beds: 126 },
      { label: "Kounicova", nightly: 255, beds: 594 },
      { label: "Mánesova", nightly: 181, beds: 322 },
      { label: "Klácelova", nightly: 181, beds: 10 },
      { label: "náměstí Míru", nightly: 174, beds: 8 },
      { label: "Veveří", nightly: 211, beds: 22 },
      { label: "Komárov, bří. Žůrků", nightly: 211, beds: 222 },
      { label: "Komárov, Sladkého", nightly: 193, beds: 306 },
    ],
    cited: {
      publisher: "SKM MUNI",
      title: "Ceník kolejného 2025/2026, dvoulůžkové pokoje, od 1. 2. 2026",
      url: "https://www.skm.muni.cz/media/4107209/cenik-kolejne-25-26cz.pdf",
      published: "13. 1. 2026",
    },
    extra: `${nights} Váha je počet dvoulůžkových lůžek, 2 730.`,
  }),
  school({
    name: "KaM VUT",
    offers: [
      { label: "Pod Palackého vrchem", nightly: 164 },
      { label: "Purkyňovy koleje", nightly: 139 },
      { label: "Listovy koleje", nightly: 137 },
      { label: "Mánesovy koleje", nightly: 145 },
      { label: "Starý pivovar, buňka", nightly: 190 },
      { label: "Starý pivovar, samostatný", nightly: 190 },
    ],
    cited: {
      publisher: "Koleje a menzy VUT",
      title: "Ceník za ubytování studentů od 1. 9. 2026",
      url: "https://www.kam.vutbr.cz/skripty/doc.aspx?id=1029",
      published: "19. 8. 2026",
    },
    extra: `${nights} Počty lůžek ceník neuvádí, proto medián řádků.`,
  }),
  school({
    name: "SKM MENDELU",
    offers: [
      { label: "J. A. Komenského, buňka A a B", nightly: 163 },
      { label: "J. A. Komenského, samostatný pokoj A a B", nightly: 189 },
      { label: "J. A. Komenského, budova C", nightly: 126 },
      { label: "J. A. Komenského, budova D", nightly: 179 },
      { label: "Akademie", nightly: 179 },
      { label: "J. Taufera", nightly: 142 },
    ],
    cited: {
      publisher: "SKM MENDELU",
      title: "Opatření kvestora 3/2026, tabulka 1, účinnost 1. 7. 2026",
      url: "https://is.mendelu.cz/dok_server/slozka.pl?id=12343;download=293647",
      published: "20. 3. 2026",
    },
    extra: `${nights} Lednice v řadě není, leží mimo Brno.`,
  }),
];

const ukCited: DormCited = {
  publisher: "Koleje a menzy UK",
  title: "Standardní ceny od 1. 5. 2026, pobyt 1–300 dnů, č. j. UKKaM/8784/2026",
  url: "https://kam.cuni.cz/KAM-798-version1-or___stanoveni_standard_cen_za_ubyt_2026_cistopis.pdf",
  published: "5. 1. 2026",
};

const prahaSchools = [
  school({
    name: "Koleje a menzy UK",
    offers: [
      { label: "Jednota", nightly: 193, beds: 70 },
      { label: "Budeč", nightly: 176, beds: 182 },
      { label: "Švehlova", nightly: 148, beds: 374 },
      { label: "Švehlova, buňka", nightly: 156, beds: 4 },
      { label: "Na Větrníku", nightly: 140, beds: 880 },
      { label: "Hvězda", nightly: 155, beds: 378 },
      { label: "Hvězda XL", nightly: 168, beds: 30 },
      { label: "Hvězda, buňka 2+2", nightly: 242, beds: 64 },
      { label: "Kajetánka", nightly: 190, beds: 240 },
      { label: "Kajetánka, druhá sazba", nightly: 183, beds: 804 },
      { label: "Komenského, NW", nightly: 226, beds: 52 },
      { label: "Komenského", nightly: 214 },
      { label: "17. listopadu", nightly: 174, beds: 1328 },
      { label: "Nová kolej", nightly: 139, beds: 146 },
      { label: "Otava a Vltava, NW", nightly: 176, beds: 1522 },
      { label: "Otava a Vltava", nightly: 153, beds: 1522 },
      { label: "Hostivař", nightly: 151, beds: 160 },
      { label: "Hostivař, buňka", nightly: 164, beds: 456 },
      { label: "Centrum Krystal", nightly: 310 },
    ],
    cited: ukCited,
    extra: `${nights} Hradec a Plzeň jsou v jiných městech. Řádky bez počtu lůžek jdou jen do rozsahu.`,
  }),
  school({
    name: "SÚZ ČVUT",
    offers: [
      { label: "Strahov, bloky 6, 9 a 11", nightly: 130 },
      { label: "Strahov, bloky 3 a 4", nightly: 170 },
      { label: "Strahov, blok 8", nightly: 189 },
      { label: "Strahov, blok 10", nightly: 118 },
      { label: "Podolí, bloky A a B", nightly: 163 },
      { label: "Podolí, samostatný pokoj", nightly: 176 },
      { label: "Podolí, bloky C a F", nightly: 144 },
      { label: "Podolí, bloky D a E", nightly: 137 },
      { label: "Masarykova, kategorie A", nightly: 222 },
      { label: "Masarykova, kategorie B", nightly: 209 },
      { label: "Bubeneč, kategorie A", nightly: 254 },
      { label: "Bubeneč, kategorie B", nightly: 235 },
      { label: "Sinkuleho", nightly: 156 },
      { label: "Hlávkova", nightly: 170 },
      { label: "Orlík", nightly: 222 },
      { label: "Dejvická", nightly: 189 },
    ],
    cited: {
      publisher: "SÚZ ČVUT",
      title: "Ceník kolejného od 1. 9. 2026, dvoulůžkové pokoje",
      url: "https://www.suz.cvut.cz/cz/media/file/cenik-kolejneho-platny-od-1-9-2026",
      published: "1. 9. 2026",
    },
    extra: `${nights} Příplatek 70 % za jednu osobu na dvoulůžku v řadě není.`,
  }),
  school({
    name: "SÚZ VŠE",
    offers: [
      { label: "Palach A", nightly: 245 },
      { label: "Palach B", nightly: 245 },
      { label: "Palach C, buňka pro 5", nightly: 191 },
      { label: "Palach C, buňka pro 6", nightly: 191 },
      { label: "Palach D, buňka pro 4", nightly: 207 },
      { label: "Palach D, buňka pro 5", nightly: 191 },
      { label: "Palach D, buňka pro 6", nightly: 191 },
      { label: "Palach D, buňka pro 6 A+", nightly: 227 },
      { label: "Palach D, buňka pro 7", nightly: 189 },
      { label: "Jarov II, buňka pro 5", nightly: 191 },
      { label: "Jarov II, buňka pro 8", nightly: 157 },
      { label: "Eislerova, premium pro 3", nightly: 279 },
      { label: "Eislerova, premium pro 4", nightly: 273 },
      { label: "Eislerova, standard pro 4", nightly: 216 },
      { label: "Thalerova", nightly: 216 },
      { label: "Thalerova, komfort", nightly: 273 },
      { label: "Blanice, buňka pro 3", nightly: 157 },
      { label: "Blanice, buňka pro 4", nightly: 153 },
      { label: "Blanice, komfort", nightly: 210 },
      { label: "Blanice, premium", nightly: 216 },
      { label: "Blanice, samostatný", nightly: 245 },
      { label: "Vltava, buňka pro 4", nightly: 153 },
      { label: "Vltava, samostatný", nightly: 245 },
      { label: "Rooseveltova, samostatný", nightly: 218 },
      { label: "Rooseveltova, buňka pro 3", nightly: 189 },
      { label: "Rooseveltova, buňka pro 4", nightly: 188 },
      { label: "Rooseveltova, buňka pro 5", nightly: 179 },
      { label: "Rooseveltova, sociální zařízení na patře", nightly: 163 },
    ],
    cited: {
      publisher: "SÚZ VŠE",
      title: "Ceník kolejného pro AR 2026/2027, běžná studentská cena od 1. 9. 2026",
      url: "https://suz.vse.cz/zajemci-o-ubytovani/dokumenty/cenik-kolejneho/",
      published: "8. 12. 2026",
    },
    extra: `${nights} Cena pro absolventa a příplatek za neobsazené lůžko v řadě nejsou.`,
  }),
  school({
    name: "Koleje a menzy ČZU",
    offers: [
      { label: "A a JIH, buňka 2+2", nightly: 221 },
      { label: "BCD, vlastní příslušenství", nightly: 230 },
      { label: "BCD, bez příslušenství", nightly: 166 },
      { label: "BCD, přízemí C", nightly: 225 },
      { label: "EFG, buňka 2+2", nightly: 219 },
      { label: "EFG, vlastní příslušenství", nightly: 257 },
      { label: "JIH nadstandard, plná obsazenost", nightly: 300 },
    ],
    cited: {
      publisher: "Koleje a menzy ČZU",
      title: "Ceník kolejného pro studenty, platný od 1. 10. 2026",
      url: "https://www.kam.czu.cz/dl/162694?lang=cs",
      published: "1. 10. 2026",
    },
    extra: `${nights} Rezervační kauce 10 000 Kč, u nadstandardu 20 000 Kč, se do města nepřičítá.`,
  }),
];

const ostravaSchools = [
  school({
    name: "VŠB-TUO",
    offers: [
      { label: "A, velký s kuchyňským koutem", nightly: 160 },
      { label: "A, malý s kuchyňským koutem", nightly: 155 },
      { label: "A, velký", nightly: 155 },
      { label: "A, malý", nightly: 150 },
      { label: "B", nightly: 150 },
      { label: "C, samostatné sociální zařízení", nightly: 175 },
      { label: "D a E", nightly: 130 },
      { label: "E, 2. patro", nightly: 150 },
    ],
    cited: {
      publisher: "VŠB-TUO",
      title: "Ceník ubytovacích služeb od 1. 7. 2026, základní sazba při plné obsazenosti",
      url: "https://www.vsb.cz/export/sites/vsb/ubytovani/.content/galerie-souboru/TUO_SDE_26_003_Cenik-ubytovacich-sluzeb_od-1.7.2026.pdf",
      published: "1. 7. 2026",
    },
    extra: `${nights} Bezobslužný pokoj, byty a dynamická sazba v řadě nejsou.`,
  }),
  school({
    name: "Koleje OU",
    offers: [{ label: "Jana Opletala, dvoulůžkový pokoj obsazený dvěma", monthly: 3_900 }],
    cited: {
      publisher: "Koleje OU",
      title: "Dlouhodobé ubytování studentů OU, opatření rektora 192/2023",
      url: "https://koleje.osu.cz/cenik-studenti-ou/",
      published: "21. 7. 2023",
    },
    extra: "Smlouva je 3 900 Kč za měsíc. 150 Kč za noc je jen nástup uprostřed měsíce, proto se 30krát nenásobí. Novější ceník stránka nemá.",
  }),
];

const olomoucSchools = [
  school({
    name: "SKM UP",
    offers: [
      { label: "Buňka obsazená dvěma", nightly: 131 },
      { label: "Buňka obsazená dvěma", nightly: 131 },
      { label: "Buňka obsazená dvěma", nightly: 131 },
      { label: "Buňka obsazená dvěma", nightly: 131 },
      { label: "Společné sociální zařízení, dvě osoby", nightly: 114 },
      { label: "Společné sociální zařízení, dvě osoby", nightly: 114 },
    ],
    cited: {
      publisher: "SKM UP",
      title: "Ceník dlouhodobého ubytování od 1. 9. 2026, č. j. 42/2026",
      url: "https://www.skm.upol.cz/files/cm/SKM/Cenik/Kolejne_2026.pdf",
      published: "31. 3. 2026",
    },
    extra: `${nights} Čtyři koleje mají buňku za 131 Kč, dvě mají společné sociální zařízení za 114 Kč. Jedna osoba na dvoulůžku v řadě není.`,
  }),
];

const plzenSchools = [
  school({
    name: "SKM ZČU",
    offers: [
      { label: "Borská, buňka Klasik", monthly: 4_030, beds: 30 },
      { label: "Borská, apartmán", monthly: 4_610, beds: 6 },
      { label: "Borská, buňka", monthly: 3_690, beds: 406 },
      { label: "Borská, průchozí buňka", monthly: 3_320, beds: 76 },
      { label: "Máchova 14–16, buňka Klasik", monthly: 4_030, beds: 8 },
      { label: "Máchova 14–16, menší chodbový", monthly: 3_270, beds: 368 },
      { label: "Máchova 14–16, větší chodbový", monthly: 3_450, beds: 4 },
      { label: "Máchova 20, menší buňka", monthly: 4_190, beds: 138 },
      { label: "Máchova 20, větší buňka", monthly: 4_390, beds: 138 },
      { label: "Máchova 20, bezbariérový", monthly: 4_390, beds: 2 },
      { label: "Baarova, menší buňka", monthly: 4_190, beds: 140 },
      { label: "Baarova, větší buňka", monthly: 4_390, beds: 140 },
      { label: "Klatovská, chodbový", monthly: 3_450, beds: 120 },
      { label: "Bolevecká, buňka", monthly: 3_690, beds: 630 },
    ],
    cited: {
      publisher: "SKM ZČU",
      title: "Studentské pokoje, kolejné v Kč s DPH za měsíc od 1. 6. 2026",
      url: "https://xdoc.zcu.cz/api/alfresco?id=f6c228b5-8cfd-4a53-b359-832e0ee3e764;7.0&download=0",
      published: "1. 6. 2026",
    },
    extra: "Váha je počet dvoulůžkových lůžek. Kauce 2 500 Kč je v pokynech pro nové žádosti a do města se nepřičítá, protože druhá škola ji neuvádí.",
  }),
  school({
    name: "Koleje UK v Plzni",
    offers: [
      { label: "Bolevecká", nightly: 138, beds: 288 },
      { label: "Heyrovského", nightly: 138, beds: 62 },
    ],
    cited: ukCited,
    extra: `${nights} Stejný ceník UK, jen plzeňské koleje.`,
  }),
];

export const DORM_BY_CITY = {
  brno: city(brnoSchools, "Tři školy. MUNI váží lůžka, VUT a MENDELU mají jen řádky ceníku."),
  praha: city(prahaSchools, "Čtyři školy. UK váží lůžka, ČVUT, VŠE a ČZU mají jen řádky ceníku."),
  ostrava: city(
    ostravaSchools,
    "VŠB má medián řádků za noc. OU zveřejňuje měsíční smlouvu, proto se 150 Kč za noc nenásobí.",
  ),
  olomouc: city(olomoucSchools, "Jedna škola. Medián šesti řádků dvoulůžkového pokoje obsazeného dvěma."),
  plzen: city(plzenSchools, "ZČU váží lůžka a účtuje měsíc. UK v Plzni účtuje noc. Kauce 2 500 Kč zůstává u ZČU."),
};
