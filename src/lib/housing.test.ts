import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CITIES } from "../data/housingData";
import { DORM_BY_CITY } from "../data/dorms";
import { calculate, annuity } from "./calculate";
import { parseFlats } from "./csuPrices";
import { median, monthOf, summarizeOffers, weightedMedian } from "./dormMath";
import { formatPct } from "./format";

const defaults = {
  budget: 16_000,
  savings: 25_000,
  viaAgency: true,
  horizonYears: 1 as const,
  downPaymentRate: 0.2 as const,
};

describe("medián a váha", () => {
  it("sudý medián průměruje dva prostřední", () => {
    assert.equal(median([190, 137, 164, 145, 139, 190]), 154.5);
  });

  it("lichý medián bere prostřední", () => {
    assert.equal(median([300, 166, 225, 221, 219, 230, 257]), 225);
  });

  it("vážený medián u sudého počtu lůžek umí sedět na hraně dvou cen", () => {
    assert.equal(
      weightedMedian([
        { value: 10, weight: 1 },
        { value: 30, weight: 1 },
      ]),
      20,
    );
  });

  it("zveřejněný měsíc se nenásobí třiceti", () => {
    const summary = summarizeOffers([{ label: "smlouva", monthly: 3_900, nightly: 150 }]);
    assert.equal(summary.monthly, 3_900);
    assert.equal(summary.kind, "month");
    assert.equal(monthOf({ label: "smlouva", monthly: 3_900, nightly: 150 }), 3_900);
  });

  it("řádek bez lůžek rozšíří rozsah, ale ne medián lůžek", () => {
    const summary = summarizeOffers([
      { label: "a", nightly: 100, beds: 10 },
      { label: "b", nightly: 100, beds: 10 },
      { label: "bez kapacity", nightly: 400 },
    ]);
    assert.equal(summary.kind, "beds");
    assert.equal(summary.monthly, 3_000);
    assert.equal(summary.max, 12_000);
  });
});

describe("koleje měst", () => {
  it("Brno je medián tří škol, ne jedna kolej za 7 650", () => {
    assert.equal(DORM_BY_CITY.brno.schools[0].monthly, 7_650);
    assert.equal(DORM_BY_CITY.brno.schools[0].rows[0].label, "Vinařská");
    assert.ok(DORM_BY_CITY.brno.schools[0].rows.length > 1);
    assert.equal(DORM_BY_CITY.brno.schools[1].monthly, 4_635);
    assert.equal(DORM_BY_CITY.brno.schools[2].monthly, 5_130);
    assert.equal(DORM_BY_CITY.brno.monthly, 5_130);
    assert.equal(DORM_BY_CITY.brno.min, 3_780);
    assert.equal(DORM_BY_CITY.brno.max, 7_650);
  });

  it("Praha je medián čtyř škol", () => {
    assert.deepEqual(
      DORM_BY_CITY.praha.schools.map((school) => school.monthly),
      [5_220, 5_190, 5_970, 6_750],
    );
    assert.equal(DORM_BY_CITY.praha.monthly, 5_595);
    assert.equal(DORM_BY_CITY.praha.min, 3_540);
    assert.equal(DORM_BY_CITY.praha.max, 9_300);
  });

  it("Ostrava míchá noc a zveřejněný měsíc", () => {
    assert.equal(DORM_BY_CITY.ostrava.schools[0].monthly, 4_575);
    assert.equal(DORM_BY_CITY.ostrava.schools[1].monthly, 3_900);
    assert.equal(DORM_BY_CITY.ostrava.monthly, 4_237.5);
    assert.notEqual(DORM_BY_CITY.ostrava.schools[1].monthly, 150 * 30);
  });

  it("Olomouc zůstává u jedné školy a rozsahu 114 až 131 Kč za noc", () => {
    assert.equal(DORM_BY_CITY.olomouc.monthly, 3_930);
    assert.equal(DORM_BY_CITY.olomouc.min, 3_420);
    assert.equal(DORM_BY_CITY.olomouc.max, 3_930);
  });

  it("Plzeň nebere jen Máchovu a kauci nepřenáší na UK", () => {
    assert.equal(DORM_BY_CITY.plzen.schools[0].monthly, 3_690);
    assert.equal(DORM_BY_CITY.plzen.schools[1].monthly, 4_140);
    assert.equal(DORM_BY_CITY.plzen.monthly, 3_915);
    assert.equal(DORM_BY_CITY.plzen.deposit, null);
    assert.equal(DORM_BY_CITY.plzen.min, 3_270);
    assert.equal(DORM_BY_CITY.plzen.max, 4_610);
  });
});

describe("kalkulačka", () => {
  it("anuita sedí na příkladu Hypoindexu až na zaokrouhlení koruny", () => {
    assert.equal(Math.round(annuity(3_500_000, 0.0596, 25)), 22_465);
  });

  it("první den na koleji nepřičítá chybějící kauci jako nulu v řádku", () => {
    const model = calculate({ ...defaults, cityId: "brno" });
    const dorm = model.paths.find((path) => path.id === "dorm");
    assert.ok(dorm);
    assert.equal(dorm.monthly, 5_130);
    const deposit = dorm.entry.lines.find((line) => line.label === "Kauce");
    assert.equal(deposit?.amount, null);
    assert.equal(dorm.entry.total, 5_130);
  });

  it("roky na akontaci jedou z mediánu kolejí, ne z jedné koleje", () => {
    const model = calculate({ ...defaults, cityId: "brno" });
    const own = model.paths.find((path) => path.id === "own");
    assert.ok(own?.ownership);
    const price = Math.round(99_713 * 38);
    const down = Math.round(price * 0.2);
    assert.equal(own.ownership.dormMonthly, 5_130);
    assert.equal(own.ownership.years, down / (16_000 - 5_130) / 12);
    assert.notEqual(own.ownership.years, down / (16_000 - 7_650) / 12);
  });

  it("procento těsně nad hranicí se neschová do zelené nebo oranžové", () => {
    assert.equal(formatPct(0.45), "45\u00a0%");
    assert.equal(formatPct(0.65), "65\u00a0%");
    assert.equal(formatPct(7_250 / 16_000), "45,3\u00a0%");
    assert.equal(formatPct(0.654), "65,4\u00a0%");
  });

  it("hranice 45 % je zelená a 65 % oranžová", () => {
    const monthly = CITIES[0].shared.monthly;
    const onOk = calculate({
      ...defaults,
      cityId: "brno",
      budget: monthly / 0.45,
      savings: 100_000,
    });
    const onTight = calculate({
      ...defaults,
      cityId: "brno",
      budget: monthly / 0.65,
      savings: 100_000,
    });
    const over = calculate({
      ...defaults,
      cityId: "brno",
      budget: monthly / 0.65 - 1,
      savings: 100_000,
    });
    assert.equal(onOk.paths.find((path) => path.id === "shared")?.status, "ok");
    assert.equal(onTight.paths.find((path) => path.id === "shared")?.status, "tight");
    assert.equal(over.paths.find((path) => path.id === "shared")?.status, "blocked");
  });

  it("chybějící hotovost posune zelenou kolej na oranžovou", () => {
    const model = calculate({ ...defaults, cityId: "brno", savings: 0 });
    assert.equal(model.paths.find((path) => path.id === "dorm")?.status, "tight");
  });

  it("provize je nájem krát 1,21 a napřímo je nula", () => {
    const withAgency = calculate({ ...defaults, cityId: "brno" });
    const direct = calculate({ ...defaults, cityId: "brno", viaAgency: false });
    const fee = (model: ReturnType<typeof calculate>) =>
      model.paths.find((path) => path.id === "solo")?.entry.lines.find((line) => line.label === "Provize")?.amount;
    assert.equal(fee(withAgency), Math.round(14_880 * 1.21));
    assert.equal(fee(direct), 0);
  });
});

describe("CEN0402", () => {
  const header = "REPRCENNEM,CasR,VELSKUPOBC,Území-Okres,Území-Kraj,Hodnota";

  it("vezme Prahu z kraje a Olomouc z okresu", () => {
    const csv = [
      header,
      "10602,2025,0,Brno-město,,99713",
      "10602,2025,0,,Hlavní město Praha,131520",
      "10602,2025,0,Hlavní město Praha,,1",
      "10602,2025,0,Ostrava-město,,60498",
      "10602,2025,0,Olomouc,,67418",
      "10602,2025,0,,Olomoucký kraj,56042",
      "10602,2025,0,Plzeň-město,,73399",
      "10302,2025,0,Brno-město,,1",
    ].join("\n");
    assert.deepEqual(parseFlats(csv), {
      brno: 99713,
      praha: 131520,
      ostrava: 60498,
      olomouc: 67418,
      plzen: 73399,
    });
  });

  it("neúplná tabulka se nepoužije", () => {
    assert.equal(parseFlats(`${header}\n10602,2025,0,Brno-město,,99713`), null);
  });
});
