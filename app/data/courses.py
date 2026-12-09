"""Catalogue des cours (contenu rédigé, versionné avec le code)."""
from app.data.courses_disciplines import DISCIPLINE_COURSES
from app.data.courses_transversal import TRANSVERSAL_COURSES
from app.data.courses_writing import WRITING_COURSES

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
    "droit": "sciences-sociales",
    "chimie": "sciences",
    "mathematiques": "sciences",
    "architecture": "ingenierie",
    "recherche": "transversal",
}

COURSES: list[dict] = [*TRANSVERSAL_COURSES, *WRITING_COURSES, *DISCIPLINE_COURSES]
COURSES_BY_ID = {c["id"]: c for c in COURSES}

# Modules pédagogiques du cahier des charges (§4.6)
MODULES = {
    "A": "Enseignement académique",
    "B": "Interaction en classe",
    "C": "Vocabulaire scientifique",
    "D": "Communication de la recherche",
    "E": "Rédaction académique",
}

CATEGORY_OF = {
    "lecturing-in-english": "A",
    "classroom-interaction": "B",
    "research-and-publications": "D",
    "academic-writing": "E",
    "medical-english": "C",
    "engineering-computing-english": "C",
    "teaching-science": "C",
    "economics-social-sciences": "C",
}

# Discipline du profil → cours de vocabulaire scientifique (module C)
DOMAIN_COURSE = {
    "medecine": "medical-english",
    "biologie": "teaching-science",
    "physique": "teaching-science",
    "genie": "engineering-computing-english",
    "informatique": "engineering-computing-english",
    "nlp": "engineering-computing-english",
    "economie": "economics-social-sciences",
    "droit": "economics-social-sciences",
    "chimie": "teaching-science",
    "mathematiques": "teaching-science",
    "architecture": "engineering-computing-english",
}

assert set(CATEGORY_OF) == set(COURSES_BY_ID), "chaque cours doit appartenir à un module A–E"


def find_lesson(course_id: str, lesson_id: str) -> tuple[dict, dict, int] | None:
    """(course, lesson, index) or None."""
    course = COURSES_BY_ID.get(course_id)
    if course is None:
        return None
    for index, lesson in enumerate(course["lessons"]):
        if lesson["id"] == lesson_id:
            return course, lesson, index
    return None
