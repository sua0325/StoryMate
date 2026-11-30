import { LlmError } from "@/lib/llm";

export const embeddingModel = process.env.MEMORY_EMBEDDING_MODEL?.trim() || "openai/text-embedding-3-small";

export async function embedMemory(text: string, signal?: AbortSignal): Promise<string> {
  const key = process.env.MEMORY_EMBEDDING_API_KEY?.trim();
  if (!key) throw new LlmError("기억 임베딩 API 키를 설정하세요.");
  const base = process.env.MEMORY_EMBEDDING_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
  const requestSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000);
  const timeout = () => new LlmError("기억 임베딩 요청 시간이 초과됐습니다. 잠시 후 다시 시도해 주세요.");
  const response = await fetch(base.replace(/\/+$/, "") + "/embeddings", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + key },
    body: JSON.stringify({ model: embeddingModel, input: text }),
    signal: requestSignal,
  }).catch(() => {
    if (requestSignal.reason?.name === "TimeoutError") throw timeout();
    throw new LlmError("임베딩 서버에 연결하지 못했습니다.");
  });
  if (!response.ok) throw new LlmError("기억 임베딩 요청 실패 (" + response.status + ")");
  const result = await response.json().catch(() => {
    if (requestSignal.reason?.name === "TimeoutError") throw timeout();
    throw new LlmError("기억 임베딩 응답을 읽지 못했습니다.");
  });
  const vector: unknown = result.data?.[0]?.embedding;
  if (!Array.isArray(vector) || vector.length !== 1536 ||
    !vector.every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 3.4e38) ||
    !vector.some((n) => Math.abs(n) > 1e-30)) {
    throw new LlmError("임베딩 모델이 유효한 1536차원 벡터를 반환하지 않았습니다.");
  }
  return JSON.stringify(vector);
}
