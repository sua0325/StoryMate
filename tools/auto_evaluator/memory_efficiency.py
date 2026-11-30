"""SimpleMem 추출과 검색 계측을 품질 판정과 독립적으로 집계합니다."""

from collections import Counter
from math import fsum


def memory_turn_metrics(message):
    retrieval = message.get("memoryRetrieval")
    extraction = message.get("memoryExtraction")
    if not isinstance(retrieval, dict) and not isinstance(extraction, dict):
        return None
    return {
        "retrieval": {key: value for key, value in retrieval.items() if key != "ids"}
        if isinstance(retrieval, dict) else None,
        "extraction": {key: value for key, value in extraction.items() if key != "revision"}
        if isinstance(extraction, dict) else None,
    }


def summarize_memory_efficiency(turns):
    retrieval = [turn["retrieval"] for turn in turns if turn["retrieval"] is not None]
    extraction = [turn["extraction"] for turn in turns if turn["extraction"] is not None]
    saved = [row for row in extraction if row["outputCharacters"] > 0]
    input_chars = sum(row["inputCharacters"] for row in saved if not row["merged"])
    output_chars = sum(row["outputCharacters"] for row in saved if not row["merged"])
    return {
        "retrieval": {
            "observed_turns": len(retrieval),
            "status_counts": dict(Counter(row["status"] for row in retrieval)),
            "seconds": fsum(row["seconds"] for row in retrieval if "seconds" in row) if retrieval else None,
            "embedding_calls": sum(row.get("embeddingCalls", 0) for row in retrieval),
            "planning_calls": sum(row.get("planningCalls", 0) for row in retrieval),
            "queries": sum(row.get("queryCount", 0) for row in retrieval),
            "selected_memories": sum(row.get("retrievedCount", 0) for row in retrieval),
            "context_characters": sum(row.get("contextCharacters", 0) for row in retrieval),
        },
        "extraction": {
            "observed_turns": len(extraction),
            "seconds": fsum(row["seconds"] for row in extraction) if extraction else None,
            "embedding_calls": sum(row["embeddingCalls"] for row in extraction),
            "model_calls": sum(row["modelCalls"] for row in extraction),
            "stored_turns": len(saved),
            "merged_turns": sum(row["merged"] for row in extraction),
            "standalone_input_characters": input_chars,
            "standalone_output_characters": output_chars,
            "standalone_output_input_ratio": output_chars / input_chars if input_chars else None,
        },
    }
