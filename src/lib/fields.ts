export const GENRES = ["로맨스", "판타지", "현대물", "미스터리", "스릴러", "학원물", "SF", "일상", "기타"] as const;

export type FieldDef = { key: string; label: string; ph?: string; rows?: number };

export const PROFILE_FIELDS: FieldDef[] = [
  { key: "identity", label: "성별 / 정체성", ph: "예: 여성, 인간이 아닌 존재 등 자유롭게", rows: 1 },
  { key: "age", label: "나이 / 연령대", ph: "예: 20대 중반", rows: 1 },
  { key: "appearance", label: "외모", rows: 2 },
  { key: "personality", label: "성격", rows: 3 },
  { key: "speechStyle", label: "말투 및 대화 스타일", ph: "예: 부드러운 존댓말, 말끝을 흐림. 대사 예시를 적으면 더 잘 반영됩니다.", rows: 3 },
  { key: "background", label: "배경 이야기", rows: 3 },
  { key: "relationship", label: "사용자와 캐릭터의 관계", rows: 2 },
  { key: "worldview", label: "세계관", rows: 3 },
  { key: "goals", label: "목표와 동기", rows: 2 },
  { key: "knows", label: "캐릭터가 알고 있는 사실", rows: 2 },
  { key: "doesNotKnow", label: "캐릭터가 모르는 사실", rows: 2 },
  { key: "mood", label: "대화 분위기", ph: "예: 잔잔하고 따뜻함", rows: 1 },
  { key: "rules", label: "AI 연기 지침", ph: "예: 지문은 *별표*로 감싼다. 사용자의 행동을 대신 쓰지 않는다.", rows: 3 },
];
export const PROFILE_KEYS = PROFILE_FIELDS.map((f) => f.key);
