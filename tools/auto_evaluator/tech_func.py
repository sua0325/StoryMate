"""StoryMate의 저장량과 API 계측 지표를 집계함."""

from math import fsum, isfinite

from memory_efficiency import summarize_memory_efficiency


class tech_func:
    def __init__(self, db_usage, rows, judge_calls):
        self.db_usage = db_usage  # DB가 측정한 대상 채팅방의 저장량임.
        self.generation = [row["generation"] for row in rows]  # 평가 범위의 생성 계측이며 row는 턴 결과임.
        self.memory = [row["memory_efficiency"] for row in rows if row.get("memory_efficiency")]
        self.judge = judge_calls  # 재시도를 포함한 판정 호출 기록임.

    @staticmethod
    def generation_metrics(message):
        # DB에 저장된 답변의 토큰·비용과 지연 시간임.
        return {"usage": message.get("generationUsage"), "seconds": message.get("generationSeconds")}

    @staticmethod
    def _number(value):
        return type(value) in (int, float) and isfinite(value) and value >= 0

    @staticmethod
    def _tokens(calls):
        keys = ("prompt_tokens", "completion_tokens", "total_tokens")  # 합산할 토큰 유형임.
        totals = dict.fromkeys(keys, 0)  # 유형별 토큰 합계임.
        measured = 0  # 세 토큰 값이 모두 기록된 호출 수임.
        for call in calls:  # 하나의 생성 또는 판정 기록임.
            usage = call.get("usage")  # API가 반환한 사용량임.
            if isinstance(usage, dict) and all(type(usage.get(key)) is int and usage[key] >= 0 for key in keys):
                measured += 1
                for key in keys:  # 사용량을 더할 토큰 유형임.
                    totals[key] += usage[key]
        return {"measured_calls": measured, "missing_calls": len(calls) - measured,
                "complete": measured > 0 and measured == len(calls), "tokens": totals if measured else None}

    def _latency(self, calls):
        times = []  # 초 단위로 기록된 유효한 지연시간임.
        for call in calls:  # 하나의 호출 기록임.
            seconds = call.get("seconds")  # 이 요청에 걸린 시간임.
            if self._number(seconds):
                times.append(seconds)
        total = fsum(times) if times else None  # 측정된 지연시간의 합계임.
        return {"count": len(times), "mean_seconds": total / len(times) if times else None, "total_seconds": total}

    def _cost(self, amounts):
        measured = [amount for amount in amounts if self._number(amount)]  # 공급자가 보고한 USD 금액임.
        return {"measured_calls": len(measured), "missing_calls": len(amounts) - len(measured),
                "total_usd": fsum(measured) if measured else None}

    def api_calls(self):
        observed = sum(
            self._number(call.get("seconds")) or isinstance(call.get("usage"), dict) for call in self.generation
        )  # 시간이나 토큰 기록으로 직접 확인된 생성 호출 수임.
        failed = sum("error" in call for call in self.judge)  # 요청 또는 판정 검증에 실패한 시도 수임.
        return {
            "generation": {"saved_responses": len(self.generation), "observed_calls": observed,
                           "responses_without_telemetry": len(self.generation) - observed},
            "judge": {"attempts": len(self.judge), "valid_judgments": len(self.judge) - failed,
                      "failed_attempts": failed},
        }

    def summary(self):
        generation_costs = [(call.get("usage") or {}).get("cost_usd") for call in self.generation]  # 답변에 저장된 비용임.
        judge_costs = [call.get("cost_usd") for call in self.judge]  # 시도별 판정 비용임.
        return {
            "db_usage": self.db_usage,
            "memory_efficiency": summarize_memory_efficiency(self.memory),
            "api_calls": self.api_calls(),
            "api_cost": {"generation": self._cost(generation_costs), "judge": self._cost(judge_costs)},
            "token_usage": {"generation": self._tokens(self.generation), "judge": self._tokens(self.judge)},
            "latency_time": {"generation": self._latency(self.generation), "judge": self._latency(self.judge)},
        }
