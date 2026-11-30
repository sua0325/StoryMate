// 로그인: Supabase에 이메일/비밀번호를 확인받고, 성공하면 세션 쿠키가 저장된다.
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard, readJson, fail } from "@/lib/api";
import { DEV_EMAIL, ensureAppUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const LoginInput = z.object({
  email: z.string().trim().toLowerCase().email("올바른 이메일 주소를 입력하세요."),
  password: z.string().min(1, "비밀번호를 입력하세요.").max(72, "비밀번호가 너무 깁니다."),
});

export const POST = (req: Request) =>
  guard(async () => {
    const b = LoginInput.parse(await readJson(req));
    if (b.email === DEV_EMAIL) return fail("이메일 또는 비밀번호가 올바르지 않습니다.", 401, "INVALID_CREDENTIALS");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: b.email, password: b.password });

    if (error) {
      // 이메일이 없는지 비밀번호가 틀렸는지 구분하지 않는다(가입 여부를 알려 주지 않기 위해)
      if (error.code === "invalid_credentials")
        return fail("이메일 또는 비밀번호가 올바르지 않습니다.", 401, "INVALID_CREDENTIALS");
      if (error.code === "email_not_confirmed")
        return fail("이메일 인증을 완료한 뒤 로그인해 주세요.", 403, "EMAIL_NOT_CONFIRMED");
      if (error.status === 429)
        return fail("로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429, "RATE_LIMITED");
      console.error("[login]", error.code, error.message);
      return fail("로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.", 400, "LOGIN_FAILED");
    }

    const user = await ensureAppUser(data.user);
    return NextResponse.json({ user }); // 토큰은 응답에 넣지 않는다(쿠키로만 전달)
  });