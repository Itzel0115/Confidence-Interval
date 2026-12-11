"""CH1 英文配音批次產音（BUILD_SPEC §5.2）。

讀取 BUILD/contracts/ch1_script.json（優先 en_final，為 null/空字串時退回 en_draft），
依角色音色映射產出 BUILD/game/public/audio/vo/<line_id>.wav（gemini）或 .mp3（edge）。

用法（PowerShell，於 D:\\Projects\\Statsoft_final）：
  # 3 句試聽（Gemini TTS；需 GEMINI_API_KEY）
  python BUILD/tools/tts_batch.py --engine gemini --only CH1_003,CH1_016,CH1_037
  # 免費備援 edge-tts
  python BUILD/tools/tts_batch.py --engine edge --only CH1_003,CH1_016,CH1_037
  # 不呼叫任何服務，只列出會產出的內容
  python BUILD/tools/tts_batch.py --only CH1_003,CH1_016,CH1_037 --dry-run

安全：API Key 只從環境變數 GEMINI_API_KEY 讀取（或 BUILD/tools/.env，已列入 .gitignore），絕不寫死。
產出後重新執行 `npm run dev` / `npm run build`，前端會自動把新音檔列入 media_manifest.json。
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import time
import wave
from pathlib import Path
from typing import Dict, List, Optional

HERE = Path(__file__).resolve().parent
BUILD = HERE.parent
DEFAULT_SCRIPT = BUILD / "contracts" / "ch1_script.json"
DEFAULT_OUT = BUILD / "game" / "public" / "audio" / "vo"

GEMINI_MODEL = "gemini-2.5-flash-preview-tts"
GEMINI_SAMPLE_RATE = 24000  # Gemini TTS 回傳 16-bit PCM mono 24kHz

# BUILD_SPEC §5.2 角色音色映射（可用 --voice OSCAR=Orus 覆寫）
VOICES: Dict[str, Dict[str, str]] = {
    "gemini": {"OSCAR": "Charon", "VERA": "Kore", "MILO": "Puck", "RAINER": "Enceladus", "PA": "Leda"},
    "edge": {
        "OSCAR": "en-GB-RyanNeural",
        "VERA": "en-GB-SoniaNeural",
        "MILO": "en-US-GuyNeural",
        "RAINER": "en-GB-ThomasNeural",
        "PA": "en-GB-LibbyNeural",
    },
}
EDGE_RATE = {"MILO": "+8%", "RAINER": "-6%", "OSCAR": "-2%", "VERA": "+0%", "PA": "-4%"}


# ---------------------------------------------------------------------------
def load_dotenv(path: Path) -> None:
    """極簡 .env 讀取（不覆寫既有環境變數，不需額外套件）。"""
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k, v = k.strip(), v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def pick_text(line: dict) -> str:
    for key in ("en_final", "en_draft"):
        v = line.get(key)
        if isinstance(v, str) and v.strip():
            return v.strip()
    raise ValueError(f"{line.get('id')} 沒有可用的英文台詞（en_final / en_draft 皆空）")


def load_lines(script_path: Path, only: Optional[List[str]]) -> List[dict]:
    data = json.loads(script_path.read_text(encoding="utf-8"))
    lines = data["lines"]
    if only:
        by_id = {l["id"]: l for l in lines}
        missing = [i for i in only if i not in by_id]
        if missing:
            raise SystemExit(f"[ERROR] 找不到台詞 id：{', '.join(missing)}")
        lines = [by_id[i] for i in only]
    return lines, data.get("voice_cast", {})


def gemini_prompt(line: dict, cast: dict) -> str:
    who = cast.get(line["speaker"], {}).get("direction", "")
    direction = line.get("voice_direction") or ""
    # Gemini TTS 以自然語言控制風格：「<風格>: <台詞>」
    return f"Speak as this character ({who}). Delivery: {direction}. Say exactly: {pick_text(line)}"


# ---------------------------------------------------------------------------
def synth_gemini(lines: List[dict], cast: dict, out: Path, voices: Dict[str, str], model: str,
                 overwrite: bool, log: list) -> int:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("[ERROR] 未設定 GEMINI_API_KEY。請於 PowerShell 執行：\n"
              "  $env:GEMINI_API_KEY = '<你的 Google AI Studio 金鑰>'\n"
              "或複製 BUILD/tools/.env.example 為 BUILD/tools/.env 後填入。", file=sys.stderr)
        return 2
    try:
        from google import genai
        from google.genai import types
    except ImportError:
        print("[ERROR] 缺少 google-genai：pip install -r BUILD/tools/requirements-tts.txt", file=sys.stderr)
        return 2
    client = genai.Client(api_key=api_key)
    failures = 0
    for line in lines:
        target = out / f"{line['id']}.wav"
        if target.exists() and not overwrite:
            print(f"[skip] {target.name} 已存在（--overwrite 可覆寫）")
            continue
        voice = voices[line["speaker"]]
        prompt = gemini_prompt(line, cast)
        for attempt in range(1, 5):
            try:
                resp = client.models.generate_content(
                    model=model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_modalities=["AUDIO"],
                        speech_config=types.SpeechConfig(
                            voice_config=types.VoiceConfig(
                                prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice)
                            )
                        ),
                    ),
                )
                pcm = resp.candidates[0].content.parts[0].inline_data.data
                with wave.open(str(target), "wb") as wf:
                    wf.setnchannels(1)
                    wf.setsampwidth(2)
                    wf.setframerate(GEMINI_SAMPLE_RATE)
                    wf.writeframes(pcm)
                dur = len(pcm) / 2 / GEMINI_SAMPLE_RATE
                print(f"[ok] {target.name}  {line['speaker']}/{voice}  {dur:.1f}s")
                log.append({"id": line["id"], "engine": "gemini", "model": model, "voice": voice,
                            "text": pick_text(line), "file": target.name, "seconds": round(dur, 2)})
                break
            except Exception as exc:  # 速率限制或暫時錯誤 → 退避重試
                wait = 2 ** attempt * 3
                print(f"[retry {attempt}/4] {line['id']}: {type(exc).__name__}: {str(exc)[:160]} → {wait}s",
                      file=sys.stderr)
                if attempt == 4:
                    failures += 1
                else:
                    time.sleep(wait)
    return 1 if failures else 0


async def _edge_one(text: str, voice: str, rate: str, target: Path) -> None:
    import edge_tts
    await edge_tts.Communicate(text, voice, rate=rate).save(str(target))


def synth_edge(lines: List[dict], out: Path, voices: Dict[str, str], overwrite: bool, log: list) -> int:
    try:
        import edge_tts  # noqa: F401
    except ImportError:
        print("[ERROR] 缺少 edge-tts：pip install -r BUILD/tools/requirements-tts.txt", file=sys.stderr)
        return 2
    failures = 0
    for line in lines:
        target = out / f"{line['id']}.mp3"
        if target.exists() and not overwrite:
            print(f"[skip] {target.name} 已存在（--overwrite 可覆寫）")
            continue
        voice = voices[line["speaker"]]
        rate = EDGE_RATE.get(line["speaker"], "+0%")
        try:
            asyncio.run(_edge_one(pick_text(line), voice, rate, target))
            print(f"[ok] {target.name}  {line['speaker']}/{voice} ({rate})")
            log.append({"id": line["id"], "engine": "edge", "voice": voice, "rate": rate,
                        "text": pick_text(line), "file": target.name})
        except Exception as exc:
            failures += 1
            print(f"[fail] {line['id']}: {type(exc).__name__}: {exc}", file=sys.stderr)
    return 1 if failures else 0


# ---------------------------------------------------------------------------
def parse_args(argv=None):
    ap = argparse.ArgumentParser(description="CH1 VO batch TTS (Gemini / edge-tts)")
    ap.add_argument("--engine", choices=("gemini", "edge"), default="gemini")
    ap.add_argument("--only", help="逗號分隔台詞 id，例如 CH1_003,CH1_016,CH1_037")
    ap.add_argument("--speaker", help="只產某角色，例如 OSCAR")
    ap.add_argument("--script", type=Path, default=DEFAULT_SCRIPT)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--model", default=GEMINI_MODEL, help=f"Gemini TTS 模型（預設 {GEMINI_MODEL}）")
    ap.add_argument("--voice", action="append", default=[], metavar="SPEAKER=VOICE", help="覆寫音色，可重複")
    ap.add_argument("--overwrite", action="store_true")
    ap.add_argument("--dry-run", action="store_true", help="不呼叫服務，只列出")
    return ap.parse_args(argv)


def main(argv=None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    args = parse_args(argv)
    load_dotenv(HERE / ".env")
    only = [s.strip() for s in args.only.split(",") if s.strip()] if args.only else None
    lines, cast = load_lines(args.script, only)
    if args.speaker:
        lines = [l for l in lines if l["speaker"] == args.speaker.upper()]
    voices = dict(VOICES[args.engine])
    for ov in args.voice:
        if "=" not in ov:
            raise SystemExit(f"[ERROR] --voice 格式應為 SPEAKER=VOICE：{ov}")
        k, v = ov.split("=", 1)
        voices[k.strip().upper()] = v.strip()

    ext = "wav" if args.engine == "gemini" else "mp3"
    print(f"[tts] engine={args.engine} lines={len(lines)} out={args.out}")
    for l in lines:
        src = "en_final" if (l.get("en_final") or "").strip() else "en_draft"
        print(f"  {l['id']}.{ext}  {l['speaker']:<6} voice={voices[l['speaker']]:<20} [{src}] {pick_text(l)}")
    if args.dry_run:
        print("[dry-run] 未呼叫任何 TTS 服務。")
        return 0

    args.out.mkdir(parents=True, exist_ok=True)
    log: list = []
    if args.engine == "gemini":
        rc = synth_gemini(lines, cast, args.out, voices, args.model, args.overwrite, log)
    else:
        rc = synth_edge(lines, args.out, voices, args.overwrite, log)
    if log:
        log_path = HERE / f"tts_log_{args.engine}.json"
        old = json.loads(log_path.read_text(encoding="utf-8")) if log_path.exists() else []
        log_path.write_text(json.dumps(old + log, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        other = "mp3" if ext == "wav" else "wav"
        clash = [e["id"] for e in log if (args.out / f"{e['id']}.{other}").exists()]
        if clash:
            print(f"[warn] 以下 id 同時有 .wav 與 .mp3，前端優先播放 .wav：{', '.join(clash)}")
        print(f"[tts] 完成 {len(log)} 句。重新執行 npm run dev / build 以更新 media_manifest.json。")
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
