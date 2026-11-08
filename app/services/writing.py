"""AI writing correction (cahier des charges §4.8).

The AI returns a list of targeted corrections (exact excerpt → replacement, category, explanation),
alternative academic expressions and suggestions. The server keeps only the corrections whose excerpt is
found in the text, without overlaps, and gives their position so that the learner can accept or reject
each one; the corrected version is rebuilt from the accepted corrections only.
The text itself is never stored.
"""
from __future__ import annotations

import json
import re

from app.services.agents import DOMAINS

MAX_CHARS = 5000
MIN_WORDS = 5
MAX_CORRECTIONS = 40

CATEGORIES = {
    "grammar": "Grammaire",
    "spelling": "Orthographe",
    "vocabulary": "Vocabulaire",
    "structure": "Structure de phrase",
    "clarity": "Clarté",
    "coherence": "Cohérence",
    "tone": "Registre académique",
    "terminology": "Terminologie",
}


class CorrectionError(ValueError):
    pass


def word_count(text: str) -> int:
    return len(re.findall(r"[A-Za-z]+(?:['’-][A-Za-z]+)*", text))


def correction_messages(text: str, domain: str | None) -> list[dict]:
    discipline = DOMAINS.get(domain or "", "general academic English")
    categories = ", ".join(CATEGORIES)
    system = f"""
You are the academic writing assistant of TeachInEnglish, a platform for university teachers, researchers and students.
Correct the learner's English text for academic use in this discipline: {discipline}.
Analyse grammar, spelling, vocabulary, sentence structure, clarity, coherence, academic tone and discipline terminology.
Rules:
- Each correction targets a SHORT excerpt copied EXACTLY from the text (a few words, never a whole paragraph),
  with its replacement. Only correct real problems; do not rewrite correct sentences.
- Never add facts, results, data or references that are not in the text; never change the meaning.
- Explanations are short (one sentence) and in simple French, so that the learner understands the rule.
Reply with JSON only, no markdown, exactly in this shape:
{{"corrections": [{{"original": "exact excerpt", "replacement": "corrected excerpt",
   "category": one of [{categories}], "explanation": "..."}}],
 "alternatives": [{{"original": "exact excerpt", "suggestion": "more academic expression", "note": "..."}}],
 "suggestions": ["2 to 4 short tips in French to improve the text further"],
 "summary": "one or two sentences in French on the overall quality"}}
""".strip()
    return [{"role": "system", "content": system}, {"role": "user", "content": text}]


def _load(raw: str) -> dict:
    match = re.search(r"\{.*\}", raw or "", re.S)
    try:
        data = json.loads(match.group(0)) if match else None
    except json.JSONDecodeError:
        data = None
    if not isinstance(data, dict):
        raise CorrectionError("L’IA n’a pas renvoyé de correction exploitable. Réessayez.")
    return data


_TOKEN = re.compile(r"\s+|[^\s]+")


def split_change(original: str, replacement: str) -> list[tuple[int, int, str]]:
    """Split a sentence-level rewrite into word-level changes: [(start, end, replacement)] relative to `original`.

    Small models often return a whole sentence as one correction; the learner should be able to accept each
    actual change separately.
    """
    import difflib

    a, b = _TOKEN.findall(original), _TOKEN.findall(replacement)
    if sum(1 for t in a if not t.isspace()) < 6:
        return [(0, len(original), replacement)]
    offsets = [0]
    for token in a:
        offsets.append(offsets[-1] + len(token))
    changes = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_opcodes():
        if tag == "equal":
            continue
        if i1 == i2:  # pure insertion: attach it to the previous word so that it has a visible excerpt
            k = i1 - 1
            while k >= 0 and a[k].isspace():
                k -= 1
            if k < 0:
                return [(0, len(original), replacement)]
            changes.append((offsets[k], offsets[i1], "".join(a[k:i1]) + "".join(b[j1:j2])))
            continue
        start, end, new = offsets[i1], offsets[i2], "".join(b[j1:j2])
        # Keep excerpts tidy: no leading/trailing spaces in the highlighted part.
        while start < end and original[start].isspace():
            start += 1
            new = new[1:] if new[:1].isspace() else new
        while end > start and original[end - 1].isspace():
            end -= 1
            new = new[:-1] if new[-1:].isspace() else new
        if start < end:
            changes.append((start, end, new))
    # Merge changes separated only by spaces (e.g. "has propose" → "have proposed").
    merged: list[tuple[int, int, str]] = []
    for start, end, new in changes:
        if merged and not original[merged[-1][1] : start].strip():
            p_start, p_end, p_new = merged[-1]
            merged[-1] = (p_start, end, p_new + original[p_end:start] + new)
        else:
            merged.append((start, end, new))
    return merged or [(0, len(original), replacement)]


def _clean(value, limit: int) -> str:
    return str(value or "").strip()[:limit]


def parse_correction(text: str, raw: str) -> dict:
    """Validated correction: corrections located in the text, without overlaps, in reading order."""
    data = _load(raw)
    located = []
    for item in data.get("corrections") or []:
        if not isinstance(item, dict):
            continue
        original = str(item.get("original") or "")
        replacement = str(item.get("replacement") if item.get("replacement") is not None else "")
        if not original.strip() or original == replacement or len(original) > 400:
            continue
        start = text.find(original)
        # Prefer an occurrence that does not overlap a correction already kept.
        while start != -1 and any(s < start + len(original) and start < e for s, e, _ in located):
            start = text.find(original, start + 1)
        if start == -1:
            continue
        category = item.get("category") if item.get("category") in CATEGORIES else "grammar"
        explanation = _clean(item.get("explanation"), 300)
        for offset, (s, e, new) in enumerate(split_change(original, replacement[:400])):
            located.append(
                (
                    start + s,
                    start + e,
                    {
                        "original": original[s:e],
                        "replacement": new,
                        "category": category,
                        "category_label": CATEGORIES[category],
                        # The explanation is shown once, on the first part of a split rewrite.
                        "explanation": explanation if offset == 0 else "",
                    },
                )
            )
        if len(located) >= MAX_CORRECTIONS:
            break
    located.sort(key=lambda c: c[0])
    corrections = [{"id": f"c{i + 1}", "start": s, "end": e, **c} for i, (s, e, c) in enumerate(located)]

    alternatives = []
    for item in data.get("alternatives") or []:
        if isinstance(item, dict) and _clean(item.get("original"), 200) and _clean(item.get("suggestion"), 200):
            alternatives.append(
                {
                    "original": _clean(item.get("original"), 200),
                    "suggestion": _clean(item.get("suggestion"), 200),
                    "note": _clean(item.get("note"), 200),
                }
            )
    suggestions = [_clean(s, 300) for s in (data.get("suggestions") or []) if _clean(s, 300)]
    return {
        "corrections": corrections,
        "alternatives": alternatives[:8],
        "suggestions": suggestions[:5],
        "summary": _clean(data.get("summary"), 500),
        "corrected_text": apply_corrections(text, corrections),
        "ai_generated": True,
    }


def apply_corrections(text: str, corrections: list[dict], accepted: set[str] | None = None) -> str:
    """Rebuild the text with the accepted corrections (all of them when `accepted` is None)."""
    parts, cursor = [], 0
    for c in sorted(corrections, key=lambda c: c["start"]):
        if accepted is not None and c["id"] not in accepted:
            continue
        parts.append(text[cursor : c["start"]])
        parts.append(c["replacement"])
        cursor = c["end"]
    parts.append(text[cursor:])
    return "".join(parts)
