"""Build the episode's narration: script -> narration.mp3 + timing.js.

Run with the Kokoro venv:  ~/.cache/ai410-kokoro-venv/bin/python iso-cdn/episode/build.py
A {cue} in the script marks the word an animation waits for, so the picture
follows the voice even after the script is rewritten and the audio regenerated.
"""
import json, os, re, subprocess, tempfile, warnings
warnings.filterwarnings("ignore")
import numpy as np, soundfile as sf
from kokoro import KPipeline

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE, SPEED, SR = "am_michael", 1.05, 24000
LEAD, LINE_GAP, SECTION_GAP, TAIL = .4, .28, .75, 1.2
SAY = {"anycast": "any cast", "stale-if-error,": "stale, if error,"}   # caption word -> how to speak it

SCRIPT = [
 ("The problem", [
  "{virginia}Your server is in Virginia. {sydney}Your user is in Sydney. {trip}One round trip takes about two hundred milliseconds.",
  "A new secure connection needs {three}about three of them. {half}That's over half a second before the first byte arrives."]),
 ("The simplest design", [
  "{simple}The simplest design sends every request to that one server.",
  "{viral}Then a launch goes viral. Everyone wants the same image, and the origin sends it again, and again, {fall}until it falls over."]),
 ("Add edges", [
  "{copies}So put copies close to the users. That's a content delivery network, or CDN.",
  "{dns}DNS or anycast steers each user to a nearby edge.",
  "{miss}The first request is a miss. The edge doesn't have the file yet, {fetch}so it goes to the origin, {keep}and keeps a copy.",
  "{hit}The next user nearby gets a hit. That request never crosses the ocean."]),
 ("Add a shield", [
  "{many}But a real CDN has hundreds of edges, and each one starts empty. {stampede}That's hundreds of misses for the same file.",
  "{shield}So add a shield: one shared cache in front of the origin. {ask}Edges ask the shield. {collapse}When many misses arrive together, it sends just one request to the origin."]),
 ("When it fails", [
  "{down}Now the origin goes down. {cached}Cached files keep working. {stale}With stale-if-error, an edge can even serve an expired copy instead of an error.",
  "{never}But anything that was never cached still fails."]),
 ("The trade-off", [
  "{fresh}The trade-off is freshness. {long}Keep copies longer and you get more hits, but users may see old content.",
  "{version}So put a version in the file name, and cache that for a year. {short}For pages that change, use a short lifetime, {purge}and purge when you publish."]),
 ("Recap", [
  "{say}So, here's a CDN in three lines. {r1}A CDN serves copies from close to the user. {r2}A shield turns many misses into one origin request. {r3}Versioned files, short lifetimes, and purges keep it fresh.",
  "{try}Now try it yourself."]),
]


def parse(line):
    """Return (plain text, {cue: index of the word it precedes})."""
    cues, words = {}, []
    for raw in line.split():
        for c in re.findall(r"\{(\w+)\}", raw):
            cues[c] = len(words)
        words.append(re.sub(r"\{\w+\}", "", raw))
    return words, cues


def speak(pipe, words):
    """Return (audio, [[word, start, end]]) for one line."""
    said = [SAY.get(w, w) for w in words]
    text, audio, spans, pos, off = " ".join(said), [], [None] * len(words), 0, 0.0
    starts, p = [], 0
    for w in said:
        starts.append(p); p += len(w) + 1
    for r in pipe(text, voice=VOICE, speed=SPEED):
        for tk in r.tokens:
            at = text.find(tk.text, pos)
            if at < 0:
                raise SystemExit(f"token {tk.text!r} not found in {text!r}")
            pos = at + len(tk.text)
            if tk.start_ts is None or not re.search(r"\w", tk.text):
                continue
            i = max(k for k, s in enumerate(starts) if s <= at)
            a, b = off + tk.start_ts, off + (tk.end_ts or tk.start_ts)
            spans[i] = [spans[i][0], b] if spans[i] else [a, b]
        a = r.audio.numpy(); audio.append(a); off += len(a) / SR
    if None in spans:
        raise SystemExit(f"no timestamp for {words[spans.index(None)]!r} in {text!r}")
    return np.concatenate(audio), [[w, *s] for w, s in zip(words, spans)]


def main():
    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    out, t, lines, cues, sections = [np.zeros(int(LEAD * SR))], LEAD, [], {}, []
    def silence(s):
        nonlocal t
        out.append(np.zeros(int(s * SR))); t += s
    for n, (title, body) in enumerate(SCRIPT):
        if n: silence(SECTION_GAP)
        sections.append({"t": round(max(0, t - .3) if n else 0, 3), "title": title})
        for k, line in enumerate(body):
            if k: silence(LINE_GAP)
            words, marks = parse(line)
            audio, spans = speak(pipe, words)
            lines.append([[w, round(t + a, 3), round(t + b, 3)] for w, a, b in spans])
            for c, i in marks.items():
                assert c not in cues, c
                cues[c] = round(t + spans[i][1], 3)
            out.append(audio); t += len(audio) / SR
    silence(TAIL)
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "n.wav"); sf.write(wav, np.concatenate(out), SR)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                        "-ar", "44100", "-ac", "1", "-b:a", "96k", os.path.join(HERE, "narration.mp3")], check=True)
    data = {"duration": round(t, 3), "sections": sections, "cues": cues, "lines": lines}
    with open(os.path.join(HERE, "timing.js"), "w") as f:
        f.write("/* Generated by build.py. Do not edit. */\nwindow.TIMING=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"{t:.1f}s, {sum(map(len, lines))} words"); print(json.dumps(cues)); print(sections)


if __name__ == "__main__":
    main()
