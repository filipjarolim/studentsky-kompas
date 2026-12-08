import { buildKnowledge } from "../../../lib/askContext";
import { sourcesFor } from "../../../lib/askSources";
import { loadFlatPrices } from "../../../lib/csuPrices";
import { resolveQwen, streamAnswer, type ChatTurn } from "../../../lib/qwen";

const OFFLINE = "Qwen na tomhle hostingu neodpovídá.";

const SYSTEM_HEAD = `Jsi průvodce webu Studentský kompas. Odpovídáš česky, krátce, v prostých větách bez markdownu.
Drž se jen dat pod tímhle textem. Když se ptají na něco, co v datech není, řekni, že to kompas nemá.
U částky řekni město a jestli jde o kolej, spolubydlení, 1+kk, nebo koupi.
Měsíční částky a stavy ber z řádků přepočtu, nepočítej je znovu.
Když cituješ ceník, řekni vydavatele ze závorky v datech. Odkaz nevymýšlej, připojí se sám.
Nepodporuj konkrétní banku, hypotéku ani inzerát.`;

function turnsOf(value: unknown): ChatTurn[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 8) return null;
  const turns: ChatTurn[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const role = "role" in item ? item.role : undefined;
    const content = "content" in item ? item.content : undefined;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.trim().slice(0, 800);
    if (!text) return null;
    turns.push({ role, content: text });
  }
  if (turns[turns.length - 1]?.role !== "user") return null;
  return turns;
}

export async function GET() {
  const target = await resolveQwen();
  if (!target) return Response.json({ error: OFFLINE }, { status: 503 });
  return Response.json({ model: target.model, runtime: target.runtime, label: target.label });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Chybí zpráva." }, { status: 400 });
  }
  const turns = turnsOf(payload && typeof payload === "object" && "messages" in payload ? payload.messages : null);
  if (!turns) return Response.json({ error: "Pošli krátkou otázku." }, { status: 400 });

  const target = await resolveQwen();
  if (!target) return Response.json({ error: OFFLINE }, { status: 503 });

  const latest = turns[turns.length - 1].content;
  const earlier = turns
    .slice(0, -1)
    .filter((turn) => turn.role === "user")
    .map((turn) => turn.content)
    .join("\n");
  const prices = await loadFlatPrices();
  const system = `${SYSTEM_HEAD}\n\nData webu:\n${buildKnowledge(prices, latest, earlier)}`;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (data: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      try {
        send({ model: target.label });
        send({ sources: sourcesFor(latest, earlier) });
        for await (const text of streamAnswer(target, system, turns, request.signal)) send({ text });
        send({ model: target.label, done: true });
      } catch (error) {
        const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
        const message = timedOut
          ? "Qwen nestihl odpovědět. Zkus to ještě jednou."
          : error instanceof Error && error.message
            ? error.message
            : "Qwen teď neodpověděl.";
        send({ error: message.slice(0, 300) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
