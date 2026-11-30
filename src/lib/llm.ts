// LLM 호출 모듈 (서버 전용). 제공업체: gemini | anthropic | openai-compatible
export type ChatMsg = { role: "user" | "assistant"; content: string };
export class LlmError extends Error {}

class EmptyLlmResponse extends LlmError {
  constructor(message: string, readonly finishReason: string) {
    super(message);
  }
}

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

export type TokenUsage = { prompt_tokens: number; completion_tokens: number; total_tokens: number; cost_usd?: number };
type Opts = {
  signal?: AbortSignal;
  maxTokens?: number;
  temperature?: number;
  onUsage?: (usage: TokenUsage) => void;
};

function tokenUsage(prompt: number, completion: number, total = prompt + completion): TokenUsage | undefined {
  return [prompt, completion, total].every((value) => Number.isSafeInteger(value) && value >= 0)
    ? { prompt_tokens: prompt, completion_tokens: completion, total_tokens: total }
    : undefined;
}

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

  // 지원하는 OpenAI 호환 서버에만 스트림의 최종 사용량 이벤트를 요청함.
  const isOpenRouter = c.base === "https://openrouter.ai/api/v1" || c.base === "https://eu.openrouter.ai/api/v1";
  const includeUsage = opts.onUsage && c.provider !== "gemini" && c.provider !== "anthropic"
    && (process.env.LLM_STREAM_INCLUDE_USAGE === "true" || c.base === "https://api.openai.com/v1"
      || isOpenRouter);
  const body = includeUsage ? { ...r.body, stream_options: { include_usage: true } } : r.body;

  let res: Response;
  try {
    res = await fetch(r.url, { method: "POST", signal: opts.signal, headers: r.headers, body: JSON.stringify(body) });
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
  let hasText = false;
  let invalidEvents = 0;
  let finishReason = "";
  let usage: TokenUsage | undefined; // 최종 이벤트까지 수집한 공급자 사용량임.
  let anthropicInput: number | undefined; // 캐시 사용량을 포함한 Claude 입력 토큰임.
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buf += done ? dec.decode() : dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = done ? "" : lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;

        let event;
        try {
          event = JSON.parse(data);
        } catch {
          invalidEvents++;
          continue;
        }
        if (!event || typeof event !== "object") {
          invalidEvents++;
          continue;
        }
        if (event.error || event.type === "error") {
          throw new LlmError("AI 응답 스트림에서 제공업체 오류가 반환되었습니다.");
        }
        if (opts.onUsage) {
          if (c.provider === "anthropic") {
            if (event.type === "message_start" && Number.isSafeInteger(event.message?.usage?.input_tokens)) {
              const input = event.message.usage; // 최초 이벤트의 입력과 캐시 토큰임.
              anthropicInput = input.input_tokens + (input.cache_creation_input_tokens ?? 0)
                + (input.cache_read_input_tokens ?? 0);
            }
            if (event.type === "message_delta" && anthropicInput !== undefined) {
              usage = tokenUsage(anthropicInput, event.usage?.output_tokens) ?? usage;
            }
          } else if (c.provider === "gemini") {
            const metadata = event.usageMetadata; // Gemini가 보고한 누적 사용량임.
            if (metadata && Number.isSafeInteger(metadata.totalTokenCount)) {
              usage = tokenUsage(metadata.promptTokenCount, metadata.totalTokenCount - metadata.promptTokenCount,
                metadata.totalTokenCount) ?? usage;
            }
          } else if (event.usage) {
            const tokens = tokenUsage(event.usage.prompt_tokens, event.usage.completion_tokens, event.usage.total_tokens);
            const cost = event.usage.cost; // OpenRouter가 보고한 요청 비용이며 단위는 USD임.
            if (tokens) {
              const costUsd = isOpenRouter && typeof cost === "number" && Number.isFinite(cost) && cost >= 0
                ? cost : usage?.cost_usd;
              usage = costUsd === undefined ? tokens : { ...tokens, cost_usd: costUsd };
            }
          }
        }
        const reason = event.choices?.[0]?.finish_reason ?? event.candidates?.[0]?.finishReason
          ?? event.promptFeedback?.blockReason ?? event.delta?.stop_reason;
        if (typeof reason === "string" && /^[a-z0-9_-]{1,60}$/i.test(reason)) finishReason = reason;

        const text = r.pick(event);
        if (typeof text !== "string" || !text) continue;
        if (text.trim()) hasText = true;
        yield text;
      }
      if (done) break;
    }
  } finally {
    reader.releaseLock();
  }
  if (!hasText) {
    const contentType = res.headers.get("content-type")?.split(";")[0] ?? "unknown";
    throw new EmptyLlmResponse(
      `AI 응답에 표시할 텍스트가 없습니다 (HTTP ${res.status}, 형식 ${contentType}, ` +
      `종료 사유 ${finishReason || "없음"}, 해석 실패 이벤트 ${invalidEvents}개).`,
      finishReason,
    );
  }
  if (usage) opts.onUsage?.(usage);
}

/** 구조화 JSON 생성 (캐릭터/플롯/설정집 초안 및 기억 압축용) */
export async function generateJson(system: string, prompt: string, opts: Opts = {}): Promise<unknown> {
  let out = "";
  const sys = system + "\n\n반드시 JSON 객체 하나만 출력하세요. 설명, 코드블록, 주석은 금지입니다.";
  for await (const t of streamChat(sys, [{ role: "user", content: prompt }], { maxTokens: 8192, temperature: 0.8, ...opts })) out += t;
  const s = out.indexOf("{");
  const e = out.lastIndexOf("}");
  if (s < 0 || e <= s) throw new LlmError("AI가 올바른 결과를 만들지 못했습니다. 다시 시도해 주세요.");
  try {
    return JSON.parse(out.slice(s, e + 1));
  } catch {
    throw new LlmError("AI 결과를 해석하지 못했습니다. 다시 시도해 주세요.");
  }
}


export async function generateMemoryJson(system: string, prompt: string, onRetry: () => void): Promise<unknown> {
  const attempt = () => generateJson(system, prompt, { temperature: 0.2, maxTokens: 8192 });

  try {
    return await attempt();
  } catch (error) {
    const retryableReasons = ["", "stop", "length", "max_tokens"];
    if (!(error instanceof EmptyLlmResponse) || !retryableReasons.includes(error.finishReason.toLowerCase())) {
      throw error;
    }
    onRetry();
    return attempt();
  }
}
