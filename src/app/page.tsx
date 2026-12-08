import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageTransition } from "../components/PageTransition";
import { Term } from "../components/Term";
import {
  BUDGET_DEFAULT,
  CITIES,
  FLAT_M2,
  LOAN_YEARS,
  LTV_CITED,
  PRICE_CITED,
  RATE_CITED,
  RATE_INDEX,
  RATE_LTV80,
  RATE_LTV90,
  SAVINGS_DEFAULT,
  SHARED_CITED,
  SOLO_CITED,
} from "../data/housingData";
import { loadFlatPrices } from "../lib/csuPrices";
import { calculate, type Status } from "../lib/calculate";
import { formatCzk, formatRate } from "../lib/format";

const DOT: Record<Status, string> = {
  ok: "bg-ok",
  tight: "bg-warn",
  blocked: "bg-bad",
};

export default async function Page() {
  const prices = await loadFlatPrices();
  const rows = CITIES.map((city) =>
    calculate(
      {
        cityId: city.id,
        budget: BUDGET_DEFAULT,
        savings: SAVINGS_DEFAULT,
        viaAgency: true,
        horizonYears: 1,
        downPaymentRate: 0.2,
      },
      prices.perM2,
    ),
  );

  const dormSources = CITIES.flatMap((city) => city.dorm.schools.map((school) => school.cited));
  const sources = [
    ...new Map(dormSources.map((source) => [source.url, source])).values(),
    SHARED_CITED,
    SOLO_CITED,
    PRICE_CITED,
    RATE_CITED,
    LTV_CITED,
  ];

  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <section className="rise flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Bydlení v pěti městech</h1>
            <p className="mt-4 max-w-md text-base font-medium leading-7 text-ink-soft">
              Kolej, spolubydlení, 1+kk a splátka bytu. Čísla z ceníků a statistik roku 2026.
            </p>
          </div>
          <Link
            href="/kompas"
            transitionTypes={["nav-forward"]}
            className="inline-flex h-12 items-center gap-2 self-start rounded-full bg-ink px-5 text-sm font-bold text-white transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
          >
            Otevřít kompas
            <ArrowRight className="size-4" />
          </Link>
        </section>

        <section className="rise mt-10 grid gap-3 sm:grid-cols-3" style={{ animationDelay: "70ms" }}>
          <Fact label={<Term id="ltv">Index, LTV do 80 %</Term>} value={formatRate(RATE_INDEX)} note="Průměr fixací, do anuity nejde" />
          <Fact label={<Term id="fixace">Fixace 5 let</Term>} value={`${formatRate(RATE_LTV80)} / ${formatRate(RATE_LTV90)}`} note="Do 80 % LTV a nad 80 % LTV" />
          <Fact label="Ukázkový rozpočet" value={formatCzk(BUDGET_DEFAULT)} note={`Úspory ${formatCzk(SAVINGS_DEFAULT)}`} />
        </section>

        <section className="rise mt-8 overflow-hidden rounded-3xl bg-white ring-1 ring-line" style={{ animationDelay: "120ms" }}>
          <div className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="text-lg font-extrabold tracking-tight">Měsíčně při {formatCzk(BUDGET_DEFAULT)}</h2>
            <p className="text-xs font-semibold text-ink-soft">Tečka je stav vůči rozpočtu</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-t border-line text-xs font-bold text-ink-soft">
                  <th className="px-5 py-3 font-bold">Město</th>
                  <th className="px-3 py-3 font-bold"><Term id="kolej">Kolej</Term></th>
                  <th className="px-3 py-3 font-bold"><Term id="spolubydleni">Spolubydlení</Term></th>
                  <th className="px-3 py-3 font-bold"><Term id="garsonka">1+kk</Term></th>
                  <th className="px-3 py-3 font-bold"><Term id="splatka">Splátka</Term></th>
                  <th className="px-5 py-3 font-bold" />
                </tr>
              </thead>
              <tbody>
                {rows.map((model) => (
                  <tr key={model.city.id} className="border-t border-line transition-colors duration-200 hover:bg-paper">
                    <td className="px-5 py-4 font-extrabold">{model.city.name}</td>
                    {model.paths.map((path) => (
                      <td key={path.id} className="px-3 py-4 font-semibold tabular-nums">
                        <span className={`mr-2 inline-block size-1.5 translate-y-[-1px] rounded-full ${DOT[path.status]}`} />
                        {formatCzk(path.monthly)}
                        {path.id === "dorm" && model.city.dorm.min !== model.city.dorm.max ? (
                          <span className="mt-0.5 block text-[11px] font-semibold text-ink-soft">
                            {formatCzk(model.city.dorm.min)} – {formatCzk(model.city.dorm.max)}
                          </span>
                        ) : null}
                      </td>
                    ))}
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/kompas?mesto=${model.city.id}`}
                        transitionTypes={["nav-forward"]}
                        className="font-bold text-teal transition-colors duration-200 hover:text-teal-deep"
                      >
                        Spočítat
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rise mt-8" style={{ animationDelay: "160ms" }}>
          <h2 className="text-lg font-extrabold tracking-tight">Vzorce</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Formula
              title="Podíl na rozpočtu"
              expr="měsíční částka / rozpočet"
              note="Do 45 % zelená, do 65 % oranžová, nad 65 % červená. Chybějící hotovost na první den posune zelenou na oranžovou."
            />
            <Formula
              title="První den v nájmu"
              expr="nájem + k × nájem + provize"
              note="U 1+kk je k = 2, u spolubydlení k = 1. Provize je nájem × 1,21, jen když je zapnutá realitka. Kolejní kauce se mezi školami nepřičítá."
            />
            <Formula
              title="Cena a anuita"
              expr="C = round(Kč/m² × 38)    M = P · r(1+r)ⁿ / ((1+r)ⁿ − 1)"
              note={`P je úvěr po akontaci, r je měsíční sazba, n = ${LOAN_YEARS * 12}. Sazba je pětiletá fixace, ne průměr všech fixací.`}
            />
            <Formula
              title="Jak dlouho na akontaci"
              expr="roky = akontace / (rozpočet − kolej) / 12"
              note={`Kolej je medián škol ve městě. Nad 10 let je koupě červená i když splátka vyjde. Byt má ${FLAT_M2} m².`}
            />
          </div>
          <p className="mt-3 text-sm font-medium text-ink-soft">
            {prices.origin === "datastat"
              ? "Kč/m² jsou z DataStat API, sada CEN0402, byty, rok 2025, položka velikosti obce Celkem."
              : "DataStat teď neodpověděl. Kč/m² jsou ze stejné tabulky CEN0402, ověřené 8. 12. 2026."}
          </p>
        </section>

        <section className="rise mt-8 grid gap-3 md:grid-cols-3" style={{ animationDelay: "180ms" }}>
          <Note title="Zelená" text="Do 45 % rozpočtu a úspory pokryjí první den." />
          <Note title="Oranžová" text="Mezi 45 a 65 %, nebo na vstup chybí hotovost." />
          <Note title="Červená" text="Nad 65 % rozpočtu, nebo akontace nejde našetřit do 10 let." />
        </section>

        <section id="zdroje" className="rise mt-12" style={{ animationDelay: "220ms" }}>
          <h2 className="text-lg font-extrabold tracking-tight">Zdroje</h2>
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-3xl bg-white ring-1 ring-line">
            {sources.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-baseline justify-between gap-6 px-5 py-3.5 transition-colors duration-200 hover:bg-paper"
                >
                  <span>
                    <span className="font-bold">{source.publisher}</span>
                    <span className="mt-0.5 block text-sm font-medium text-ink-soft">{source.title}</span>
                  </span>
                  <span className="shrink-0 text-xs font-bold text-ink-soft">{source.published}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm font-medium text-ink-soft">
            Kolej ve městě je medián škol. Škola s počtem lůžek má medián lůžek, škola jen s řádky ceníku má medián řádků, zveřejněný měsíc se nenásobí třiceti. Nájem je bez energií. Byt je Kč/m² krát 38. Kauce u nájmu je 2×, u pokoje 1×. Kolejní kauce se mezi školami nemíchá.
          </p>
        </section>

      </div>
    </PageTransition>
  );
}

function Fact({ label, value, note }: { label: ReactNode; value: string; note: string }) {
  return (
    <div className="rounded-3xl bg-white px-5 py-4 ring-1 ring-line transition-transform duration-300 hover:-translate-y-0.5">
      <p className="text-xs font-bold text-ink-soft">{label}</p>
      <p className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs font-semibold text-ink-soft">{note}</p>
    </div>
  );
}

function Formula({ title, expr, note }: { title: string; expr: string; note: string }) {
  return (
    <div className="rounded-3xl bg-white px-5 py-4 ring-1 ring-line">
      <h3 className="font-extrabold">{title}</h3>
      <p className="mt-2 font-mono text-sm font-semibold leading-6">{expr}</p>
      <p className="mt-2 text-sm font-medium leading-6 text-ink-soft">{note}</p>
    </div>
  );
}

function Note({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-3xl bg-white px-5 py-4 ring-1 ring-line">
      <h3 className="font-extrabold">{title}</h3>
      <p className="mt-1 text-sm font-medium leading-6 text-ink-soft">{text}</p>
    </div>
  );
}
