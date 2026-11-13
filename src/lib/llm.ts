// LLM 호출 모듈 (서버 전용). 제공업체: gemini | anthropic | openai-compatible
export type ChatMsg = { role: "user" | "assistant"; content: string };
export class LlmError extends Error {}

export const llmConfigured = () => Boolean(process.env.LLM_API_KEY?.trim());

function cfg() {
  const key = process.env.LLM_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!key) throw new LlmError("LLM_API_KEY가 설정되지 않았습니다. .env를 확인하고 개발 서버를 다시 시작하세요.");
  return {
    key,
    provider: (process.env.LLM_PROVIDER ?? "anthropic").trim(),
    model: (process.env.LLM_MODEL || "claude-sonnet-5-5").trim().replace(/^models\//, ""),
    base: (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").trim().replace(/\/+$/, ""),
  };
}

type Opts = { signal?: AbortSignal; maxTokens?: number; temperature?: number };

/* eslint-disable @typescript-eslint/no-explicit-any */
function build(c: ReturnType<typeof cfg>, system: string, messages: ChatMsg[], maxTokens: number, temperature: number) {
  if (c.provider === "gemini") {
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${c.model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(c.key)}`,
      headers: { "content-type": "application/json", "x-goog-api-key": c.key } as Record<string, string>,
      body: {
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: maxTokens, temperature },
      },
      pick: (j: any): string =>
        (j.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? "").join(""),
    };
  }
  if (c.provider === "anthropic") {
    return {
      url: "https://api.anthropic.com/v1/messages",
      headers: { "content-type": "application/json", "x-api-key": c.key, "anthropic-version": "2023-06-01" } as Record<string, string>,
      body: { model: c.model, max_tokens: maxTokens, temperature, stream: true, system, messages },
      pick: (j: any): string => (j.type === "content_block_delta" ? j.delta?.text ?? "" : ""),
    };
  }
  return {
    url: `${c.base}/chat/completions`,
    headers: { "content-type": "application/json", authorization: `Bearer ${c.key}` } as Record<string, string>,
    body: { model: c.model, max_tokens: maxTokens, temperature, stream: true, messages: [{ role: "system", content: system }, ...messages] },
    pick: (j: any): string => j.choices?.[0]?.delta?.content ?? "",
  };
}

export async function* streamChat(system: string, messages: ChatMsg[], opts: Opts = {}): AsyncGenerator<string> {
  const c = cfg();
  const r = build(c, system, messages, opts.maxTokens ?? 4096, opts.temperature ?? 0.9);

  let res: Response;
  try {
    res = await fetch(r.url, { method: "POST", signal: opts.signal, headers: r.headers, body: JSON.stringify(r.body) });
  } catch {
    if (opts.signal?.aborted) throw new LlmError("요청이 취소되었습니다.");
    throw new LlmError("AI 서버에 연결하지 못했습니다. 네트워크를 확인하세요.");
  }
  if (!res.ok || !res.body) {
    const detail = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 300);
    throw new LlmError(`AI 요청 실패 (${res.status}) ${detail}`);
  }

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const d = line.slice(5).trim();
      if (!d || d === "[DONE]") continue;
      try {
        const t = r.pick(JSON.parse(d));
        if (t) yield t;
      } catch {
        /* 불완전한 청크는 무시 */
      }
    }
  }
}

/** 구조화 JSON 생성 (캐릭터/플롯/설정집 초안, 5W1H 정리용) */
export async function generateJson(system: string, prompt: string): Promise<unknown> {
  let out = "";
  const sys = system + "\n\n반드시 JSON 객체 하나만 출력하세요. 설명, 코드블록, 주석은 금지입니다.";
  for await (const t of streamChat(sys, [{ role: "user", content: prompt }], { maxTokens: 8192, temperature: 0.8 })) out += t;
  const s = out.indexOf("{");
  const e = out.lastIndexOf("}");
  if (s < 0 || e <= s) throw new LlmError("AI가 올바른 결과를 만들지 못했습니다. 다시 시도해 주세요.");
  try {
    return JSON.parse(out.slice(s, e + 1));
  } catch {
    throw new LlmError("AI 결과를 해석하지 못했습니다. 다시 시도해 주세요.");
  }
}
