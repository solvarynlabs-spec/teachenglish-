"""Options of the academic profile collected during onboarding (SRS §4.3) and platform roles (SRS §3)."""

# Rôles de la plateforme. « admin » correspond aussi à User.is_admin (gardé synchronisé).
ROLES = {
    "learner": "Apprenant·e",
    "instructor": "Formateur·rice / expert·e de contenu",
    "coordinator": "Coordinateur·rice institutionnel·le",
    "admin": "Administrateur·rice",
}

ACCOUNT_STATUSES = {"active": "Actif", "suspended": "Suspendu"}

OBJECTIVES = {
    "lecturing": "Enseigner en anglais (cours magistraux, TD)",
    "interaction": "Interagir avec les étudiants en anglais",
    "vocabulary": "Maîtriser le vocabulaire de ma discipline",
    "research": "Présenter mes recherches en conférence",
    "writing": "Rédiger des articles et des abstracts",
    "thesis": "Préparer une soutenance de thèse",
    "general": "Renforcer mon anglais académique général",
}

LEARNING_FORMATS = {
    "short": "Leçons courtes (10–15 min)",
    "deep": "Séances approfondies",
    "oral": "Pratique orale avec l’IA",
    "written": "Exercices écrits et corrections",
}

SELF_LEVELS = {
    "unknown": "Je ne sais pas",
    "A1": "A1 · Débutant",
    "A2": "A2 · Élémentaire",
    "B1": "B1 · Intermédiaire",
    "B2": "B2 · Intermédiaire avancé",
    "C1": "C1 · Avancé",
    "C2": "C2 · Maîtrise",
}

MAX_OBJECTIVES = 4
