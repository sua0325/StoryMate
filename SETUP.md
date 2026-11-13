# StoryMate 실행 방법 (처음 한 번)

> 주의: 다른 사람의 `.env`(API 키, DB 비밀번호)를 받아서 쓰지 마세요. 각자 본인 것을 만들어야 합니다.

## 1. 압축 풀기
이 zip을 프로젝트 폴더(`create-next-app`으로 만든 폴더)에 **덮어쓰기**로 풉니다.
`src` 폴더, `prisma` 폴더, `next.config.ts`, `postcss.config.mjs`가 들어갑니다.

## 2. 패키지 설치 (프로젝트 폴더의 터미널에서)
    npm install
    npm install @prisma/client@6 zod
    npm install -D prisma@6 @tailwindcss/postcss

## 3. 본인 DB 만들기 (Supabase, 무료)
1. supabase.com 에서 새 프로젝트 생성
2. 위쪽 Connect > Session pooler 주소 복사 (포트 5432)

## 4. 본인 AI 키 만들기
aistudio.google.com 의 API 키 메뉴에서 새 프로젝트로 키 생성

## 5. .env 파일 만들기
`.env.example`을 복사해 `.env`로 이름을 바꾸고 값을 채웁니다.

## 6. DB 테이블 만들기
    npx prisma db push

## 7. 실행
    npm run dev
브라우저에서 http://localhost:3000 을 엽니다. (주소창은 localhost로)

## 문제가 생기면
- 기본 Next.js 화면이 뜨면: 1번 덮어쓰기가 안 된 것입니다. `src/app/page.tsx`가 새 파일인지 확인하세요.
- 화면 스타일이 깨지면: `npm install -D @tailwindcss/postcss` 후 서버 재시작
- DB 오류가 나면: Supabase 프로젝트가 일시정지됐는지(Resume project) 확인
