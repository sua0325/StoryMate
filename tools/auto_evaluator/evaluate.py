"""실제 채팅 평가 명령과 판정 API를 제공함."""

import json
from math import isfinite
from pathlib import Path
import time
import urllib.request
from urllib.parse import urlsplit


def save(path, obj):
    # Python 자료구조를 UTF-8 JSON 파일로 저장함
    Path(path).write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding='utf-8')


def require(ok, message):
    # 조건을 만족하지 않으면 오류를 발생시킴
    if not ok:
        raise ValueError(message)


def parse_judgment(raw):
    # 심판의 문자열 응답을 JSON 객체로 변환함
    raw = raw.strip()
    if raw.startswith('```') and raw.endswith('```'):
        raw = raw.split('\n', 1)[1].rsplit('```', 1)[0]
    return json.loads(raw)


class JudgeClient:
    def __init__(self, base, model, key, timeout=120, json_mode=True):
        # 실행에 사용할 설정값 또는 집계할 결과를 준비함
        self.url = base.rstrip('/') + '/chat/completions'
        self.model, self.key, self.timeout, self.json_mode = model, key, timeout, json_mode

    def ask(self, payload, rubric):
        # 심판 API를 호출하고 원본 출력과 사용량 및 시간을 반환함
        body = {'model': self.model, 'temperature': 0, 'messages': [
            {'role': 'system', 'content': rubric},
            {'role': 'user', 'content': json.dumps(payload, ensure_ascii=False)}]}
        is_openrouter = urlsplit(self.url).hostname in ("openrouter.ai", "eu.openrouter.ai")  # 비용 통화가 확인된 API임.
        if self.json_mode:
            body['response_format'] = {'type': 'json_object'}
        headers = {'Content-Type': 'application/json'}
        if self.key:
            headers['Authorization'] = 'Bearer ' + self.key
        request = urllib.request.Request(self.url, json.dumps(body).encode(), headers, method='POST')
        started = time.perf_counter()
        with urllib.request.urlopen(request, timeout=self.timeout) as response:
            data = json.load(response)
        usage = data.get('usage')  # 응답에 포함된 토큰 사용량임.
        cost = usage.get('cost') if is_openrouter and isinstance(usage, dict) else None  # OpenRouter 보고 금액임.
        cost_usd = cost if type(cost) in (int, float) and isfinite(cost) and cost >= 0 else None
        choices = data.get('choices') or []  # 비어 있어도 계측값을 보존하고 판정 검증에서 재시도함.
        raw = choices[0].get('message', {}).get('content') if choices else None  # 판정 메시지 원문임.
        return {'raw': raw, 'usage': usage, 'cost_usd': cost_usd,
                'seconds': time.perf_counter() - started, 'model': data.get('model', self.model)}


def request_checked(client, payload, rubric, validator, attempts, calls):
    # 심판 응답을 검증하고 실패 시 지정 횟수까지 재시도하며 기록함
    for _ in range(attempts):
        started = time.perf_counter()
        attempt = {}
        try:
            attempt = client.ask(payload, rubric)
            result = validator(parse_judgment(attempt['raw']))
            calls.append(attempt)
            return result
        except Exception as exc:
            attempt['error'] = type(exc).__name__ + ': ' + str(exc)
            attempt.setdefault('seconds', time.perf_counter() - started)
            calls.append(attempt)
    raise ValueError('judge attempts exhausted; evidence.json 참조')

def main():
    from live_evaluation import main as live_main  # 실제 채팅 평가의 명령줄 진입점임.

    return live_main()


if __name__ == "__main__":
    raise SystemExit(main())
