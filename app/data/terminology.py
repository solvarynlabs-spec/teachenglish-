"""Glossaires éducatifs FR ↔ EN par discipline pour TeachInEnglish."""

from __future__ import annotations

import re
import unicodedata

# Alias historiques → clé canonique
DOMAIN_ALIASES = {
    "general": "pedagogie",
    "sante": "medecine",
    "education": "pedagogie",
    "ingenierie": "genie",
    "finance": "economie",
    "droit": "economie",
}

# Chaque entrée: fr, en, definition_fr, example_en (optionnel)
TERMINOLOGY: dict[str, list[dict[str, str]]] = {
    "pedagogie": [
        {"fr": "transition pédagogique", "en": "signposting", "definition_fr": "Formules qui structurent le discours du cours (annoncer, résumer, enchaîner).", "example_en": "Having established this, let us now derive the next result."},
        {"fr": "cours magistral", "en": "lecture", "definition_fr": "Enseignement oral structuré en amphithéâtre.", "example_en": "Today’s lecture focuses on equilibrium conditions."},
        {"fr": "travaux dirigés", "en": "tutorial / seminar", "definition_fr": "Séance d’application et de discussion encadrée.", "example_en": "In the tutorial we will solve three exercises."},
        {"fr": "travaux pratiques", "en": "lab session / practical", "definition_fr": "Séance expérimentale ou d’application concrète.", "example_en": "Please follow the safety instructions during the lab session."},
        {"fr": "objectif pédagogique", "en": "learning outcome", "definition_fr": "Résultat d’apprentissage attendu.", "example_en": "By the end of this session, you will be able to explain the theorem."},
        {"fr": "question spontanée", "en": "impromptu question", "definition_fr": "Intervention non préparée d’un étudiant pendant la séance.", "example_en": "That’s an excellent impromptu question — let’s address it briefly."},
        {"fr": "diapositive", "en": "slide", "definition_fr": "Support visuel projeté pendant le cours.", "example_en": "As shown on this slide, the variables are interdependent."},
        {"fr": "tableau", "en": "board / whiteboard", "definition_fr": "Support d’écriture pour dérivations et schémas.", "example_en": "Let me write the equation on the board."},
        {"fr": "reformuler", "en": "to rephrase", "definition_fr": "Dire autrement pour clarifier.", "example_en": "Let me rephrase the question more precisely."},
        {"fr": "synthèse", "en": "summary / synthesis", "definition_fr": "Reformulation condensée des points clés.", "example_en": "To summarise, three mechanisms are at play."},
        {"fr": "registre académique", "en": "academic register", "definition_fr": "Niveau de langue adapté à l’université et à la publication.", "example_en": "Prefer a more academic register in your abstract."},
        {"fr": "débattre", "en": "to debate / discuss", "definition_fr": "Échanger des arguments de manière structurée.", "example_en": "We will debate the implications in pairs."},
    ],
    "physique": [
        {"fr": "grandeur", "en": "physical quantity", "definition_fr": "Propriété mesurable d’un système physique.", "example_en": "Force is a vector physical quantity."},
        {"fr": "unité", "en": "unit", "definition_fr": "Référence conventionnelle pour exprimer une mesure.", "example_en": "Express the result in SI units."},
        {"fr": "équation", "en": "equation", "definition_fr": "Relation mathématique entre grandeurs.", "example_en": "Derive the governing equation step by step."},
        {"fr": "dériver", "en": "to derive", "definition_fr": "Obtenir une relation à partir de principes ou d’hypothèses.", "example_en": "We now derive the expression for kinetic energy."},
        {"fr": "hypothèse", "en": "assumption / hypothesis", "definition_fr": "Proposition provisoire servant de base au raisonnement.", "example_en": "Under the assumption of steady state…"},
        {"fr": "équilibre", "en": "equilibrium", "definition_fr": "État où les forces ou flux net sont nuls.", "example_en": "The system reaches thermal equilibrium."},
        {"fr": "vecteur", "en": "vector", "definition_fr": "Grandeur définie par module, direction et sens.", "example_en": "Resolve the vector into its components."},
        {"fr": "champ", "en": "field", "definition_fr": "Grandeur définie en chaque point de l’espace.", "example_en": "Sketch the electric field lines."},
        {"fr": "conservation", "en": "conservation", "definition_fr": "Principe selon lequel une grandeur reste constante.", "example_en": "Apply conservation of energy."},
        {"fr": "approximation", "en": "approximation", "definition_fr": "Simplification contrôlée d’un modèle.", "example_en": "This approximation is valid at low Reynolds number."},
        {"fr": "incertitude", "en": "uncertainty", "definition_fr": "Marge d’erreur associée à une mesure.", "example_en": "Report the measurement with its uncertainty."},
        {"fr": "spectre", "en": "spectrum", "definition_fr": "Distribution d’une grandeur selon une variable (énergie, fréquence…).", "example_en": "Analyse the emission spectrum."},
    ],
    "medecine": [
        {"fr": "diagnostic", "en": "diagnosis", "definition_fr": "Identification d’une pathologie à partir de signes et examens.", "example_en": "An early diagnosis improves outcomes."},
        {"fr": "symptôme", "en": "symptom", "definition_fr": "Manifestation subjective d’une maladie.", "example_en": "Fever is a common symptom."},
        {"fr": "traitement", "en": "treatment", "definition_fr": "Ensemble des mesures thérapeutiques.", "example_en": "The treatment lasts six weeks."},
        {"fr": "ordonnance", "en": "prescription", "definition_fr": "Document médical autorisant un médicament.", "example_en": "The doctor wrote a prescription."},
        {"fr": "posologie", "en": "dosage", "definition_fr": "Quantité et rythme d’administration d’un médicament.", "example_en": "Follow the recommended dosage carefully."},
        {"fr": "effet indésirable", "en": "side effect / adverse effect", "definition_fr": "Effet non souhaité d’un traitement.", "example_en": "Nausea is a possible side effect."},
        {"fr": "pronostic", "en": "prognosis", "definition_fr": "Évolution probable d’une maladie.", "example_en": "The prognosis is generally good."},
        {"fr": "prévention", "en": "prevention", "definition_fr": "Actions visant à éviter l’apparition d’une maladie.", "example_en": "Prevention is essential in public health."},
        {"fr": "comorbidité", "en": "comorbidity", "definition_fr": "Présence simultanée de plusieurs pathologies.", "example_en": "Diabetes is a frequent comorbidity."},
        {"fr": "rémission", "en": "remission", "definition_fr": "Atténuation ou disparition temporaire des signes.", "example_en": "The patient is in remission."},
        {"fr": "vaccination", "en": "vaccination", "definition_fr": "Administration d’un vaccin pour immuniser.", "example_en": "Vaccination reduces severe cases."},
        {"fr": "consentement éclairé", "en": "informed consent", "definition_fr": "Accord du patient après information claire.", "example_en": "Informed consent is required before surgery."},
    ],
    "genie": [
        {"fr": "cahier des charges", "en": "specifications / requirements document", "definition_fr": "Document décrivant besoins et contraintes.", "example_en": "Update the technical specifications."},
        {"fr": "prototype", "en": "prototype", "definition_fr": "Version expérimentale d’un système.", "example_en": "Test the prototype under real conditions."},
        {"fr": "tolérance", "en": "tolerance", "definition_fr": "Écart admissible par rapport à une valeur nominale.", "example_en": "Check dimensional tolerances."},
        {"fr": "contrainte", "en": "constraint", "definition_fr": "Limitation technique, économique ou réglementaire.", "example_en": "Weight is a major design constraint."},
        {"fr": "résistance des matériaux", "en": "strength of materials", "definition_fr": "Étude du comportement mécanique des structures.", "example_en": "Apply strength of materials to the beam."},
        {"fr": "charge", "en": "load", "definition_fr": "Force ou pression appliquée à une structure.", "example_en": "Calculate the dead load and live load."},
        {"fr": "fondation", "en": "foundation", "definition_fr": "Ouvrage transmettant les charges au sol.", "example_en": "The foundation design depends on soil bearing capacity."},
        {"fr": "norme", "en": "standard", "definition_fr": "Référentiel technique reconnu.", "example_en": "Comply with ISO standards."},
        {"fr": "simulation", "en": "simulation", "definition_fr": "Modélisation du comportement d’un système.", "example_en": "Run a structural simulation."},
        {"fr": "fiabilité", "en": "reliability", "definition_fr": "Aptitude à fonctionner sans défaillance.", "example_en": "Reliability testing is mandatory."},
        {"fr": "sécurité", "en": "safety", "definition_fr": "Ensemble des mesures contre les risques.", "example_en": "Safety requirements come first."},
        {"fr": "cycle de vie", "en": "life cycle", "definition_fr": "Étapes d’un produit de la conception au retrait.", "example_en": "Consider the full product life cycle."},
    ],
    "economie": [
        {"fr": "offre", "en": "supply", "definition_fr": "Quantité de biens ou services proposés sur un marché.", "example_en": "An increase in supply lowers the equilibrium price."},
        {"fr": "demande", "en": "demand", "definition_fr": "Quantité désirée à un prix donné.", "example_en": "Demand is elastic in this market."},
        {"fr": "inflation", "en": "inflation", "definition_fr": "Hausse générale et durable des prix.", "example_en": "Inflation erodes purchasing power."},
        {"fr": "PIB", "en": "GDP", "definition_fr": "Mesure de la production de richesses d’une économie.", "example_en": "Real GDP growth slowed last quarter."},
        {"fr": "externalité", "en": "externality", "definition_fr": "Effet non compensé d’une activité sur des tiers.", "example_en": "Pollution is a negative externality."},
        {"fr": "élasticité", "en": "elasticity", "definition_fr": "Sensibilité d’une variable à la variation d’une autre.", "example_en": "Price elasticity of demand is high."},
        {"fr": "équilibre de marché", "en": "market equilibrium", "definition_fr": "Situation où offre et demande s’égalisent.", "example_en": "The market reaches a new equilibrium."},
        {"fr": "politique monétaire", "en": "monetary policy", "definition_fr": "Actions de la banque centrale sur la monnaie et le crédit.", "example_en": "Monetary policy aims to stabilize inflation."},
        {"fr": "coût d’opportunité", "en": "opportunity cost", "definition_fr": "Valeur de la meilleure alternative renoncée.", "example_en": "Consider the opportunity cost of investing here."},
        {"fr": "avantage comparatif", "en": "comparative advantage", "definition_fr": "Spécialisation selon le moindre coût relatif.", "example_en": "Trade follows comparative advantage."},
        {"fr": "marge", "en": "margin", "definition_fr": "Écart entre coût et prix / résultat relatif.", "example_en": "The profit margin improved."},
        {"fr": "investissement", "en": "investment", "definition_fr": "Affectation de ressources en vue d’un rendement futur.", "example_en": "Public investment supports growth."},
    ],
    "biologie": [
        {"fr": "cellule", "en": "cell", "definition_fr": "Unité structurale et fonctionnelle du vivant.", "example_en": "The cell membrane regulates transport."},
        {"fr": "gène", "en": "gene", "definition_fr": "Unité d’information héréditaire sur l’ADN.", "example_en": "This gene encodes a transport protein."},
        {"fr": "protéine", "en": "protein", "definition_fr": "Macromolécule composée d’acides aminés.", "example_en": "Protein folding determines function."},
        {"fr": "métabolisme", "en": "metabolism", "definition_fr": "Ensemble des réactions biochimiques d’un organisme.", "example_en": "Metabolism converts nutrients into energy."},
        {"fr": "écosystème", "en": "ecosystem", "definition_fr": "Communauté d’organismes et leur environnement.", "example_en": "Biodiversity stabilizes the ecosystem."},
        {"fr": "photosynthèse", "en": "photosynthesis", "definition_fr": "Conversion de l’énergie lumineuse en énergie chimique.", "example_en": "Photosynthesis occurs in chloroplasts."},
        {"fr": "homéostasie", "en": "homeostasis", "definition_fr": "Maintien d’un milieu intérieur stable.", "example_en": "Homeostasis keeps body temperature constant."},
        {"fr": "mutation", "en": "mutation", "definition_fr": "Modification de la séquence génétique.", "example_en": "A point mutation can alter the phenotype."},
        {"fr": "enzyme", "en": "enzyme", "definition_fr": "Catalyseur biologique des réactions.", "example_en": "The enzyme lowers the activation energy."},
        {"fr": "phénotype", "en": "phenotype", "definition_fr": "Traits observables d’un organisme.", "example_en": "The phenotype depends on genotype and environment."},
        {"fr": "sélection naturelle", "en": "natural selection", "definition_fr": "Différentiel de survie et de reproduction lié aux traits.", "example_en": "Natural selection favours advantageous traits."},
        {"fr": "voie de signalisation", "en": "signalling pathway", "definition_fr": "Cascade moléculaire transmettant un signal cellulaire.", "example_en": "Inhibit this signalling pathway in the assay."},
    ],
    "informatique": [
        {"fr": "algorithme", "en": "algorithm", "definition_fr": "Suite d’instructions pour résoudre un problème.", "example_en": "Explain the sorting algorithm step by step."},
        {"fr": "base de données", "en": "database", "definition_fr": "Ensemble structuré de données accessibles.", "example_en": "Store the records in a database."},
        {"fr": "interface", "en": "interface", "definition_fr": "Point de contact entre systèmes ou avec l’utilisateur.", "example_en": "The user interface must be clear."},
        {"fr": "protocole", "en": "protocol", "definition_fr": "Ensemble de règles d’échange de données.", "example_en": "HTTPS is a secure protocol."},
        {"fr": "api", "en": "API", "definition_fr": "Interface de programmation permettant d’utiliser un service.", "example_en": "Call the REST API endpoint."},
        {"fr": "débogage", "en": "debugging", "definition_fr": "Identification et correction d’erreurs.", "example_en": "Debugging took longer than expected."},
        {"fr": "déploiement", "en": "deployment", "definition_fr": "Mise en production d’une application.", "example_en": "Deployment is scheduled for Friday."},
        {"fr": "latence", "en": "latency", "definition_fr": "Délai de transmission ou de réponse.", "example_en": "High latency affects user experience."},
        {"fr": "scalabilité", "en": "scalability", "definition_fr": "Capacité à supporter une charge croissante.", "example_en": "Cloud architecture improves scalability."},
        {"fr": "authentification", "en": "authentication", "definition_fr": "Vérification de l’identité d’un utilisateur.", "example_en": "Enable two-factor authentication."},
        {"fr": "chiffrement", "en": "encryption", "definition_fr": "Transformation de données pour les rendre illisibles sans clé.", "example_en": "Encryption protects sensitive data."},
        {"fr": "complexité", "en": "complexity", "definition_fr": "Mesure des ressources nécessaires à un algorithme.", "example_en": "Discuss the time complexity of the algorithm."},
    ],
    "nlp": [
        {"fr": "traitement automatique du langage", "en": "natural language processing (NLP)", "definition_fr": "Méthodes pour analyser et générer le langage humain.", "example_en": "NLP powers terminology extraction from corpora."},
        {"fr": "tokenisation", "en": "tokenization", "definition_fr": "Découpage d’un texte en unités.", "example_en": "Tokenization is the first step before term matching."},
        {"fr": "lemme", "en": "lemma", "definition_fr": "Forme canonique d’un mot.", "example_en": "Map variants to the same lemma in the glossary."},
        {"fr": "lemmatisation", "en": "lemmatization", "definition_fr": "Réduction des formes fléchies à leur lemme.", "example_en": "Lemmatization improves FR↔EN term lookup."},
        {"fr": "étiquetage morphosyntaxique", "en": "POS tagging", "definition_fr": "Attribution d’une catégorie grammaticale à chaque token.", "example_en": "POS tagging helps filter candidate terms."},
        {"fr": "entité nommée", "en": "named entity", "definition_fr": "Mention d’une entité (personne, organisation, lieu…).", "example_en": "Extract named entities from the abstract."},
        {"fr": "reconnaissance d’entités nommées", "en": "named entity recognition (NER)", "definition_fr": "Détection et typage des entités nommées.", "example_en": "NER can highlight domain-specific concepts."},
        {"fr": "plongement lexical", "en": "word embedding", "definition_fr": "Représentation vectorielle capturant des similarités de sens.", "example_en": "Embeddings cluster near-synonyms in terminology space."},
        {"fr": "modèle de langage", "en": "language model", "definition_fr": "Modèle estimant la probabilité de suites de tokens.", "example_en": "A language model can suggest academic paraphrases."},
        {"fr": "extraction terminologique", "en": "term extraction", "definition_fr": "Identification automatique de termes candidats.", "example_en": "Term extraction builds a draft glossary from papers."},
        {"fr": "désambiguïsation", "en": "word sense disambiguation", "definition_fr": "Choix du sens correct selon le contexte.", "example_en": "Disambiguation separates everyday and technical senses."},
        {"fr": "corpus", "en": "corpus", "definition_fr": "Collection de textes pour l’analyse ou l’apprentissage.", "example_en": "Build a domain corpus before defining terms."},
        {"fr": "annotation", "en": "annotation", "definition_fr": "Marquage d’informations linguistiques.", "example_en": "Annotation quality drives NER performance."},
        {"fr": "ontologie", "en": "ontology", "definition_fr": "Représentation structurée de concepts et relations.", "example_en": "Link glossary terms to an ontology."},
        {"fr": "similarité sémantique", "en": "semantic similarity", "definition_fr": "Proximité de sens entre mots ou textes.", "example_en": "Semantic similarity ranks glossary candidates."},
        {"fr": "analyse syntaxique", "en": "parsing", "definition_fr": "Analyse de la structure grammaticale d’une phrase.", "example_en": "Dependency parsing reveals term modifiers."},
    ],
}


def resolve_domain(domain: str) -> str:
    key = (domain or "pedagogie").strip().lower()
    key = DOMAIN_ALIASES.get(key, key)
    if key not in TERMINOLOGY:
        key = "pedagogie"
    return key


def get_terms(domain: str) -> list[dict[str, str]]:
    return list(TERMINOLOGY[resolve_domain(domain)])


ORG_TERMS_IN_PROMPT = 20


def format_glossary_for_prompt(domain: str, limit: int = 12, extra: list[dict] | None = None) -> str:
    """Built-in glossary of `domain`, preceded by the institution's own terms for that domain."""
    key = resolve_domain(domain)
    own = [t for t in (extra or []) if t["domain"] == key][:ORG_TERMS_IN_PROMPT]
    terms = own + get_terms(domain)[:limit]
    if not terms:
        return ""
    lines = ["Discipline glossary (reference FR↔EN equivalents for this platform):"]
    for item in terms:
        lines.append(f"- {item['fr']} ↔ {item['en']}: {item['definition_fr']}")
    lines.append(
        "These equivalents are authoritative: when one of these terms comes up, use the glossary equivalent "
        "and do not replace it with another translation. For terms outside the glossary, mark any uncertainty."
    )
    return "\n".join(lines)


def _normalize(text: str) -> str:
    """Lowercase, strip accents and unify apostrophes for matching."""
    text = unicodedata.normalize("NFKD", text.replace("’", "'").lower())
    return "".join(ch for ch in text if not unicodedata.combining(ch))


def _variants(item: dict[str, str]) -> list[str]:
    variants = [item["fr"], *(part.strip() for part in item["en"].split("/"))]
    return [_normalize(v) for v in variants if v.strip()]


def _all_entries(extra: list[dict] | None):
    """(domain, entry) pairs: the institution's terms first, so they win over built-in ones."""
    for item in extra or []:
        yield item["domain"], item
    for dom, items in TERMINOLOGY.items():
        for item in items:
            yield dom, item


def find_terms_in_text(text: str, limit: int = 6, extra: list[dict] | None = None) -> list[dict]:
    """Glossary entries (all domains) whose FR or EN form appears as whole words in `text`."""
    haystack = _normalize(text or "")
    if not haystack.strip():
        return []
    matches: list[tuple[int, dict]] = []
    seen: set[tuple[str, str]] = set()
    for dom, item in _all_entries(extra):
        key = _normalize(item["fr"])
        if key in seen:
            continue
        for variant in _variants(item):
            if re.search(rf"(?<!\w){re.escape(variant)}(?!\w)", haystack):
                seen.add(key)
                matches.append((len(variant), {**item, "domain": dom}))
                break
    # Longest (most specific) matches first, e.g. "cahier des charges" before "unité" (stable sort:
    # at equal length the institution's term stays first).
    matches.sort(key=lambda pair: -pair[0])
    return [item for _, item in matches[:limit]]


def format_matched_terms_for_prompt(text: str, extra: list[dict] | None = None) -> str:
    terms = find_terms_in_text(text, extra=extra)
    if not terms:
        return ""
    lines = ["Glossary entries matching the learner's message (authoritative — use exactly these equivalents):"]
    for item in terms:
        lines.append(f"- {item['fr']} ↔ {item['en']} [{item['domain']}]: {item['definition_fr']}")
    return "\n".join(lines)


def search_terms(query: str, domain: str | None = None, extra: list[dict] | None = None) -> list[dict]:
    q = (query or "").strip().lower()
    if domain:
        domains = [resolve_domain(domain)]
    else:
        domains = list(TERMINOLOGY)
    results = []
    for item in extra or []:
        blob = f"{item['fr']} {item['en']} {item['definition_fr']}".lower()
        if item["domain"] in domains and (not q or q in blob):
            results.append(dict(item))
    for dom in domains:
        for item in TERMINOLOGY[dom]:
            blob = f"{item['fr']} {item['en']} {item['definition_fr']}".lower()
            if not q or q in blob:
                results.append({"domain": dom, **item})
    return results
