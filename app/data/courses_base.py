"""Builders shared by the course catalogue files (courses_*.py)."""
from __future__ import annotations


def q(qid: str, prompt: str, correct: str, wrong: list[str], explanation: str) -> dict:
    """Multiple-choice exercise. The first option is the right one (choices are shuffled when served)."""
    return {
        "id": qid,
        "prompt": prompt,
        "choices": [{"id": "a", "text": correct}] + [{"id": chr(ord("b") + i), "text": t} for i, t in enumerate(wrong)],
        "answer": "a",
        "explanation": explanation,
    }


def lesson(
    lid: str,
    title: str,
    minutes: int,
    *,
    objectives: list[str],
    intro: str,
    vocabulary: list[tuple[str, str, str]],
    phrases: list[tuple[str, str]],
    example: tuple[str, str],
    pitfalls: list[str],
    exercises: list[dict],
    practice: tuple[str, str],
) -> dict:
    return {
        "id": lid,
        "title": title,
        "minutes": minutes,
        "objectives": objectives,
        "intro": intro,
        "vocabulary": [{"en": en, "fr": fr, "note": note} for en, fr, note in vocabulary],
        "phrases": [{"en": en, "usage": usage} for en, usage in phrases],
        "example": {"title": example[0], "text": example[1]},
        "pitfalls": pitfalls,
        "exercises": exercises,
        "practice": {"agent": practice[0], "prompt": practice[1]},
    }


def course(
    cid: str,
    *,
    title: str,
    title_fr: str,
    group: str,
    domains: list[str],
    level: str,
    summary: str,
    cover: int,
    lessons: list[dict],
) -> dict:
    return {
        "id": cid,
        "title": title,
        "title_fr": title_fr,
        "group": group,
        "domains": domains,
        "level": level,
        "summary": summary,
        "cover": cover,
        "lessons": lessons,
    }
