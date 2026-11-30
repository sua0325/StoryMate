// 로그아웃: Supabase 세션을 종료하고 세션 쿠키를 지운다.
import { NextResponse } from "next/server";
import { guard, fail } from "@/lib/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const POST = () =>
  guard(async () => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("[logout]", error.code, error.message);
      return fail("로그아웃에 실패했습니다. 다시 시도해 주세요.", 500, "LOGOUT_FAILED");
    }
    return NextResponse.json({ ok: true });
  });
  