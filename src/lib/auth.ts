import { cache } from "react";
import type { User as AuthUser } from "@supabase/supabase-js";
import { prisma } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** 로그인이 필요한 곳에서 로그인 안 된 경우 던지는 오류. guard()가 401로 바꿔 준다. */
export class AuthError extends Error {}

/** Supabase 로그인 사용자 → 우리 DB User. 없으면 만들고, 같은 이메일의 User가 있으면 authId로 연결한다. */
export async function ensureAppUser(a: AuthUser) {
  const select = { id: true, email: true, name: true } as const;
  const linked = await prisma.user.findUnique({ where: { authId: a.id }, select });
  if (linked) return linked;

  const email = (a.email ?? "").toLowerCase();
  const name = typeof a.user_metadata?.name === "string" ? a.user_metadata.name : null;
  return prisma.user.upsert({
    where: { email },
    update: { authId: a.id },
    create: { authId: a.id, email, name },
    select,
  });
}

/**
 * 현재 로그인 사용자(우리 DB User). 로그인하지 않았으면 AuthError.
 * 모든 API·페이지가 이 함수로 소유권을 검사한다.
 * cache(): 한 번의 요청 안에서 여러 번 불려도 Supabase 확인은 1번만 한다.
 */
export const getUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser(); // Supabase 서버에 토큰 검증
  if (!data.user) throw new AuthError("로그인이 필요합니다.");
  return ensureAppUser(data.user);
});

export async function getUserId() {
  return (await getUser()).id;
}