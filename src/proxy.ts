// 모든 요청 전에 실행된다(Next.js 16의 proxy, 이전 이름 middleware).
// 1) Supabase 세션 토큰을 갱신해 로그인 상태를 유지하고
// 2) 로그인하지 않은 사용자가 페이지에 들어오면 /login으로 보낸다. (API는 각 API가 401을 반환)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { localDevelopmentAuth } from "@/lib/authConfig";

const AUTH_PAGES = ["/login", "/signup"];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isAuthEndpoint = pathname.startsWith("/api/auth/") || pathname === "/auth/callback";
  const isAuthPage = AUTH_PAGES.includes(pathname);
  const isApi = pathname.startsWith("/api/");
  if (localDevelopmentAuth()) {
    if (isAuthEndpoint) return new NextResponse(null, { status: 404 });
    if (isAuthPage) return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.next();
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return new NextResponse("Supabase Auth 환경 변수를 설정해 주세요.", { status: 503 });
  if (isAuthEndpoint) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    url,
    key,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  // 이 호출이 만료된 토큰을 갱신한다(지우면 일정 시간 뒤 로그아웃되는 문제 발생)
  const { data } = await supabase.auth.getUser();
  const loggedIn = Boolean(data.user);

  // 리다이렉트할 때도 갱신된 쿠키를 잃지 않도록 옮겨 담는다
  const redirectTo = (url: URL) => {
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!loggedIn && !isAuthPage && !isApi) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return redirectTo(url);
  }
  if (loggedIn && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirectTo(url);
  }
  return response;
}

// 정적 파일(이미지, 아이콘, Next 내부 파일)에는 실행하지 않는다
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};