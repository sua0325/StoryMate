export const MAX_MANUAL_MEMORY = 150;

export type EventStatus = "occurred" | "scheduled" | "uncertain";

export type Memory = {
  id: string;
  turn: number;
  text: string;
  origin: "manual" | "auto";
  isMajor: boolean;
  createdStoryDay: number | null;
  eventStoryDay: number | null;
  originalTimeExpression: string | null;
  eventStatus: EventStatus | null;
};

export type RetrievalMetrics = {
  seconds: number;
  embeddingCalls: number;
  planningCalls: number;
  queryCount: number;
  retrievedCount: number;
  contextCharacters: number;
  status: "empty" | "vector" | "lexical";
};