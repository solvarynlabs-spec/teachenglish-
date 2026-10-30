"""Catalogue des cours (contenu rédigé, versionné avec le code)."""
from app.data.courses_disciplines import DISCIPLINE_COURSES
from app.data.courses_transversal import TRANSVERSAL_COURSES

# Onglets de filtre de la page « Mes cours »
GROUPS = {
    "transversal": "Enseigner & publier",
    "medecine": "Médecine",
    "ingenierie": "Ingénierie",
    "sciences": "Sciences",
    "sciences-sociales": "Sciences sociales",
}

# Discipline du profil → groupe de cours mis en avant
DOMAIN_GROUP = {
    "medecine": "medecine",
    "biologie": "sciences",
    "physique": "sciences",
    "genie": "ingenierie",
    "informatique": "ingenierie",
    "nlp": "ingenierie",
    "economie": "sciences-sociales",
    "pedagogie": "transversal",
}

COURSES: list[dict] = [*TRANSVERSAL_COURSES, *DISCIPLINE_COURSES]
COURSES_BY_ID = {c["id"]: c for c in COURSES}


def find_lesson(course_id: str, lesson_id: str) -> tuple[dict, dict, int] | None:
    """(course, lesson, index) or None."""
    course = COURSES_BY_ID.get(course_id)
    if course is None:
        return None
    for index, lesson in enumerate(course["lessons"]):
        if lesson["id"] == lesson_id:
            return course, lesson, index
    return None
