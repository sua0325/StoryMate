"""실제 대화 평가 경로에서 회상 질문 판별과 DB 기억의 시점 제한을 검증함."""

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from live_evaluation import METRICS, chat_turns, judgment_payload, run_live, run_tech, validate_answer_key


def message(identifier, role, minute):
    return {"id": identifier, "role": role, "content": identifier,
            "createdAt": (datetime(2026, 1, 1, tzinfo=timezone.utc) + timedelta(minutes=minute)).isoformat()}


def memory(identifier, created, updated, assistant_id=None):
    return {"id": identifier, "createdAt": f"2026-01-01T00:{created:02}:00.000Z",
            "updatedAt": f"2026-01-01T00:{updated:02}:00.000Z", "messageId": assistant_id}


class MockJudge:
    def ask(self, payload, rubric):
        judgment = {metric: {"verdict": "pass", "reason": "원문과 일치함."}
                    for metric in METRICS}  # 매 턴 검사에 반환하는 판정임.
        reference = payload["recall_reference"]  # 모의 심판이 받은 지정 문항임.
        items = []  # 지정 문항이 있을 때만 판정을 반환함.
        if reference:
            verdict = {54: "incorrect", 67: "uncertain"}.get(payload["turn"], "correct")  # 집계 검증값임.
            items.append({"verdict": verdict, "reason": "정답표와 대조함.", "expected": "심판의 임의 답"})
        judgment["recall"] = {"items": items, "reason": "지정 문항을 확인함."}
        return {"raw": json.dumps(judgment), "seconds": 0.5, "cost_usd": 0.001,
                "usage": {"prompt_tokens": 10, "completion_tokens": 4, "total_tokens": 14}}


class LiveEvaluationTests(unittest.TestCase):
    def setUp(self):
        messages = [message("greeting", "assistant", 0)]  # 최초 캐릭터 인사를 포함한 DB 메시지임.
        for turn in range(1, 72):  # 종료 후 대화까지 포함한 테스트임.
            messages.extend([message(f"u{turn}", "user", turn * 3),
                             message(f"a{turn}", "assistant", turn * 3 + 1)])
        messages[1]["content"] = "전에 무슨 일이 있었지?"
        messages[5]["content"] = "전에 우리가 정한 약속이 뭐였지?"
        messages[9]["content"] = "전에 우리가 정한 약속이 뭐였지?"
        messages[6]["generationUsage"] = {"prompt_tokens": 30, "completion_tokens": 12, "total_tokens": 42, "cost_usd": 0.0}
        messages[6]["generationSeconds"] = 1.75
        messages[8]["generationSeconds"] = 2.25
        messages.append(message("pending", "user", 220))
        self.answer_key = {
            "initial_db": [
                {"db_memory": "사전 저장 내용", "question": f"DB 질문 {index}", "expected": f"DB 정답 {index}"}
                for index in range(4)
            ],
            **{
                group: [{"provided_turn": turn, "user_chat": "기억 내용",
                         "question": f"{group} 질문 {turn}", "expected": f"{group} 정답 {turn}"}
                        for turn in given_turns]
                for group, given_turns in (("initial", [1, 5, 10]), ("late", [30, 35, 40]))
            },
        }  # 초기 DB 4개와 대화에서 제공한 초기·후기 기억 3개씩의 정답표임.
        self.snapshot = {  # 기존 기억, 수정된 기억, 현재 답변에서 추출된 기억을 포함한 원본임.
            "messages": messages,
            "memories": [memory("earlier", 5, 5), memory("edited", 5, 17), memory("current", 17, 17, "a5")],
            "character": {"name": "하린", "profile": {}}, "user": {"name": None},
            "plot": None, "world": None, "plotRole": None,
        }

    def test_turns_only_receive_past_evidence(self):
        turns, unmatched = chat_turns(self.snapshot["messages"])  # 회상 평가 대상 턴과 제외 메시지임.
        self.assertEqual(unmatched, ["greeting", "pending"])
        payload = judgment_payload(self.snapshot, turns[4])  # 미래 메시지·기억을 받을 수 없는 5턴 입력임.
        self.assertIsNone(payload["recall_reference"])
        self.assertEqual(payload["history_before_user"][-1]["id"], "a4")
        self.assertEqual([entry["id"] for entry in payload["memories_before_turn"]], ["earlier"])
        self.assertEqual(payload["possibly_edited_memory_count"], 1)

    def test_three_outputs_and_direct_counts(self):
        with tempfile.TemporaryDirectory() as directory:  # 평가 파일을 보관할 임시 테스트 경로임.
            output = Path(directory) / "test_하린"  # 출력 형식과 같은 테스트 폴더임.
            result = run_live(self.snapshot, MockJudge(), output, self.answer_key)  # 모의 판정 실행 후 최종 집계임.
            self.assertEqual({file.name for file in output.iterdir()}, {"input.json", "results.json", "evidence.json"})
            self.assertEqual(result["memory_accuracy"]["percent"], 8 / 9 * 100)
            self.assertEqual(result["memory_accuracy"]["uncertain_count"], 1)
            self.assertEqual(result["per_turn_metrics"]["hallucination"]["pass"], 70)
            self.assertEqual(result["token_usage"]["judge"]["tokens"]["total_tokens"], 980)
            self.assertEqual(result["token_usage"]["generation"]["tokens"]["total_tokens"], 42)
            self.assertEqual(result["token_usage"]["generation"]["missing_calls"], 69)
            self.assertIsNone(result["db_usage"])
            self.assertEqual(result["api_calls"]["generation"]["observed_calls"], 2)
            self.assertEqual(result["api_calls"]["judge"]["attempts"], 70)
            self.assertEqual(result["api_cost"]["generation"], {
                "measured_calls": 1, "missing_calls": 69, "total_usd": 0.0,
            })
            self.assertAlmostEqual(result["api_cost"]["judge"]["total_usd"], 0.07)
            accuracy = result["memory_accuracy"]  # 전체 및 초기·후기 회상 정확도임.
            self.assertEqual(accuracy["scheduled_question_count"], 10)
            self.assertEqual(accuracy["denominator"], 9)
            self.assertEqual(accuracy["by_group"]["initial"]["correct"], 3)
            self.assertEqual(accuracy["by_group"]["initial_db"]["scheduled"], 4)
            self.assertEqual(accuracy["by_group"]["initial_db"]["incorrect"], 1)
            self.assertEqual(accuracy["by_group"]["late"]["uncertain"], 1)
            self.assertEqual(accuracy["graded_questions"][0], {
                "turn": 54, "group": "initial_db", "question": "DB 질문 0", "expected": "DB 정답 0",
            })
            self.assertEqual(result["latency_time"]["judge"]["total_seconds"], 35)
            self.assertEqual(result["latency_time"]["generation"], {
                "count": 2, "mean_seconds": 2.0, "total_seconds": 4.0,
            })
            saved = json.loads((output / "results.json").read_text(encoding="utf-8"))  # 저장한 턴별 결과임.
            self.assertEqual([row["turn"] for row in saved["turns"] if "recall" in row],
                             [54, 55, 56, 57, 61, 62, 63, 67, 68, 69])
            self.assertEqual([row["recall"]["group"] for row in saved["turns"] if "recall" in row],
                             ["initial_db"] * 4 + ["initial"] * 3 + ["late"] * 3)
            self.assertEqual(saved["turns"][53]["recall"], {"group": "initial_db", "verdict": "incorrect"})
            self.assertEqual(saved["turns"][-1]["turn"], 70)
            self.assertEqual(saved["turns"][-1]["verdicts"]["context"], "pass")
            self.assertNotIn("recall", saved["turns"][-1])
            self.assertNotIn("judgment", saved["turns"][53])
            self.assertNotIn("recall_reference", saved["turns"][53])
            detailed = json.loads((output / "evidence.json").read_text(encoding="utf-8"))  # 상세 판정 근거임.
            self.assertNotIn("provided_turn", detailed["turns"][53]["recall_reference"])
            self.assertTrue(detailed["turns"][53]["judgment"]["recall"]["items"][0]["reason"])
            self.assertIsNone(saved["turns"][0]["generation"]["seconds"])
            self.assertEqual(saved["turns"][2]["generation"]["seconds"], 1.75)
            self.assertEqual(saved["turns"][3]["generation"], {"usage": None, "seconds": 2.25})


    def test_simplemem_retrieval_evidence_and_technical_metrics(self):
        snapshot = {**self.snapshot, "id": "v2", "capturedAt": "2026-01-01T00:00:00Z",
                    "memory_format": "simplemem", "messages": [dict(m) for m in self.snapshot["messages"][:11]]}
        turns, _ = chat_turns(snapshot["messages"])
        turn = turns[-1]
        assistant = snapshot["messages"][turn["assistant_index"]]
        assistant["memoryRetrieval"] = {
            "ids": ["earlier", "deleted"], "status": "vector", "queryCount": 2, "embeddingCalls": 2,
            "planningCalls": 1, "seconds": 0.5, "retrievedCount": 2, "contextCharacters": 120,
        }
        assistant["memoryExtraction"] = {
            "seconds": 0.75, "embeddingCalls": 1, "modelCalls": 1, "merged": False,
            "inputCharacters": 200, "outputCharacters": 100,
        }
        payload = judgment_payload(snapshot, turn)
        self.assertEqual([entry["id"] for entry in payload["memories_before_turn"]], ["earlier"])
        self.assertEqual(payload["possibly_edited_memory_count"], 1)
        with tempfile.TemporaryDirectory() as directory:
            summary = run_tech(snapshot, Path(directory))["memory_efficiency"]
        self.assertEqual(summary["retrieval"]["planning_calls"], 1)
        self.assertEqual(summary["retrieval"]["context_characters"], 120)
        self.assertEqual(summary["extraction"]["standalone_output_input_ratio"], 0.5)

    def test_tech_only_on_short_chat(self):
        snapshot = {**self.snapshot, "id": "example", "capturedAt": "2026-01-01T00:00:00Z",
                    "messages": self.snapshot["messages"][:9]}  # 4턴까지 저장한 모의 채팅임.
        with tempfile.TemporaryDirectory() as directory:  # 기술 파일만 생성할 테스트 폴더임.
            output = Path(directory)
            existing = output / "results.json"  # 기술 전용 실행 전에 있던 평가 결과임.
            existing.write_text("previous", encoding="utf-8")
            summary = run_tech(snapshot, output)  # 평가 없이 생성한 기술 집계임.
            report = json.loads((output / "tech_report.json").read_text(encoding="utf-8"))  # 기술 리포트임.
            self.assertEqual(summary["turn_count"], 4)
            self.assertEqual(summary["api_calls"]["judge"]["attempts"], 0)
            self.assertEqual(summary["token_usage"]["generation"]["tokens"]["total_tokens"], 42)
            self.assertEqual(summary["latency_time"]["generation"]["total_seconds"], 4)
            self.assertEqual(len(report["turns"]), 4)
            self.assertEqual(existing.read_text(encoding="utf-8"), "previous")
            self.assertEqual({file.name for file in output.iterdir()}, {"tech_report.json", "results.json"})

    def test_rejects_bad_key_and_empty_chat(self):
        invalid = dict(self.answer_key, initial=self.answer_key["initial"][:2])  # 문항 수가 부족한 정답표임.
        with self.assertRaisesRegex(ValueError, "정확히 3개"):
            validate_answer_key(invalid)
        bad_late = dict(self.answer_key, late=[
            {**self.answer_key["late"][0], "provided_turn": 41}, *self.answer_key["late"][1:],
        ])  # 후기 기억을 허용 범위 밖에서 제공한 잘못된 정답표임.
        with self.assertRaisesRegex(ValueError, "30~40"):
            validate_answer_key(bad_late)
        empty = {**self.snapshot, "messages": self.snapshot["messages"][:1]}
        with self.assertRaises(ValueError):
            run_live(empty, MockJudge(), Path("unused"), self.answer_key)

    def test_grades_only_recall_questions_from_completed_turns(self):
        for completed, scheduled, graded in ((53, 0, 0), (54, 1, 1), (65, 7, 7), (69, 10, 9)):
            with self.subTest(completed=completed), tempfile.TemporaryDirectory() as directory:
                # Include the next user message to ensure an unanswered turn is skipped.
                snapshot = {**self.snapshot, "messages": self.snapshot["messages"][:2 + 2 * completed]}
                result = run_live(snapshot, MockJudge(), Path(directory), self.answer_key)
                accuracy = result["memory_accuracy"]
                self.assertEqual(result["turn_count"], completed)
                self.assertEqual(accuracy["scheduled_question_count"], scheduled)
                self.assertEqual(accuracy["denominator"], graded)
                if not scheduled:
                    self.assertIsNone(accuracy["percent"])
                if completed == 65:
                    self.assertAlmostEqual(accuracy["percent"], 6 / 7 * 100)

    def test_rerun_updates_only_reports_and_keeps_last_success_on_error(self):
        with tempfile.TemporaryDirectory() as directory:  # 동일 캐릭터를 반복 평가하는 테스트 경로임.
            output = Path(directory) / "test_하린"  # 기존 평가 결과 폴더임.
            run_live(self.snapshot, MockJudge(), output, self.answer_key)
            note = output / "notes.txt"  # 평가기 외부에서 만든 파일임.
            note.write_text("keep", encoding="utf-8")
            reports = {path.name: path.read_bytes() for path in output.glob("*.json")}  # path는 기존 JSON 경로임.
            updated = {**self.snapshot, "messages": self.snapshot["messages"][:141]}  # 종료 뒤 메시지를 뺀 재평가 원본임.

            revised = dict(self.answer_key, late=[
                {**item, "expected": "바뀐 정답"} for item in self.answer_key["late"]
            ])  # 기존 결과와 구별할 새 정답표임.
            result = run_live(updated, MockJudge(), output, revised)  # 동일 경로에 새 평가를 실행한 결과임.
            self.assertTrue(result["reports_updated"])
            self.assertEqual(result["turn_count"], 70)
            for name, original in reports.items():  # 교체된 JSON 이름과 이전 내용임.
                self.assertNotEqual((output / name).read_bytes(), original)
            self.assertEqual(note.read_text(encoding="utf-8"), "keep")

            latest = {path.name: path.read_bytes() for path in output.glob("*.json")}  # path는 갱신된 JSON 경로임.
            with patch.object(MockJudge, "ask", side_effect=RuntimeError("판정 서버 오류")):
                failed = run_live(self.snapshot, MockJudge(), output, self.answer_key, attempts=1)  # 판정에 실패한 재평가 결과임.
            self.assertFalse(failed["reports_updated"])
            self.assertEqual(failed["error_count"], 70)
            self.assertEqual(failed["api_calls"]["judge"]["failed_attempts"], 70)
            self.assertIsNone(failed["api_cost"]["judge"]["total_usd"])

            replace = Path.replace  # 일부 교체만 실패하도록 감쌀 실제 파일 교체 함수임.

            def fail_second_report(path, target):
                if path.name == "results.json":
                    raise PermissionError("파일이 열려 있음")
                return replace(path, target)

            with patch.object(Path, "replace", fail_second_report):
                with self.assertRaises(PermissionError):
                    run_live(self.snapshot, MockJudge(), output, self.answer_key)
            self.assertEqual({path.name: path.read_bytes() for path in output.glob("*.json")}, latest)
            self.assertEqual({path.name for path in output.iterdir()}, {*latest, "notes.txt"})


if __name__ == "__main__":
    unittest.main()
