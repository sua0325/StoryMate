# StoryMate 실행

1. 기존 실험과 분리할 새 Supabase 프로젝트를 만들고 Connect에서 Session pooler 주소를 복사합니다. 연결 문자열의 쿼리 매개변수에 `schema=storymate_db`를 추가합니다.
2. `.env.example`을 `.env`로 복사하고 `STORYMATE_V2_DATABASE_URL`, 원본 모델 공급자의 API 키, 임베딩용 OpenRouter 키, `AUTH_SECRET`을 채웁니다.
3. 프로젝트 폴더에서 아래 명령을 실행합니다.

```powershell
npm ci
npx prisma migrate deploy
npx prisma generate
npm run dev -- --port 3000
```

마이그레이션은 pgvector와 `storymate_db` 스키마를 초기화합니다. 앱과 평가기는 이 스키마를 사용합니다. 기존 프로젝트의 비밀값이나 DB 레코드는 초기화 과정에서 복사되지 않습니다. 원본 실험과 동일한 캐릭터·세계관·플롯으로 비교하려면 해당 설정을 v2의 대화에 입력하세요.

[브라우저에서 StoryMate 열기](http://localhost:3000)

## Supabase 로그인

- 기존 .env에 같은 Supabase 프로젝트의 NEXT_PUBLIC_SUPABASE_URL 및 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY를 추가합니다.
- 이메일 확인을 사용한다면 Supabase Auth의 URL 설정에서 앱의 Site URL과 앱 주소의 /auth/callback을 Redirect URLs에 등록합니다. 로컬 예시는 http://localhost:3000/auth/callback 입니다.
- 기존 v2 DB에는 npm exec prisma migrate deploy로 authId 열을 추가합니다. 기존 v2 레코드의 ID와 소유권은 유지됩니다.
- 기존 개발 계정 dev@storymate.local의 대화를 열려면 신뢰할 수 있는 로컬 환경에서만 .env의 STORYMATE_LOCAL_DEV_AUTH=1로 설정하고 npm run dev를 실행하세요. 이 모드에서 작업한 기록은 개발 계정으로 저장됩니다. 실계정 로그인은 기본 설정 0을 사용합니다.

## 기존 storymate_v2 데이터베이스의 스키마 이름 변경

기존 설치를 업그레이드할 때는 앱과 평가기를 멈추고, 이전 버전의 마이그레이션을 기존 URL로 먼저 적용합니다. 인증 마이그레이션(20261130000000_supabase_auth)까지 완료되어야 합니다.

대상 storymate_db 스키마가 없는지 확인한 뒤 DB에서 ALTER SCHEMA "storymate_v2" RENAME TO "storymate_db"를 실행합니다. 기존 테이블, 인덱스, 데이터, Prisma 마이그레이션 이력이 함께 이동합니다.

그다음 .env 연결 문자열의 schema 값을 storymate_db로 바꾸고, 새 코드에서 npm exec prisma migrate deploy 및 npm exec prisma generate를 실행합니다. 새 DB에서 처음 설치하는 경우에는 위의 일반 설치 절차를 사용합니다.
