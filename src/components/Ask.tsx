"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface Source {
  publisher: string;
  title: string;
  url: string;
}

interface Turn {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

const PROMPTS = [
  "Která kolej v Brně je nejlevnější?",
  "Vyjde v Praze spolubydlení při 16 000 Kč?",
  "Co kompas u nájmu nepočítá?",
];

export function Ask() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/ask", { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as { label?: string; error?: string };
        if (response.ok && body.label) setLabel(body.label);
        else setError(body.error ?? "Qwen teď není dostupný.");
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Spojení s Qwenem se nepovedlo.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [turns, pending]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || pending) return;
    const history = [...turns, { role: "user" as const, content: question }];
    setTurns(history);
    setDraft("");
    setPending(true);
    setError(null);
    let answer = "";
    let sources: Source[] | undefined;
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const type = response.headers.get("content-type") ?? "";
      if (!response.ok || !type.includes("text/event-stream") || !response.body) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Qwen teď neodpověděl.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const line = chunk.split("\n").find((item) => item.startsWith("data:"));
          if (!line) continue;
          const event = JSON.parse(line.slice(5).trim()) as {
            text?: string;
            model?: string;
            error?: string;
            sources?: Source[];
          };
          if (event.error) throw new Error(event.error);
          if (event.model) setLabel(event.model);
          if (event.sources?.length) sources = event.sources;
          if (event.text) {
            answer += event.text;
            setTurns([...history, { role: "assistant", content: answer, sources }]);
          }
        }
      }
      if (!answer) throw new Error("Qwen vrátil prázdnou odpověď.");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Qwen teď neodpověděl.";
      setError(message);
      if (!answer) setTurns(history);
    } finally {
      setPending(false);
      box.current?.focus();
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-3xl flex-col px-5 py-8">
      <div className="rise">
        <h1 className="text-4xl font-extrabold tracking-tight">Zeptat se na čísla</h1>
        <p className="mt-3 max-w-xl text-base font-medium leading-7 text-ink-soft">
          Odpověď bere koleje, nájmy a přepočet z tohohle webu. {label ? `Odpovídá ${label}.` : error ? "" : "Hledám Qwen."}
        </p>
      </div>

      <div ref={scroller} className="mt-8 flex flex-1 flex-col gap-3" aria-live="polite">
        {turns.length === 0 ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => send(prompt)}
                className="rounded-3xl bg-white px-4 py-4 text-left text-sm font-bold leading-6 ring-1 ring-line transition duration-300 hover:-translate-y-0.5"
              >
                {prompt}
              </button>
            ))}
          </div>
        ) : (
          turns.map((turn, index) => (
            <div
              key={`${turn.role}-${index}`}
              className={`max-w-[40rem] rounded-3xl px-4 py-3 text-sm font-medium leading-6 ${
                turn.role === "user" ? "self-end bg-ink text-white" : "self-start bg-white text-ink ring-1 ring-line"
              }`}
            >
              <p className="whitespace-pre-wrap">{turn.content}</p>
              {turn.sources && turn.sources.length > 0 ? (
                <p className="mt-2 text-xs font-semibold leading-5 text-ink-soft">
                  Zdroj:{" "}
                  {turn.sources.map((source, sourceIndex) => (
                    <span key={source.url}>
                      {sourceIndex > 0 ? " · " : ""}
                      <a href={source.url} target="_blank" rel="noreferrer" title={source.title} className="text-teal">
                        {source.publisher}
                      </a>
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
          ))
        )}
        {pending && turns[turns.length - 1]?.role !== "assistant" ? (
          <p className="self-start rounded-3xl bg-white px-4 py-3 text-sm font-bold text-ink-soft ring-1 ring-line">Píšu…</p>
        ) : null}
        {error ? <p className="text-sm font-bold text-bad">{error}</p> : null}
      </div>

      <form
        className="sticky bottom-4 mt-6 flex items-end gap-2 rounded-3xl bg-white p-2 ring-1 ring-line"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <label className="sr-only" htmlFor="dotaz">
          Dotaz na data kompasu
        </label>
        <textarea
          id="dotaz"
          ref={box}
          rows={1}
          value={draft}
          maxLength={800}
          placeholder="Třeba: kolej v Olomouci při 12 000 Kč"
          disabled={pending}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send(draft);
            }
          }}
          className="max-h-36 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-sm font-medium outline-none placeholder:text-ink-soft disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={pending || draft.trim().length === 0}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40"
        >
          <ArrowUp className="size-4" />
          <span className="sr-only">Odeslat</span>
        </button>
      </form>
    </div>
  );
}
