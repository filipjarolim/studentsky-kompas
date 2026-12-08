"use client";

import * as Slider from "@radix-ui/react-slider";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  BUDGET_DEFAULT,
  BUDGET_MAX,
  BUDGET_MIN,
  BUDGET_STEP,
  CITIES,
  FLAT_M2,
  LOAN_YEARS,
  PRICE_CITED,
  SAVINGS_DEFAULT,
  SAVINGS_MAX,
  SAVINGS_MIN,
  SAVINGS_STEP,
  SHARED_CITED,
  SHARED_DEPOSIT_MONTHS,
  SOLO_CITED,
  SOLO_DEPOSIT_MONTHS,
  type CityId,
} from "../data/housingData";
import type { PriceLoad } from "../lib/csuPrices";
import { calculate, type Inputs, type PathResult, type Status } from "../lib/calculate";
import type { DormRow } from "../data/dorms";
import { Term } from "./Term";
import { formatCzk, formatPct, formatRate, formatYears, horizonLabel } from "../lib/format";

const TONE: Record<Status, string> = {
  ok: "bg-ok-bg text-ok",
  tight: "bg-warn-bg text-warn",
  blocked: "bg-bad-bg text-bad",
};

function cityFromQuery(value: string | null): CityId {
  return CITIES.some((city) => city.id === value) ? (value as CityId) : "brno";
}

export function Tool({ perM2, origin }: PriceLoad) {
  const params = useSearchParams();
  const [inputs, setInputs] = useState<Inputs>(() => ({
    cityId: cityFromQuery(params.get("mesto")),
    budget: BUDGET_DEFAULT,
    savings: SAVINGS_DEFAULT,
    viaAgency: true,
    horizonYears: 1,
    downPaymentRate: 0.2,
  }));
  const [activeId, setActiveId] = useState<PathResult["id"]>("solo");
  const model = useMemo(() => calculate(inputs, perM2), [inputs, perM2]);
  const active = model.paths.find((path) => path.id === activeId) ?? model.paths[0];

  function patch(next: Partial<Inputs>) {
    setInputs((current) => ({ ...current, ...next }));
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-5 py-8 lg:grid-cols-[272px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:py-10">
      <aside className="rounded-3xl bg-white p-4 ring-1 ring-line lg:sticky lg:top-20">
        <div className="grid grid-cols-5 gap-1 lg:grid-cols-1">
          {CITIES.map((city) => {
            const selected = city.id === inputs.cityId;
            return (
              <button
                key={city.id}
                type="button"
                aria-pressed={selected}
                onClick={() => patch({ cityId: city.id })}
                className={`h-9 rounded-full text-sm font-bold transition-colors duration-200 ${
                  selected ? "bg-ink text-white" : "bg-paper text-ink hover:bg-line"
                }`}
              >
                {city.name}
              </button>
            );
          })}
        </div>

        <div className="mt-5 space-y-4">
          <MoneySlider
            label="Rozpočet"
            value={inputs.budget}
            min={BUDGET_MIN}
            max={BUDGET_MAX}
            step={BUDGET_STEP}
            onChange={(budget) => patch({ budget })}
          />
          <MoneySlider
            label="Úspory"
            value={inputs.savings}
            min={SAVINGS_MIN}
            max={SAVINGS_MAX}
            step={SAVINGS_STEP}
            onChange={(savings) => patch({ savings })}
          />
        </div>

        <div className="mt-5 space-y-2">
          <Segment>
            <Toggle pressed={inputs.viaAgency} onClick={() => patch({ viaAgency: true })} label="Realitka" />
            <Toggle pressed={!inputs.viaAgency} onClick={() => patch({ viaAgency: false })} label="Napřímo" />
          </Segment>
          <Segment>
            {([1, 3, 5] as const).map((years) => (
              <Toggle
                key={years}
                pressed={inputs.horizonYears === years}
                onClick={() => patch({ horizonYears: years })}
                label={horizonLabel(years)}
              />
            ))}
          </Segment>
          <p className="px-1 pt-2 text-xs font-bold text-ink-soft">
            <Term id="akontace">Akontace</Term>
          </p>
          <Segment>
            <Toggle
              pressed={inputs.downPaymentRate === 0.2}
              onClick={() => patch({ downPaymentRate: 0.2 })}
              label="20 %"
              name="Akontace 20 procent"
            />
            <Toggle
              pressed={inputs.downPaymentRate === 0.1}
              onClick={() => patch({ downPaymentRate: 0.1 })}
              label="10 %"
              name="Akontace 10 procent do 36 let"
            />
          </Segment>
        </div>
      </aside>

      <div className="min-w-0">
        <p className="text-xl font-extrabold tracking-tight sm:text-2xl">{model.verdict}</p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {model.paths.map((path) => (
            <button
              key={path.id}
              type="button"
              aria-pressed={path.id === active.id}
              onClick={() => setActiveId(path.id)}
              className={`rounded-3xl bg-white p-4 text-left ring-1 transition duration-300 hover:-translate-y-0.5 ${
                path.id === active.id ? "ring-2 ring-ink" : "ring-line"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold">{pathTitle(path.id, path.title)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${TONE[path.status]}`}>
                  {path.statusLabel}
                </span>
              </span>
              <Amount value={path.monthly} className="mt-3 block text-2xl font-extrabold tracking-tight" />
              <span className="mt-1 block text-xs font-semibold text-ink-soft">
                {formatPct(path.ratio)} rozpočtu
                {path.id === "dorm" && model.city.dorm.min !== model.city.dorm.max
                  ? ` · ${formatCzk(model.city.dorm.min)} – ${formatCzk(model.city.dorm.max)}`
                  : ""}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <section className="rounded-3xl bg-white p-5 ring-1 ring-line">
            <Detail path={active} city={model.city} origin={origin} />
          </section>
          <section className="rounded-3xl bg-white p-5 ring-1 ring-line">
            <Chart model={model} />
          </section>
        </div>
      </div>
    </div>
  );
}

function Detail({
  path,
  city,
  origin,
}: {
  path: PathResult;
  city: ReturnType<typeof calculate>["city"];
  origin: PriceLoad["origin"];
}) {
  const depositMissing = path.entry.lines.some((line) => line.label === "Kauce" && line.amount === null);
  const source = sourceFor(path, city);

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight">{pathTitle(path.id, path.title)}</h2>
          <p className="text-sm font-medium text-ink-soft">{path.subtitle}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${TONE[path.status]}`}>{path.statusLabel}</span>
      </div>
      <p className="mt-3 text-sm font-semibold leading-6">{path.reason}</p>

      <ul className="mt-5 space-y-3">
        {path.entry.lines.map((line) => (
          <li key={line.label} className="flex items-baseline justify-between gap-4 text-sm">
            <span className="font-semibold">{line.label === "Kauce" ? <Term id="kauce">Kauce</Term> : line.label}</span>
            <span className="font-extrabold tabular-nums">
              {line.amount === null ? "—" : <Amount value={line.amount} />}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-line pt-3 text-sm font-extrabold">
        {formatCzk(path.entry.total)}
        <span className="font-semibold text-ink-soft">
          {path.entry.shortfall > 0
            ? ` · chybí ${formatCzk(path.entry.shortfall)}`
            : ` · zbývá ${formatCzk(path.entry.leftover)}`}
        </span>
      </p>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-paper px-3 py-3">
          <p className="text-[11px] font-bold text-ink-soft">{path.horizon.nonRefundableLabel}</p>
          <p className="mt-1 font-extrabold tabular-nums">{formatCzk(path.horizon.nonRefundable)}</p>
        </div>
        <div className="rounded-2xl bg-paper px-3 py-3">
          <p className="text-[11px] font-bold text-ink-soft">{path.horizon.retainedLabel}</p>
          <p className="mt-1 font-extrabold tabular-nums">{depositMissing ? "—" : formatCzk(path.horizon.retained)}</p>
        </div>
      </div>

      {path.notes.length > 0 ? (
        <details className="fold mt-4">
          <summary className="text-sm font-bold text-ink-soft">Poznámky</summary>
          <ul className="mt-2 space-y-1.5 text-sm font-medium leading-6 text-ink-soft">
            {path.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </details>
      ) : null}

      <details className="fold mt-3 rounded-2xl bg-paper px-3 py-3">
        <summary className="text-sm font-bold">Výpočet</summary>
        <p className="mt-2 whitespace-pre-line font-mono text-[13px] font-semibold leading-6">
          {workedExample(path, origin, city)}
        </p>
      </details>

      {path.id === "dorm" ? (
        <div className="mt-4 space-y-2">
          {city.dorm.schools.map((school) => (
            <details key={`${school.name}-${school.cited.url}`} className="fold rounded-2xl bg-paper px-3 py-2.5">
              <summary className="text-sm font-bold">
                {school.name}
                <span className="font-semibold text-ink-soft">
                  {" "}
                  · <Term id="median" keys={false}>{formatCzk(school.monthly)}</Term> · {school.rows.length}{" "}
                  {school.rows.length === 1 ? "řádek" : school.rows.length < 5 ? "řádky" : "řádků"}
                </span>
              </summary>
              <ul className="mt-2 space-y-1.5">
                {groupRows(school.rows).map((row) => (
                  <li key={`${row.label}-${row.monthly}`} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium">
                      {row.count > 1 ? `${row.count}× ` : ""}
                      {row.label}
                      {row.beds > 0 ? <span className="text-ink-soft"> · {row.beds} lůžek</span> : null}
                    </span>
                    <span className="shrink-0 font-extrabold tabular-nums">{formatCzk(row.monthly)}</span>
                  </li>
                ))}
              </ul>
              <a
                href={school.cited.url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-xs font-bold text-teal"
              >
                {school.cited.publisher}
              </a>
            </details>
          ))}
        </div>
      ) : (
        <a
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-block text-sm font-bold text-teal transition-colors duration-200 hover:text-teal-deep"
        >
          {source.publisher}
        </a>
      )}
    </div>
  );
}

function Chart({ model }: { model: ReturnType<typeof calculate> }) {
  const rentals = model.paths.filter((path) => path.id !== "own");
  const own = model.paths.find((path) => path.id === "own");
  const max = Math.max(...rentals.map((path) => path.entry.total), 1);

  return (
    <div>
      <h2 className="text-lg font-extrabold tracking-tight">První den</h2>
      <div className="mt-3 flex gap-4 text-xs font-bold text-ink-soft">
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-teal" /> Ceník
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-ink" /> S kaucí
        </span>
      </div>
      <ul className="mt-4 space-y-4">
        {rentals.map((path) => (
          <li key={path.id}>
            <span className="flex items-baseline justify-between text-sm font-bold">
              <span>{path.title}</span>
              <Amount value={path.entry.total} />
            </span>
            <Bar value={path.listed} max={max} className="bg-teal" />
            <Bar value={path.entry.total} max={max} className="bg-ink" />
          </li>
        ))}
      </ul>
      {own?.ownership ? (
        <p className="mt-5 text-sm font-semibold leading-6 text-ink-soft">
          Akontace {formatCzk(own.ownership.downPayment)}. Splátka {formatCzk(own.monthly)}.
        </p>
      ) : null}
    </div>
  );
}

function pathTitle(id: PathResult["id"], title: string) {
  if (id === "dorm") return <Term id="kolej" keys={false}>{title}</Term>;
  if (id === "shared") return <Term id="spolubydleni" keys={false}>{title}</Term>;
  if (id === "solo") return <Term id="garsonka" keys={false}>{title}</Term>;
  return <Term id="splatka" keys={false}>{title}</Term>;
}

function groupRows(rows: readonly DormRow[]) {
  const grouped: { label: string; monthly: number; beds: number; count: number }[] = [];
  for (const row of rows) {
    const found = grouped.find((item) => item.label === row.label && item.monthly === row.monthly);
    if (found) {
      found.count += 1;
      found.beds += row.beds ?? 0;
    } else {
      grouped.push({ label: row.label, monthly: row.monthly, beds: row.beds ?? 0, count: 1 });
    }
  }
  return grouped.sort((a, b) => a.monthly - b.monthly);
}

function workedExample(
  path: PathResult,
  origin: PriceLoad["origin"],
  city: ReturnType<typeof calculate>["city"],
): string {
  if (path.id === "dorm") {
    const schools = city.dorm.schools.map((school) => formatCzk(school.monthly)).join(", ");
    return `${city.dorm.method}\nškoly ${schools}\nmedián = ${formatCzk(path.monthly)}\npodíl = ${formatCzk(path.monthly)} / rozpočet`;
  }
  if (path.id === "shared") {
    return `kauce = ${SHARED_DEPOSIT_MONTHS} × ${formatCzk(path.monthly)}\npodíl = ${formatCzk(path.monthly)} / rozpočet`;
  }
  if (path.id === "solo") {
    const fee = path.entry.lines.find((line) => line.label === "Provize")?.amount ?? 0;
    return `kauce = ${SOLO_DEPOSIT_MONTHS} × ${formatCzk(path.monthly)}\nprovize = ${fee === 0 ? "0" : `round(nájem × 1,21) = ${formatCzk(fee)}`}`;
  }
  const own = path.ownership;
  if (own) {
    const from = origin === "datastat" ? "CEN0402" : "snímek CEN0402";
    return `${formatCzk(own.perM2)} × ${FLAT_M2} = ${formatCzk(own.price)}  (${from})\núvěr ${formatCzk(own.loan)} na ${LOAN_YEARS} let, ${formatRate(own.rate)}\nanuita = ${formatCzk(own.installment)}\nroky = ${formatCzk(own.downPayment)} / ${formatCzk(own.surplus)} / 12 = ${formatYears(own.years)}`;
  }
  return `podíl = ${formatCzk(path.monthly)} / rozpočet`;
}

function sourceFor(path: PathResult, city: ReturnType<typeof calculate>["city"]) {
  if (path.id === "dorm") return city.dorm.schools[0].cited;
  if (path.id === "shared") return SHARED_CITED;
  if (path.id === "solo") return SOLO_CITED;
  return PRICE_CITED;
}

function Bar({ value, max, className }: { value: number; max: number; className: string }) {
  const width = Math.max(2, Math.round((value / max) * 100));
  return (
    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper">
      <div
        className={`h-full rounded-full transition-[width] duration-500 ease-out ${className}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

function Amount({ value, className }: { value: number; className?: string }) {
  const shown = useTween(value);
  return <span className={`tabular-nums ${className ?? ""}`}>{formatCzk(shown)}</span>;
}

function useTween(value: number) {
  const shown = useRef(value);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      shown.current = value;
      const frame = requestAnimationFrame(() => setDisplay(value));
      return () => cancelAnimationFrame(frame);
    }
    const origin = shown.current;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 460);
      const eased = 1 - (1 - t) ** 3;
      const next = origin + (value - origin) * eased;
      shown.current = next;
      setDisplay(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return display;
}

function MoneySlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-bold text-ink-soft">{label}</span>
        <Amount value={value} className="text-base font-extrabold" />
      </span>
      <Slider.Root
        className="relative mt-2 flex h-5 w-full touch-none items-center"
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
      >
        <Slider.Track className="relative h-1 grow rounded-full bg-track">
          <Slider.Range className="absolute h-full rounded-full bg-ink transition-[width] duration-150" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={label}
          className="block size-4 rounded-full bg-white shadow ring-2 ring-ink transition-transform duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        />
      </Slider.Root>
    </div>
  );
}

function Segment({ children }: { children: ReactNode }) {
  return <div className="grid grid-flow-col gap-1 rounded-full bg-paper p-1">{children}</div>;
}

function Toggle({
  pressed,
  onClick,
  label,
  name,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
  name?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={name}
      onClick={onClick}
      className={`h-8 rounded-full text-xs font-bold transition-colors duration-200 ${
        pressed ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"
      }`}
    >
      {label}
    </button>
  );
}
