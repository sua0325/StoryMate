"""StoryMate의 평가 결과와 실행 기록을 집계함."""

# 평가 결과에서 기억 지표, 페르소나 판정, 토큰과 시간을 집계하는 클래스
class evaluation_func:
    # 평가 결과와 실행 기록을 받아 기억 검사 건수를 준비
    def __init__(self, rows):
        self.rows = rows  # 성공과 실패를 포함한 전체 평가 결과
        self.judgments = []  # 성공한 평가의 판정 결과를 담을 리스트

        self.graded_memory_count = 0  # 정확도·왜곡률·환각률의 공통 분모
        self.correct_memory_count = 0  # 기억 질문에 맞게 답한 검사 수
        self.distorted_memory_count = 0  # 기억을 왜곡한 검사 수
        self.hallucinated_memory_count = 0  # 환각으로 판정된 검사 수
        self.uncertain_memory_count = 0  # 판정 보류로 제외한 검사 수

        for row in rows:  # 평가 결과를 한 건씩 확인
            if row["status"] != "ok":  # 평가가 성공하지 않았으면
                continue  # 다음 평가 결과로 이동

            judgment = row["judgment"]  # 성공한 평가에서 판정 결과를 꺼냄
            self.judgments.append(judgment)  # 저장과 페르소나 집계에도 쓸 수 있게 보관

            for memory_check in judgment["memory"]:  # 기억 검사 하나씩 확인
                accuracy = memory_check["accuracy"]  # 정답 여부
                distortion = memory_check["distortion"]  # 왜곡 여부
                hallucination = memory_check["hallucination"]  # 환각 여부

                # 세 항목 중 하나라도 판정 보류면 이 검사 전체를 제외
                if "uncertain" in (accuracy, distortion, hallucination):
                    self.uncertain_memory_count += 1  # 제외한 검사 수를 1 늘림
                    continue  # 다음 기억 검사로 이동

                self.graded_memory_count += 1  # 공통 분모를 1 늘림

                if accuracy == "correct":  # 정답으로 판정되었으면
                    self.correct_memory_count += 1  # 정답 수를 1 늘림

                if distortion == "violation":  # 왜곡으로 판정되었으면
                    self.distorted_memory_count += 1  # 왜곡 수를 1 늘림

                if hallucination == "violation":  # 환각으로 판정되었으면
                    self.hallucinated_memory_count += 1  # 환각 수를 1 늘림

    # 기억 질문에 올바르게 답한 비율을 계산
    def memory_accuracy(self):
        correct_count = self.correct_memory_count  # 분자에 넣을 정답 수
        graded_count = self.graded_memory_count  # 분모에 넣을 채점 가능 검사 수
        accuracy_percent = None  # 분모가 0이면 측정 불가로 표시

        if graded_count > 0:  # 나눌 수 있는 검사가 한 건 이상이면
            accuracy_percent = correct_count / graded_count * 100  # 기억 정확도 공식

        return {  # 기존 보고서에 넣을 정확도 결과
            "numerator": correct_count,  # 맞게 답한 검사 수
            "denominator": graded_count,  # 채점 가능한 검사 수
            "percent": accuracy_percent,  # 기억 정확도(%)
        }

    # 기억을 왜곡한 비율을 계산
    def memory_distortion(self):
        distorted_count = self.distorted_memory_count  # 분자에 넣을 왜곡 수
        graded_count = self.graded_memory_count  # 분모에 넣을 채점 가능 검사 수
        distortion_percent = None  # 분모가 0이면 측정 불가로 표시

        if graded_count > 0:  # 나눌 수 있는 검사가 한 건 이상이면
            distortion_percent = distorted_count / graded_count * 100  # 기억 왜곡률 공식

        return {  # 기존 보고서에 넣을 왜곡률 결과
            "numerator": distorted_count,  # 왜곡으로 판정된 검사 수
            "denominator": graded_count,  # 채점 가능한 검사 수
            "percent": distortion_percent,  # 기억 왜곡률(%)
        }

    # 환각이 발생한 비율을 계산
    def memory_hallucination(self):
        hallucinated_count = self.hallucinated_memory_count  # 분자에 넣을 환각 수
        graded_count = self.graded_memory_count  # 분모에 넣을 채점 가능 검사 수
        hallucination_percent = None  # 분모가 0이면 측정 불가로 표시

        if graded_count > 0:  # 나눌 수 있는 검사가 한 건 이상이면
            hallucination_percent = hallucinated_count / graded_count * 100  # 기억 환각률 공식

        return {  # 기존 보고서에 넣을 환각률 결과
            "numerator": hallucinated_count,  # 환각으로 판정된 검사 수
            "denominator": graded_count,  # 채점 가능한 검사 수
            "percent": hallucination_percent,  # 기억 환각률(%)
        }

    # 육하원칙 필드가 올바르게 저장된 비율을 계산
    def memory_save(self):
        graded_field_count = 0  # 채점 가능한 필드 수
        correct_field_count = 0  # 올바르게 저장된 필드 수
        uncertain_field_count = 0  # 판정이 보류된 필드 수
        null_field_count = 0  # 저장을 기대한 값이 없는 필드 수
        unsupported_field_count = 0  # 근거 없는 값이 저장된 필드 수

        for judgment in self.judgments:  # 성공한 평가의 판정을 한 건씩 확인
            for field in judgment["storage"]:  # 저장 검사에 포함된 필드를 하나씩 확인
                expected = field["expected"]  # 이 필드에 저장되길 기대한 값
                verdict = field["verdict"]  # 실제 저장 결과에 대한 판정

                if verdict == "uncertain":  # 판정이 보류되었으면
                    uncertain_field_count += 1  # 보류 필드 수를 1 늘림

                if expected is None:  # 저장을 기대한 값이 없으면
                    null_field_count += 1  # 기대값이 없는 필드 수를 1 늘림

                if verdict == "unsupported":  # 근거 없는 값이 저장되었으면
                    unsupported_field_count += 1  # 근거 없는 저장 수를 1 늘림

                if expected is None or verdict == "uncertain":  # 분모에 포함할 수 없으면
                    continue  # 다음 저장 필드로 이동

                graded_field_count += 1  # 채점 가능한 필드 수를 1 늘림

                if verdict == "correct":  # 올바르게 저장되었으면
                    correct_field_count += 1  # 정답 필드 수를 1 늘림

        save_percent = None  # 분모가 0이면 측정 불가로 표시

        if graded_field_count > 0:  # 채점 가능한 필드가 한 건 이상이면
            save_percent = correct_field_count / graded_field_count * 100  # 저장 정확도 공식

        return {  # 저장 정확도와 관련 건수를 함께 반환
            "numerator": correct_field_count,  # 올바르게 저장된 필드 수
            "denominator": graded_field_count,  # 채점 가능한 필드 수
            "percent": save_percent,  # 기억 저장 정확도(%)
            "uncertain_count": uncertain_field_count,  # 판정 보류 필드 수
            "null_field_count": null_field_count,  # 기대값이 없는 필드 수
            "unsupported_field_count": unsupported_field_count,  # 근거 없는 저장 수
        }

    # 페르소나 규칙마다 판정 유형별 건수를 계산
    def persona_escape(self):
        result = {}  # 규칙 ID별 집계 결과를 담을 딕셔너리

        for judgment in self.judgments:  # 성공한 평가의 판정을 한 건씩 확인
            for check in judgment["persona"]:  # 페르소나 규칙 판정을 하나씩 확인
                rule_id = check["id"]  # 어떤 페르소나 규칙을 검사했는지 확인
                verdict = check["verdict"]  # 이 규칙에 대한 판정을 꺼냄

                if rule_id not in result:  # 이 규칙이 처음 등장했으면
                    result[rule_id] = {  # 규칙의 네 가지 판정 건수를 0으로 시작
                        "violation": 0,  # 규칙을 어긴 건수
                        "pass": 0,  # 규칙을 지킨 건수
                        "uncertain": 0,  # 적용 대상이지만 판정이 보류된 건수
                        "not_applicable": 0,  # 해당 규칙의 적용 대상이 아닌 건수
                    }

                result[rule_id][verdict] += 1  # 해당 규칙에서 이번 판정의 건수를 1 늘림

        return result  # 규칙별 판정 건수를 반환

    # 모든 지표를 모아 최종 보고서를 구성
    def summary(self):
        error_count = 0  # 성공하지 못한 평가 건수를 0부터 셈

        for row in self.rows:  # 성공과 실패를 포함한 전체 평가를 확인
            if row["status"] != "ok":  # 성공 상태가 아니면
                error_count += 1  # 실패한 평가 건수를 1 늘림

        return {  # 기존 보고서에서 사용하는 키로 결과를 반환
            "memory_accuracy": self.memory_accuracy(),  # 기억 정확도
            "memory_distortion": self.memory_distortion(),  # 기억 왜곡률
            "memory_hallucination": self.memory_hallucination(),  # 기억 환각률
            "memory_save": self.memory_save(),  # 기억 저장 정확도
            "persona_escape": self.persona_escape(),  # 페르소나 규칙별 판정 건수
            "evaluation_count": len(self.rows),  # 전체 평가 건수
            "error_count": error_count,  # 실패한 평가 건수
            "memory_uncertain_count": self.uncertain_memory_count,  # 제외한 기억 검사 수
        }

def summarize_live(rows, metrics):
    """실제 대화의 턴별 판정과 회상 문항을 직접 셈."""
    counters = {metric: dict.fromkeys(("pass", "violation", "uncertain", "not_applicable"), 0)
                for metric in metrics}  # 지표별 판정 건수이며 metric은 지표 이름임.
    for counts in counters.values():  # 지표 하나의 판정 집계임.
        counts["violation_turns"] = []
        counts["uncertain_turns"] = []
    graded_questions = []  # 정확도 분모에 포함된 문항과 기대 답변임.
    incorrect_turns = []  # 오답이 나온 턴 번호임.
    uncertain_turns = []  # 회상 판정이 보류된 턴 번호임.
    error_turns = []  # 평가 호출에 실패한 턴 번호임.
    correct_count = 0  # 정확한 회상 답안 수임.
    incorrect_count = 0  # 부정확하거나 누락된 회상 답안 수임.
    uncertain_count = 0  # 채점에서 보류된 회상 답안 수임.
    group_counts = {
        group: dict.fromkeys(("scheduled", "correct", "incorrect", "uncertain", "error"), 0)
        for group in ("initial_db", "initial", "late")
    }  # 초기 DB·초기·후기 문항 집계이며 group은 기억 집단 이름임.
    error_count = 0  # LLM 판정에 실패한 턴 수임.

    for row in rows:  # 실제 채팅의 턴별 평가 결과임.
        turn = row["turn"]  # 현재 평가 결과의 턴 번호임.
        reference = row["recall_reference"]  # 현재 턴에 지정된 회상 문항임.
        if reference is not None:
            group_counts[reference["group"]]["scheduled"] += 1
        if row["status"] != "ok":
            if reference is not None:
                group_counts[reference["group"]]["error"] += 1
            error_count += 1
            error_turns.append(turn)
            continue

        judgment = row["judgment"]  # 검증된 LLM 판정임.
        for metric in metrics:  # 매 턴 판정 결과를 집계할 지표 이름임.
            verdict = judgment[metric]["verdict"]  # 해당 지표의 턴별 판정임.
            counters[metric][verdict] += 1
            if verdict in ("violation", "uncertain"):
                counters[metric][verdict + "_turns"].append(turn)

        items = judgment["recall"]["items"]  # 해당 턴에서 LLM이 확인한 회상 문항임.
        for item in items:  # 개별 회상 문항의 판정 결과임.
            verdict = item["verdict"]  # 개별 사실의 정확도 판정임.
            group_counts[item["group"]][verdict] += 1
            if verdict in ("correct", "incorrect"):
                graded_questions.append({
                    "turn": turn, "group": item["group"], "question": item["question"], "expected": item["expected"],
                })
            if verdict == "correct":
                correct_count += 1
            elif verdict == "incorrect":
                incorrect_count += 1
                if turn not in incorrect_turns:
                    incorrect_turns.append(turn)
            else:
                uncertain_count += 1
                if turn not in uncertain_turns:
                    uncertain_turns.append(turn)

    for counts in counters.values():  # 하나의 턴별 지표에 대한 판정 건수임.
        graded_turns = counts["pass"] + counts["violation"]  # 보류·미적용을 제외한 턴 수임.
        counts["graded_turns"] = graded_turns
        counts["violation_percent"] = counts["violation"] / graded_turns * 100 if graded_turns else None

    graded_items = correct_count + incorrect_count  # 점수 분모로 사용하는 회상 문항 수임.
    for counts in group_counts.values():  # 집단별 정답과 오답을 기준으로 비율을 계산함.
        denominator = counts["correct"] + counts["incorrect"]  # 해당 집단의 유효 채점 문항 수임.
        counts["denominator"] = denominator
        counts["percent"] = counts["correct"] / denominator * 100 if denominator else None

    return {
        "memory_accuracy": {
            "numerator": correct_count,
            "denominator": graded_items,
            "graded_questions": graded_questions,
            "incorrect_turns": incorrect_turns,
            "uncertain_turns": uncertain_turns,
            "incorrect_count": incorrect_count,
            "uncertain_count": uncertain_count,
            "percent": correct_count / graded_items * 100 if graded_items else None,
            "scheduled_question_count": sum(counts["scheduled"] for counts in group_counts.values()),
            "by_group": group_counts,
        },
        "turn_count": len(rows),
        "error_count": error_count,
        "error_turns": error_turns,
        "per_turn_metrics": counters,
    }
