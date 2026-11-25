// 회원가입: Supabase Auth에 계정을 만들고, 우리 DB의 User와 authId로 연결한다.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { guard, readJson, fail } from "@/lib/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const SignupInput = z.object({
  name: z.string().trim().min(1, "이름을 입력하세요.").max(30, "이름은 30자 이내로 입력하세요."),
  email: z.string().trim().toLowerCase().email("올바른 이메일 주소를 입력하세요."),
  password: z.string().min(8, "비밀번호는 8자 이상이어야 합니다.").max(72, "비밀번호는 72자 이내로 입력하세요."),
});

export const POST = (req: Request) =>
  guard(async () => {
    // 1) 입력 검증 (실패하면 guard가 400 + 한국어 메시지로 바꿔 준다)
    const b = SignupInput.parse(await readJson(req));

    // 2) Supabase Auth에 계정 생성 (비밀번호는 Supabase가 해싱해 저장, 우리 DB에는 저장하지 않음)
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email: b.email,
      password: b.password,
      options: { data: { name: b.name } },
    });

    if (error) {
      if (error.code === "user_already_exists" || error.code === "email_exists")
        return fail("이미 가입된 이메일입니다.", 409, "EMAIL_TAKEN");
      if (error.code === "weak_password")
        return fail("비밀번호가 너무 약합니다. 더 길거나 복잡하게 만들어 주세요.", 400, "WEAK_PASSWORD");
      if (error.code === "email_address_invalid")
        return fail("사용할 수 없는 이메일 주소입니다.", 400, "INVALID_EMAIL");
      if (error.status === 429)
        return fail("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429, "RATE_LIMITED");
      console.error("[signup]", error.code, error.message); // 원인은 서버 로그에만 남긴다
      return fail("회원가입에 실패했습니다. 잠시 후 다시 시도해 주세요.", 400, "SIGNUP_FAILED");
    }
    if (!data.user) return fail("회원가입에 실패했습니다.", 500, "SIGNUP_FAILED");

    // 3) 우리 DB의 User와 연결 (이미 같은 이메일의 User가 있으면 authId만 연결)
    const user = await prisma.user.upsert({
      where: { email: b.email },
      update: { authId: data.user.id, name: b.name },
      create: { authId: data.user.id, email: b.email, name: b.name },
      select: { id: true, email: true, name: true }, // 응답에는 필요한 값만
    });

    // Confirm email이 꺼져 있으면 data.session이 있어 바로 로그인 상태(쿠키 저장)가 된다
    return NextResponse.json({ user, needsEmailConfirm: !data.session }, { status: 201 });
  });