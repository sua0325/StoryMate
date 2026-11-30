# StoryMate

이 폴더는 이전 StoryMate_v2를 이어서 사용합니다. 이전 StoryMate는 StoryMate_v0 폴더에 보관합니다.

한국어 캐릭터 롤플레이에 SimpleMem의 기억 압축, 관련 기억 통합, 질의 의도에 따른 적응형 검색을 적용한 실험용 버전입니다. 원본과 같은 캐릭터·세계관·플롯 설정 구조와 답변 생성 경로를 사용합니다.

- 자동 기억은 독립적으로 읽을 수 있는 줄글로 저장합니다. 중복되거나 직접 이어지는 자동 기억만 통합 대상으로 삼습니다.
- 직접 추가한 기억은 100~150자 정도의 줄글을 권장합니다. 직접 추가하거나 수정한 기록은 자동 통합의 대상에서 제외됩니다.
- 답변 생성 전 pgvector 유사도와 키워드 일치를 이용해 관련 기억을 고릅니다. 복합 질의에는 검색어와 검색 범위를 별도로 계획합니다.

Supabase 접속 및 실행은 [SETUP.md](SETUP.md), 품질·기술 평가는 [자동 평가기 안내](tools/auto_evaluator/README.md)를 참고하세요.

[SimpleMem 논문](https://proceedings.mlr.press/v306/liu26dx.html) · [공식 구현](https://github.com/aiming-lab/SimpleMem)
