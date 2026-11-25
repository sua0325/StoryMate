import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { LlmError } from "@/lib/llm";
import { AuthError } from "@/lib/auth";

export const fail = (message: string, status = 400, code?: string) =>
  NextResponse.json(code ? { error: message, code } : { error: message }, { status });

/** 모든 라우트 핸들러를 감싸 오류를 사용자 메시지로 변환 */
export async function guard(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AuthError) return fail(e.message, 401, "UNAUTHENTICATED");
    if (e instanceof ZodError) return fail(e.issues[0]?.message ?? "입력값이 올바르지 않습니다.");
    if (e instanceof LlmError) return fail(e.message, 502);
    console.error(e);
    return fail("서버 오류가 발생했습니다.", 500);
  }
}
export const readJson = (req: Request) => req.json().catch(() => ({}));