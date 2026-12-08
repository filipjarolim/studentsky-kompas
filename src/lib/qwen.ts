/**
 * Na Netlify odpovídá veřejný Qwen3 30B bez klíče.
 * Když je GROQ_API_KEY, bere rychlejší Qwen3.8 27B z Groqu.
 * Brána Netlify (OpenRouter) je záloha. Lokální `next dev` bere Qwen3 14B z Ollamy.
 */

export interface QwenTarget {
  runtime: "groq" | "netlify" | "ollama" | "public";
  model: string;
  label: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

const PREFERRED = [
  "qwen/qwen3.8-2.4t-a95b",
  "qwen/qwen3.5-397b-a17b",
  "qwen/qwen3-235b-a22b-2507",
  "qwen/qwen3-next-80b-a3b-instruct",
  "qwen/qwen-2.5-72b-instruct",
];

const OLLAMA_MODEL = "qwen3:14b";
const OLLAMA_URL = "http://127.0.0.1:11434/api/chat";

let pinned: string | null = null;

const GROQ_MODEL = "qwen/qwen3.8-27b";
const PUBLIC_URL = "https://api.free.ai/v1/chat/completions";
const PUBLIC_MODELS = ["Qwen/Qwen3-30B-A3B-Instruct", "qwen3-8b"];

export function qwenLabel(runtime: QwenTarget["runtime"], model: string): string {
  if (runtime === "groq") return "Qwen3.8 27B";
  if (runtime === "public") return "Qwen3 30B";
  if (runtime === "ollama") return "Qwen3 14B lokálně";
  if (model.includes("2.4t")) return "Qwen3.8 2.4T";
  if (model.includes("397b")) return "Qwen3.5 397B";
  if (model.includes("235b")) return "Qwen3 235B";
  return model;
}

function envValue(name: string): string | undefined {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const value = proc?.env?.[name];
  return value && value.length > 0 ? value : undefined;
}

function hosted(): boolean {
  return Boolean(
    envValue("NETLIFY") || envValue("AWS_LAMBDA_FUNCTION_NAME") || envValue("LAMBDA_TASK_ROOT") || envValue("CONTEXT"),
  );
}

function publicTarget(): QwenTarget {
  return { runtime: "public", model: PUBLIC_MODELS[0], label: qwenLabel("public", PUBLIC_MODELS[0]) };
}

async function ollamaHasModel(): Promise<boolean> {
  try {
    const response = await fetch("http://127.0.0.1:11434/api/tags", { signal: AbortSignal.timeout(700) });
    if (!response.ok) return false;
    const body = (await response.json()) as { models?: { name?: string }[] };
    return (body.models ?? []).some((item) => item.name === OLLAMA_MODEL || item.name?.startsWith(`${OLLAMA_MODEL}:`));
  } catch {
    return false;
  }
}

export async function resolveQwen(): Promise<QwenTarget | null> {
  if (envValue("GROQ_API_KEY")) {
    return { runtime: "groq", model: GROQ_MODEL, label: qwenLabel("groq", GROQ_MODEL) };
  }
  if (envValue("OPENROUTER_API_KEY") && envValue("OPENROUTER_BASE_URL")) {
    const model = pinned ?? PREFERRED[0];
    return { runtime: "netlify", model, label: qwenLabel("netlify", model) };
  }
  if (hosted()) return publicTarget();
  if (await ollamaHasModel()) {
    return { runtime: "ollama", model: OLLAMA_MODEL, label: qwenLabel("ollama", OLLAMA_MODEL) };
  }
  return publicTarget();
}

class ThinkFilter {
  private inside = false;
  private hold = "";

  push(chunk: string): string {
    this.hold += chunk;
    let out = "";
    while (this.hold.length > 0) {
      if (this.inside) {
        const end = this.hold.indexOf("</think>");
        if (end === -1) {
          if (this.hold.length > 16) this.hold = this.hold.slice(-16);
          break;
        }
        this.hold = this.hold.slice(end + "</think>".length);
        this.inside = false;
        continue;
      }
      const start = this.hold.indexOf("<think>");
      if (start === -1) {
        const partial = this.hold.lastIndexOf("<");
        if (partial >= 0 && this.hold.length - partial < "<think>".length) {
          out += this.hold.slice(0, partial);
          this.hold = this.hold.slice(partial);
        } else {
          out += this.hold;
          this.hold = "";
        }
        break;
      }
      out += this.hold.slice(0, start);
      this.hold = this.hold.slice(start + "<think>".length);
      this.inside = true;
    }
    return out;
  }

  flush(): string {
    if (this.inside) {
      this.hold = "";
      return "";
    }
    const rest = this.hold;
    this.hold = "";
    return rest.startsWith("<") ? "" : rest;
  }
}

async function* readOpenAI(response: Response, filter: ThinkFilter): AsyncGenerator<string> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const json = JSON.parse(payload) as {
          choices?: { delta?: { content?: string }; message?: { content?: string } }[];
        };
        const text = json.choices?.[0]?.delta?.content ?? json.choices?.[0]?.message?.content ?? "";
        const visible = filter.push(text);
        if (visible) yield visible;
      } catch {
        continue;
      }
    }
  }
  const tail = filter.flush();
  if (tail) yield tail;
}

async function* readOllama(response: Response, filter: ThinkFilter): AsyncGenerator<string> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const json = JSON.parse(line) as { message?: { content?: string } };
        const visible = filter.push(json.message?.content ?? "");
        if (visible) yield visible;
      } catch {
        continue;
      }
    }
  }
  const tail = filter.flush();
  if (tail) yield tail;
}

function gatewayUrl(): string {
  return `${envValue("OPENROUTER_BASE_URL")!.replace(/\/$/, "")}/chat/completions`;
}

async function postGateway(
  model: string,
  messages: { role: string; content: string }[],
  reasoning: boolean,
  parent?: AbortSignal,
) {
  return fetch(gatewayUrl(), {
    method: "POST",
    headers: {
      authorization: `Bearer ${envValue("OPENROUTER_API_KEY")}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      temperature: 0.2,
      max_tokens: 700,
      ...(reasoning ? { reasoning: { effort: "none" } } : {}),
    }),
    signal: until(55_000, parent),
  });
}

function until(ms: number, parent?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  if (!parent) return timeout;
  return AbortSignal.any([timeout, parent]);
}

export async function* streamAnswer(
  target: QwenTarget,
  system: string,
  turns: ChatTurn[],
  parent?: AbortSignal,
): AsyncGenerator<string> {
  const messages = [{ role: "system", content: system }, ...turns.map((turn) => ({ role: turn.role, content: turn.content }))];
  const filter = new ThinkFilter();

  if (target.runtime === "public") {
    let lastError = "Qwen teď neodpověděl.";
    for (const model of [target.model, ...PUBLIC_MODELS.filter((item) => item !== target.model)]) {
      const response = await fetch(PUBLIC_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model,
          messages,
          stream: true,
          temperature: 0.2,
          max_tokens: 320,
        }),
        signal: until(25_000, parent),
      });
      if (response.status === 404 || response.status === 400) {
        lastError = "Qwen teď neodpověděl.";
        continue;
      }
      if (response.status === 429) throw new Error("Qwen je teď vytížený. Zkus to za chvíli.");
      if (!response.ok) throw new Error(lastError);
      target.model = model;
      target.label = qwenLabel("public", model);
      yield* readOpenAI(response, filter);
      return;
    }
    throw new Error(lastError);
  }

  if (target.runtime === "groq") {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${envValue("GROQ_API_KEY")}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: target.model,
        messages,
        stream: true,
        temperature: 0.2,
        max_tokens: 320,
      }),
      signal: until(25_000, parent),
    });
    if (!response.ok) throw new Error("Qwen teď neodpověděl.");
    yield* readOpenAI(response, filter);
    return;
  }

  if (target.runtime === "ollama") {
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: target.model,
        messages,
        stream: true,
        think: false,
        keep_alive: "10m",
        options: { temperature: 0.2, num_predict: 280, num_ctx: 4096 },
      }),
      signal: until(180_000, parent),
    });
    if (!response.ok) throw new Error("Lokální Qwen teď neodpověděl.");
    yield* readOllama(response, filter);
    return;
  }

  const order = [target.model, ...PREFERRED.filter((model) => model !== target.model)];
  let lastError = "Qwen přes Netlify teď neodpověděl.";
  for (const model of order) {
    let response = await postGateway(model, messages, true, parent);
    if (response.status === 400) response = await postGateway(model, messages, false, parent);
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 280);
      lastError = detail || lastError;
      if (response.status === 400 || response.status === 404) continue;
      throw new Error(lastError);
    }
    pinned = model;
    target.model = model;
    target.label = qwenLabel("netlify", model);
    yield* readOpenAI(response, filter);
    return;
  }
  throw new Error(lastError);
}
