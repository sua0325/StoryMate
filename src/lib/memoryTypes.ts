export type Memory = {
  id: string;
  turn: number;
  who: string;
  time: string;
  place: string;
  what: string;
  why: string;
  how: string;
  isMajor: boolean;
  eventTitle: string;
  eventDesc: string;
};

export const MEM_FIELDS = [
  ["who", "누가"],
  ["time", "언제"],
  ["place", "어디서"],
  ["what", "무엇을"],
  ["why", "왜"],
  ["how", "어떻게"],
] as const;
