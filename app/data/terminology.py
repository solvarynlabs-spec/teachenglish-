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
}

# Chaque entrée: fr, en, definition_fr, definition_en, example_en (optionnel)
TERMINOLOGY: dict[str, list[dict[str, str]]] = {
    "pedagogie": [
        {"fr": "transition pédagogique", "en": "signposting", "definition_fr": "Formules qui structurent le discours du cours (annoncer, résumer, enchaîner).", "definition_en": "Phrases that structure a lecture: announcing, summarising and moving on.", "example_en": "Having established this, let us now derive the next result."},
        {"fr": "cours magistral", "en": "lecture", "definition_fr": "Enseignement oral structuré en amphithéâtre.", "definition_en": "Structured oral teaching delivered in a lecture hall.", "example_en": "Today’s lecture focuses on equilibrium conditions."},
        {"fr": "travaux dirigés", "en": "tutorial / seminar", "definition_fr": "Séance d’application et de discussion encadrée.", "definition_en": "Guided session for applying and discussing the course content.", "example_en": "In the tutorial we will solve three exercises."},
        {"fr": "travaux pratiques", "en": "lab session / practical", "definition_fr": "Séance expérimentale ou d’application concrète.", "definition_en": "Hands-on or experimental session.", "example_en": "Please follow the safety instructions during the lab session."},
        {"fr": "objectif pédagogique", "en": "learning outcome", "definition_fr": "Résultat d’apprentissage attendu.", "definition_en": "What students are expected to be able to do after the session.", "example_en": "By the end of this session, you will be able to explain the theorem."},
        {"fr": "question spontanée", "en": "impromptu question", "definition_fr": "Intervention non préparée d’un étudiant pendant la séance.", "definition_en": "An unprepared question asked by a student during class.", "example_en": "That’s an excellent impromptu question — let’s address it briefly."},
        {"fr": "diapositive", "en": "slide", "definition_fr": "Support visuel projeté pendant le cours.", "definition_en": "Visual support projected during the lecture.", "example_en": "As shown on this slide, the variables are interdependent."},
        {"fr": "tableau", "en": "board / whiteboard", "definition_fr": "Support d’écriture pour dérivations et schémas.", "definition_en": "Writing surface used for derivations and diagrams.", "example_en": "Let me write the equation on the board."},
        {"fr": "reformuler", "en": "to rephrase", "definition_fr": "Dire autrement pour clarifier.", "definition_en": "To say something differently in order to clarify it.", "example_en": "Let me rephrase the question more precisely."},
        {"fr": "synthèse", "en": "summary / synthesis", "definition_fr": "Reformulation condensée des points clés.", "definition_en": "A condensed restatement of the key points.", "example_en": "To summarise, three mechanisms are at play."},
        {"fr": "registre académique", "en": "academic register", "definition_fr": "Niveau de langue adapté à l’université et à la publication.", "definition_en": "The level of language suited to university teaching and publication.", "example_en": "Prefer a more academic register in your abstract."},
        {"fr": "débattre", "en": "to debate / discuss", "definition_fr": "Échanger des arguments de manière structurée.", "definition_en": "To exchange arguments in a structured way.", "example_en": "We will debate the implications in pairs."},
        {"fr": "conférence plénière", "en": "keynote lecture", "definition_fr": "Conférence principale donnée par un invité de marque devant tous les participants.", "definition_en": "The main lecture given by a distinguished speaker to all participants.", "example_en": "Professor Ayadi will give the keynote lecture tomorrow morning."},
        {"fr": "questionnaire / quiz", "en": "quiz", "definition_fr": "Courte série de questions pour vérifier les acquis.", "definition_en": "A short set of questions used to check what students have learned.", "example_en": "We will start with a five-minute quiz on last week's lecture."},
    ],
    "physique": [
        {"fr": "grandeur", "en": "physical quantity", "definition_fr": "Propriété mesurable d’un système physique.", "definition_en": "A measurable property of a physical system.", "example_en": "Force is a vector physical quantity."},
        {"fr": "unité", "en": "unit", "definition_fr": "Référence conventionnelle pour exprimer une mesure.", "definition_en": "A conventional reference used to express a measurement.", "example_en": "Express the result in SI units."},
        {"fr": "équation", "en": "equation", "definition_fr": "Relation mathématique entre grandeurs.", "definition_en": "A mathematical relationship between quantities.", "example_en": "Derive the governing equation step by step."},
        {"fr": "dériver", "en": "to derive", "definition_fr": "Obtenir une relation à partir de principes ou d’hypothèses.", "definition_en": "To obtain a relationship from principles or assumptions.", "example_en": "We now derive the expression for kinetic energy."},
        {"fr": "hypothèse", "en": "assumption / hypothesis", "definition_fr": "Proposition provisoire servant de base au raisonnement.", "definition_en": "A provisional statement used as a basis for reasoning.", "example_en": "Under the assumption of steady state…"},
        {"fr": "équilibre", "en": "equilibrium", "definition_fr": "État où les forces ou flux net sont nuls.", "definition_en": "A state in which net forces or fluxes are zero.", "example_en": "The system reaches thermal equilibrium."},
        {"fr": "vecteur", "en": "vector", "definition_fr": "Grandeur définie par module, direction et sens.", "definition_en": "A quantity defined by its magnitude and direction.", "example_en": "Resolve the vector into its components."},
        {"fr": "champ", "en": "field", "definition_fr": "Grandeur définie en chaque point de l’espace.", "definition_en": "A quantity defined at every point in space.", "example_en": "Sketch the electric field lines."},
        {"fr": "conservation", "en": "conservation", "definition_fr": "Principe selon lequel une grandeur reste constante.", "definition_en": "The principle that a quantity remains constant over time.", "example_en": "Apply conservation of energy."},
        {"fr": "approximation", "en": "approximation", "definition_fr": "Simplification contrôlée d’un modèle.", "definition_en": "A controlled simplification of a model.", "example_en": "This approximation is valid at low Reynolds number."},
        {"fr": "incertitude", "en": "uncertainty", "definition_fr": "Marge d’erreur associée à une mesure.", "definition_en": "The margin of error associated with a measurement.", "example_en": "Report the measurement with its uncertainty."},
        {"fr": "spectre", "en": "spectrum", "definition_fr": "Distribution d’une grandeur selon une variable (énergie, fréquence…).", "definition_en": "The distribution of a quantity over a variable such as energy or frequency.", "example_en": "Analyse the emission spectrum."},
        {"fr": "énergie cinétique", "en": "kinetic energy", "definition_fr": "Énergie que possède un corps du fait de son mouvement.", "definition_en": "The energy a body has because of its motion.", "example_en": "Kinetic energy is proportional to the square of the velocity."},
        {"fr": "mécanique quantique", "en": "quantum mechanics", "definition_fr": "Théorie décrivant le comportement de la matière à l'échelle atomique.", "definition_en": "The theory that describes the behaviour of matter at the atomic scale.", "example_en": "Quantum mechanics explains the discrete energy levels of atoms."},
    ],
    "medecine": [
        {"fr": "diagnostic", "en": "diagnosis", "definition_fr": "Identification d’une pathologie à partir de signes et examens.", "definition_en": "Identifying a disease from signs, symptoms and tests.", "example_en": "An early diagnosis improves outcomes."},
        {"fr": "symptôme", "en": "symptom", "definition_fr": "Manifestation subjective d’une maladie.", "definition_en": "A subjective manifestation of a disease reported by the patient.", "example_en": "Fever is a common symptom."},
        {"fr": "traitement", "en": "treatment", "definition_fr": "Ensemble des mesures thérapeutiques.", "definition_en": "The set of therapeutic measures given to a patient.", "example_en": "The treatment lasts six weeks."},
        {"fr": "ordonnance", "en": "prescription", "definition_fr": "Document médical autorisant un médicament.", "definition_en": "A medical document authorising a medicine.", "example_en": "The doctor wrote a prescription."},
        {"fr": "posologie", "en": "dosage", "definition_fr": "Quantité et rythme d’administration d’un médicament.", "definition_en": "The amount and frequency at which a medicine is given.", "example_en": "Follow the recommended dosage carefully."},
        {"fr": "effet indésirable", "en": "side effect / adverse effect", "definition_fr": "Effet non souhaité d’un traitement.", "definition_en": "An unwanted effect of a treatment.", "example_en": "Nausea is a possible side effect."},
        {"fr": "pronostic", "en": "prognosis", "definition_fr": "Évolution probable d’une maladie.", "definition_en": "The likely course of a disease.", "example_en": "The prognosis is generally good."},
        {"fr": "prévention", "en": "prevention", "definition_fr": "Actions visant à éviter l’apparition d’une maladie.", "definition_en": "Actions taken to stop a disease from occurring.", "example_en": "Prevention is essential in public health."},
        {"fr": "comorbidité", "en": "comorbidity", "definition_fr": "Présence simultanée de plusieurs pathologies.", "definition_en": "The presence of several diseases at the same time.", "example_en": "Diabetes is a frequent comorbidity."},
        {"fr": "rémission", "en": "remission", "definition_fr": "Atténuation ou disparition temporaire des signes.", "definition_en": "A temporary reduction or disappearance of signs of disease.", "example_en": "The patient is in remission."},
        {"fr": "vaccination", "en": "vaccination", "definition_fr": "Administration d’un vaccin pour immuniser.", "definition_en": "Giving a vaccine to produce immunity.", "example_en": "Vaccination reduces severe cases."},
        {"fr": "consentement éclairé", "en": "informed consent", "definition_fr": "Accord du patient après information claire.", "definition_en": "A patient's agreement given after clear information.", "example_en": "Informed consent is required before surgery."},
        {"fr": "radiographie", "en": "X-ray", "definition_fr": "Image du corps obtenue grâce aux rayons X.", "definition_en": "An image of the inside of the body produced with X-rays.", "example_en": "The X-ray shows a fracture of the left wrist."},
        {"fr": "insuffisance rénale", "en": "kidney failure", "definition_fr": "Incapacité des reins à filtrer correctement le sang.", "definition_en": "The inability of the kidneys to filter the blood properly.", "example_en": "Chronic kidney failure may require dialysis."},
        {"fr": "quarantaine", "en": "quarantine", "definition_fr": "Isolement temporaire de personnes exposées à une maladie contagieuse.", "definition_en": "The temporary isolation of people exposed to a contagious disease.", "example_en": "Travellers were placed in quarantine for fourteen days."},
    ],
    "genie": [
        {"fr": "cahier des charges", "en": "specifications / requirements document", "definition_fr": "Document décrivant besoins et contraintes.", "definition_en": "A document describing needs and constraints.", "example_en": "Update the technical specifications."},
        {"fr": "prototype", "en": "prototype", "definition_fr": "Version expérimentale d’un système.", "definition_en": "An experimental version of a system.", "example_en": "Test the prototype under real conditions."},
        {"fr": "tolérance", "en": "tolerance", "definition_fr": "Écart admissible par rapport à une valeur nominale.", "definition_en": "The permissible deviation from a nominal value.", "example_en": "Check dimensional tolerances."},
        {"fr": "contrainte", "en": "constraint", "definition_fr": "Limitation technique, économique ou réglementaire.", "definition_en": "A technical, economic or regulatory limitation.", "example_en": "Weight is a major design constraint."},
        {"fr": "résistance des matériaux", "en": "strength of materials", "definition_fr": "Étude du comportement mécanique des structures.", "definition_en": "The study of how structures behave under mechanical stress.", "example_en": "Apply strength of materials to the beam."},
        {"fr": "charge", "en": "load", "definition_fr": "Force ou pression appliquée à une structure.", "definition_en": "A force or pressure applied to a structure.", "example_en": "Calculate the dead load and live load."},
        {"fr": "fondation", "en": "foundation", "definition_fr": "Ouvrage transmettant les charges au sol.", "definition_en": "The structure that transfers loads to the ground.", "example_en": "The foundation design depends on soil bearing capacity."},
        {"fr": "norme", "en": "standard", "definition_fr": "Référentiel technique reconnu.", "definition_en": "A recognised technical reference.", "example_en": "Comply with ISO standards."},
        {"fr": "simulation", "en": "simulation", "definition_fr": "Modélisation du comportement d’un système.", "definition_en": "Modelling how a system behaves.", "example_en": "Run a structural simulation."},
        {"fr": "fiabilité", "en": "reliability", "definition_fr": "Aptitude à fonctionner sans défaillance.", "definition_en": "The ability to operate without failure.", "example_en": "Reliability testing is mandatory."},
        {"fr": "sécurité", "en": "safety", "definition_fr": "Ensemble des mesures contre les risques.", "definition_en": "The set of measures taken against risks.", "example_en": "Safety requirements come first."},
        {"fr": "cycle de vie", "en": "life cycle", "definition_fr": "Étapes d’un produit de la conception au retrait.", "definition_en": "The stages of a product from design to withdrawal.", "example_en": "Consider the full product life cycle."},
    ],
    "economie": [
        {"fr": "offre", "en": "supply", "definition_fr": "Quantité de biens ou services proposés sur un marché.", "definition_en": "The quantity of goods or services offered on a market.", "example_en": "An increase in supply lowers the equilibrium price."},
        {"fr": "demande", "en": "demand", "definition_fr": "Quantité désirée à un prix donné.", "definition_en": "The quantity desired at a given price.", "example_en": "Demand is elastic in this market."},
        {"fr": "inflation", "en": "inflation", "definition_fr": "Hausse générale et durable des prix.", "definition_en": "A general and sustained rise in prices.", "example_en": "Inflation erodes purchasing power."},
        {"fr": "PIB", "en": "GDP", "definition_fr": "Mesure de la production de richesses d’une économie.", "definition_en": "A measure of the wealth produced by an economy.", "example_en": "Real GDP growth slowed last quarter."},
        {"fr": "externalité", "en": "externality", "definition_fr": "Effet non compensé d’une activité sur des tiers.", "definition_en": "An uncompensated effect of an activity on third parties.", "example_en": "Pollution is a negative externality."},
        {"fr": "élasticité", "en": "elasticity", "definition_fr": "Sensibilité d’une variable à la variation d’une autre.", "definition_en": "How sensitive one variable is to changes in another.", "example_en": "Price elasticity of demand is high."},
        {"fr": "équilibre de marché", "en": "market equilibrium", "definition_fr": "Situation où offre et demande s’égalisent.", "definition_en": "The point where supply equals demand.", "example_en": "The market reaches a new equilibrium."},
        {"fr": "politique monétaire", "en": "monetary policy", "definition_fr": "Actions de la banque centrale sur la monnaie et le crédit.", "definition_en": "Central bank actions on money and credit.", "example_en": "Monetary policy aims to stabilize inflation."},
        {"fr": "coût d’opportunité", "en": "opportunity cost", "definition_fr": "Valeur de la meilleure alternative renoncée.", "definition_en": "The value of the best alternative given up.", "example_en": "Consider the opportunity cost of investing here."},
        {"fr": "avantage comparatif", "en": "comparative advantage", "definition_fr": "Spécialisation selon le moindre coût relatif.", "definition_en": "Specialising where one's relative cost is lowest.", "example_en": "Trade follows comparative advantage."},
        {"fr": "marge", "en": "margin", "definition_fr": "Écart entre coût et prix / résultat relatif.", "definition_en": "The difference between cost and price; a relative result.", "example_en": "The profit margin improved."},
        {"fr": "investissement", "en": "investment", "definition_fr": "Affectation de ressources en vue d’un rendement futur.", "definition_en": "Allocating resources in expectation of a future return.", "example_en": "Public investment supports growth."},
        {"fr": "indicateur clé de performance", "en": "key performance indicator (KPI)", "definition_fr": "Mesure chiffrée qui suit l'atteinte d'un objectif.", "definition_en": "A measurable value that tracks progress towards a goal.", "example_en": "Customer retention is our main key performance indicator."},
        {"fr": "jeu à somme nulle", "en": "zero-sum game", "definition_fr": "Situation où le gain de l'un équivaut exactement à la perte de l'autre.", "definition_en": "A situation in which one party's gain equals the other party's loss.", "example_en": "International trade is not a zero-sum game."},
    ],
    "biologie": [
        {"fr": "cellule", "en": "cell", "definition_fr": "Unité structurale et fonctionnelle du vivant.", "definition_en": "The basic structural and functional unit of living things.", "example_en": "The cell membrane regulates transport."},
        {"fr": "gène", "en": "gene", "definition_fr": "Unité d’information héréditaire sur l’ADN.", "definition_en": "A unit of hereditary information carried by DNA.", "example_en": "This gene encodes a transport protein."},
        {"fr": "protéine", "en": "protein", "definition_fr": "Macromolécule composée d’acides aminés.", "definition_en": "A macromolecule made of amino acids.", "example_en": "Protein folding determines function."},
        {"fr": "métabolisme", "en": "metabolism", "definition_fr": "Ensemble des réactions biochimiques d’un organisme.", "definition_en": "All the biochemical reactions of an organism.", "example_en": "Metabolism converts nutrients into energy."},
        {"fr": "écosystème", "en": "ecosystem", "definition_fr": "Communauté d’organismes et leur environnement.", "definition_en": "A community of organisms and their environment.", "example_en": "Biodiversity stabilizes the ecosystem."},
        {"fr": "photosynthèse", "en": "photosynthesis", "definition_fr": "Conversion de l’énergie lumineuse en énergie chimique.", "definition_en": "The conversion of light energy into chemical energy.", "example_en": "Photosynthesis occurs in chloroplasts."},
        {"fr": "homéostasie", "en": "homeostasis", "definition_fr": "Maintien d’un milieu intérieur stable.", "definition_en": "Keeping a stable internal environment.", "example_en": "Homeostasis keeps body temperature constant."},
        {"fr": "mutation", "en": "mutation", "definition_fr": "Modification de la séquence génétique.", "definition_en": "A change in the genetic sequence.", "example_en": "A point mutation can alter the phenotype."},
        {"fr": "enzyme", "en": "enzyme", "definition_fr": "Catalyseur biologique des réactions.", "definition_en": "A biological catalyst of reactions.", "example_en": "The enzyme lowers the activation energy."},
        {"fr": "phénotype", "en": "phenotype", "definition_fr": "Traits observables d’un organisme.", "definition_en": "The observable traits of an organism.", "example_en": "The phenotype depends on genotype and environment."},
        {"fr": "sélection naturelle", "en": "natural selection", "definition_fr": "Différentiel de survie et de reproduction lié aux traits.", "definition_en": "Differential survival and reproduction linked to traits.", "example_en": "Natural selection favours advantageous traits."},
        {"fr": "voie de signalisation", "en": "signalling pathway", "definition_fr": "Cascade moléculaire transmettant un signal cellulaire.", "definition_en": "A molecular cascade that transmits a signal within a cell.", "example_en": "Inhibit this signalling pathway in the assay."},
        {"fr": "zygote", "en": "zygote", "definition_fr": "Cellule issue de la fusion de deux gamètes.", "definition_en": "The cell formed by the fusion of two gametes.", "example_en": "The zygote divides to form an embryo."},
        {"fr": "xénobiotique", "en": "xenobiotic", "definition_fr": "Substance étrangère à l'organisme (médicament, polluant…).", "definition_en": "A substance foreign to the organism, such as a drug or pollutant.", "example_en": "The liver metabolises most xenobiotics."},
    ],
    "informatique": [
        {"fr": "algorithme", "en": "algorithm", "definition_fr": "Suite d’instructions pour résoudre un problème.", "definition_en": "A sequence of instructions that solves a problem.", "example_en": "Explain the sorting algorithm step by step."},
        {"fr": "base de données", "en": "database", "definition_fr": "Ensemble structuré de données accessibles.", "definition_en": "A structured, accessible collection of data.", "example_en": "Store the records in a database."},
        {"fr": "interface", "en": "interface", "definition_fr": "Point de contact entre systèmes ou avec l’utilisateur.", "definition_en": "A point of contact between systems or with the user.", "example_en": "The user interface must be clear."},
        {"fr": "protocole", "en": "protocol", "definition_fr": "Ensemble de règles d’échange de données.", "definition_en": "A set of rules for exchanging data.", "example_en": "HTTPS is a secure protocol."},
        {"fr": "api", "en": "API", "definition_fr": "Interface de programmation permettant d’utiliser un service.", "definition_en": "A programming interface for using a service.", "example_en": "Call the REST API endpoint."},
        {"fr": "débogage", "en": "debugging", "definition_fr": "Identification et correction d’erreurs.", "definition_en": "Finding and fixing errors.", "example_en": "Debugging took longer than expected."},
        {"fr": "déploiement", "en": "deployment", "definition_fr": "Mise en production d’une application.", "definition_en": "Putting an application into production.", "example_en": "Deployment is scheduled for Friday."},
        {"fr": "latence", "en": "latency", "definition_fr": "Délai de transmission ou de réponse.", "definition_en": "The delay in transmission or response.", "example_en": "High latency affects user experience."},
        {"fr": "scalabilité", "en": "scalability", "definition_fr": "Capacité à supporter une charge croissante.", "definition_en": "The ability to handle a growing load.", "example_en": "Cloud architecture improves scalability."},
        {"fr": "authentification", "en": "authentication", "definition_fr": "Vérification de l’identité d’un utilisateur.", "definition_en": "Verifying a user's identity.", "example_en": "Enable two-factor authentication."},
        {"fr": "chiffrement", "en": "encryption", "definition_fr": "Transformation de données pour les rendre illisibles sans clé.", "definition_en": "Transforming data so it cannot be read without a key.", "example_en": "Encryption protects sensitive data."},
        {"fr": "complexité", "en": "complexity", "definition_fr": "Mesure des ressources nécessaires à un algorithme.", "definition_en": "A measure of the resources an algorithm needs.", "example_en": "Discuss the time complexity of the algorithm."},
        {"fr": "noyau (du système)", "en": "kernel", "definition_fr": "Partie centrale d'un système d'exploitation qui gère les ressources.", "definition_en": "The core of an operating system that manages hardware resources.", "example_en": "The Linux kernel schedules processes and manages memory."},
        {"fr": "file d'attente", "en": "queue", "definition_fr": "Structure de données où le premier élément entré est le premier sorti.", "definition_en": "A data structure in which the first item added is the first removed.", "example_en": "Incoming requests are stored in a queue."},
        {"fr": "XML", "en": "XML (Extensible Markup Language)", "definition_fr": "Langage de balisage pour structurer et échanger des données.", "definition_en": "A markup language used to structure and exchange data.", "example_en": "The configuration is stored in an XML file."},
    ],
    "nlp": [
        {"fr": "traitement automatique du langage", "en": "natural language processing (NLP)", "definition_fr": "Méthodes pour analyser et générer le langage humain.", "definition_en": "Methods for analysing and generating human language.", "example_en": "NLP powers terminology extraction from corpora."},
        {"fr": "tokenisation", "en": "tokenization", "definition_fr": "Découpage d’un texte en unités.", "definition_en": "Splitting a text into units.", "example_en": "Tokenization is the first step before term matching."},
        {"fr": "lemme", "en": "lemma", "definition_fr": "Forme canonique d’un mot.", "definition_en": "The canonical form of a word.", "example_en": "Map variants to the same lemma in the glossary."},
        {"fr": "lemmatisation", "en": "lemmatization", "definition_fr": "Réduction des formes fléchies à leur lemme.", "definition_en": "Reducing inflected forms to their lemma.", "example_en": "Lemmatization improves FR↔EN term lookup."},
        {"fr": "étiquetage morphosyntaxique", "en": "POS tagging", "definition_fr": "Attribution d’une catégorie grammaticale à chaque token.", "definition_en": "Assigning a grammatical category to each token.", "example_en": "POS tagging helps filter candidate terms."},
        {"fr": "entité nommée", "en": "named entity", "definition_fr": "Mention d’une entité (personne, organisation, lieu…).", "definition_en": "A mention of an entity such as a person, organisation or place.", "example_en": "Extract named entities from the abstract."},
        {"fr": "reconnaissance d’entités nommées", "en": "named entity recognition (NER)", "definition_fr": "Détection et typage des entités nommées.", "definition_en": "Detecting and classifying named entities.", "example_en": "NER can highlight domain-specific concepts."},
        {"fr": "plongement lexical", "en": "word embedding", "definition_fr": "Représentation vectorielle capturant des similarités de sens.", "definition_en": "A vector representation that captures similarities in meaning.", "example_en": "Embeddings cluster near-synonyms in terminology space."},
        {"fr": "modèle de langage", "en": "language model", "definition_fr": "Modèle estimant la probabilité de suites de tokens.", "definition_en": "A model estimating the probability of token sequences.", "example_en": "A language model can suggest academic paraphrases."},
        {"fr": "extraction terminologique", "en": "term extraction", "definition_fr": "Identification automatique de termes candidats.", "definition_en": "Automatically identifying candidate terms.", "example_en": "Term extraction builds a draft glossary from papers."},
        {"fr": "désambiguïsation", "en": "word sense disambiguation", "definition_fr": "Choix du sens correct selon le contexte.", "definition_en": "Choosing the correct sense of a word from its context.", "example_en": "Disambiguation separates everyday and technical senses."},
        {"fr": "corpus", "en": "corpus", "definition_fr": "Collection de textes pour l’analyse ou l’apprentissage.", "definition_en": "A collection of texts for analysis or training.", "example_en": "Build a domain corpus before defining terms."},
        {"fr": "annotation", "en": "annotation", "definition_fr": "Marquage d’informations linguistiques.", "definition_en": "Marking up linguistic information.", "example_en": "Annotation quality drives NER performance."},
        {"fr": "ontologie", "en": "ontology", "definition_fr": "Représentation structurée de concepts et relations.", "definition_en": "A structured representation of concepts and their relations.", "example_en": "Link glossary terms to an ontology."},
        {"fr": "similarité sémantique", "en": "semantic similarity", "definition_fr": "Proximité de sens entre mots ou textes.", "definition_en": "How close two words or texts are in meaning.", "example_en": "Semantic similarity ranks glossary candidates."},
        {"fr": "analyse syntaxique", "en": "parsing", "definition_fr": "Analyse de la structure grammaticale d’une phrase.", "definition_en": "Analysing the grammatical structure of a sentence.", "example_en": "Dependency parsing reveals term modifiers."},
    ],
    "droit": [
        {"fr": "jurisprudence", "en": "case law", "definition_fr": "Ensemble des décisions de justice qui font référence.", "definition_en": "The body of court decisions that serve as precedent.", "example_en": "Case law has clarified the scope of this article."},
        {"fr": "plaidoirie", "en": "oral argument / pleading", "definition_fr": "Exposé oral des arguments d’une partie devant le juge.", "definition_en": "A party's spoken presentation of its arguments before the court.", "example_en": "Counsel's oral argument focused on procedural fairness."},
        {"fr": "contrat", "en": "contract", "definition_fr": "Accord de volontés créant des obligations.", "definition_en": "An agreement that creates binding obligations.", "example_en": "Both parties signed the contract in good faith."},
        {"fr": "clause", "en": "clause / provision", "definition_fr": "Disposition particulière d’un contrat ou d’un texte.", "definition_en": "A specific term within a contract or legal text.", "example_en": "The termination clause sets a three-month notice period."},
        {"fr": "responsabilité civile", "en": "civil liability / tort liability", "definition_fr": "Obligation de réparer le dommage causé à autrui.", "definition_en": "The obligation to compensate for harm caused to others.", "example_en": "Civil liability requires fault, damage and a causal link."},
        {"fr": "droit pénal", "en": "criminal law", "definition_fr": "Branche du droit qui définit les infractions et les peines.", "definition_en": "The branch of law defining offences and penalties.", "example_en": "Criminal law protects society as a whole."},
        {"fr": "tribunal", "en": "court / tribunal", "definition_fr": "Juridiction chargée de trancher les litiges.", "definition_en": "A body that settles legal disputes.", "example_en": "The case was referred to the administrative court."},
        {"fr": "pourvoi en cassation", "en": "appeal on points of law", "definition_fr": "Recours devant la Cour suprême contre une décision de dernier ressort.", "definition_en": "An appeal to the supreme court on questions of law only.", "example_en": "The defendant lodged an appeal on points of law."},
        {"fr": "doctrine", "en": "legal scholarship", "definition_fr": "Analyses et commentaires des juristes universitaires.", "definition_en": "The analyses and commentary of legal academics.", "example_en": "Legal scholarship is divided on this interpretation."},
        {"fr": "preuve", "en": "evidence / proof", "definition_fr": "Élément permettant d’établir un fait en justice.", "definition_en": "Material used to establish a fact before a court.", "example_en": "The burden of proof lies with the claimant."},
        {"fr": "législation", "en": "legislation", "definition_fr": "Ensemble des lois adoptées par le législateur.", "definition_en": "The body of laws passed by the legislature.", "example_en": "New legislation regulates personal data."},
        {"fr": "arrêt", "en": "judgment / ruling", "definition_fr": "Décision rendue par une juridiction supérieure.", "definition_en": "A decision delivered by a higher court.", "example_en": "The ruling was published in the official bulletin."},
        {"fr": "quorum", "en": "quorum", "definition_fr": "Nombre minimal de membres requis pour qu'une décision soit valable.", "definition_en": "The minimum number of members required for a decision to be valid.", "example_en": "The board cannot vote without a quorum."},
    ],
    "chimie": [
        {"fr": "réactif", "en": "reagent / reactant", "definition_fr": "Substance consommée au cours d’une réaction.", "definition_en": "A substance consumed during a reaction.", "example_en": "Add the reagent dropwise while stirring."},
        {"fr": "produit", "en": "product", "definition_fr": "Substance formée par une réaction chimique.", "definition_en": "A substance formed by a chemical reaction.", "example_en": "The product was purified by recrystallisation."},
        {"fr": "liaison covalente", "en": "covalent bond", "definition_fr": "Liaison formée par la mise en commun d’électrons.", "definition_en": "A bond formed by sharing electrons.", "example_en": "Carbon forms four covalent bonds."},
        {"fr": "catalyseur", "en": "catalyst", "definition_fr": "Substance qui accélère une réaction sans être consommée.", "definition_en": "A substance that speeds up a reaction without being consumed.", "example_en": "Platinum acts as a catalyst in this process."},
        {"fr": "solvant", "en": "solvent", "definition_fr": "Substance qui dissout un soluté.", "definition_en": "A substance that dissolves a solute.", "example_en": "Ethanol is a common polar solvent."},
        {"fr": "concentration molaire", "en": "molar concentration / molarity", "definition_fr": "Quantité de matière par litre de solution.", "definition_en": "The amount of substance per litre of solution.", "example_en": "Prepare a 0.1 M solution of sodium chloride."},
        {"fr": "titrage", "en": "titration", "definition_fr": "Dosage d’une solution par une solution de concentration connue.", "definition_en": "Determining a concentration using a solution of known strength.", "example_en": "The end point of the titration is shown by a colour change."},
        {"fr": "oxydoréduction", "en": "redox reaction", "definition_fr": "Réaction avec transfert d’électrons.", "definition_en": "A reaction involving electron transfer.", "example_en": "Corrosion is a redox reaction."},
        {"fr": "pH", "en": "pH", "definition_fr": "Mesure de l’acidité d’une solution.", "definition_en": "A measure of how acidic a solution is.", "example_en": "The pH dropped below 4 after the addition."},
        {"fr": "rendement", "en": "yield", "definition_fr": "Rapport entre quantité obtenue et quantité théorique.", "definition_en": "The ratio of the amount obtained to the theoretical amount.", "example_en": "The reaction gave a yield of 82%."},
        {"fr": "chromatographie", "en": "chromatography", "definition_fr": "Technique de séparation des constituants d’un mélange.", "definition_en": "A technique for separating the components of a mixture.", "example_en": "Thin-layer chromatography confirmed the purity."},
        {"fr": "isomère", "en": "isomer", "definition_fr": "Molécule de même formule brute mais de structure différente.", "definition_en": "A molecule with the same formula but a different structure.", "example_en": "These two isomers have different boiling points."},
        {"fr": "zinc", "en": "zinc", "definition_fr": "Élément chimique métallique (Zn) utilisé notamment contre la corrosion.", "definition_en": "A metallic chemical element (Zn), widely used to prevent corrosion.", "example_en": "Zinc is used to galvanise steel."},
    ],
    "mathematiques": [
        {"fr": "théorème", "en": "theorem", "definition_fr": "Énoncé démontré à partir d’axiomes et de résultats antérieurs.", "definition_en": "A statement proved from axioms and earlier results.", "example_en": "We now state the main theorem of this chapter."},
        {"fr": "démonstration", "en": "proof", "definition_fr": "Raisonnement établissant la vérité d’un énoncé.", "definition_en": "Reasoning that establishes that a statement is true.", "example_en": "The proof proceeds by induction on n."},
        {"fr": "lemme", "en": "lemma", "definition_fr": "Résultat intermédiaire servant à une démonstration.", "definition_en": "An intermediate result used in a proof.", "example_en": "We first need the following lemma."},
        {"fr": "corollaire", "en": "corollary", "definition_fr": "Conséquence directe d’un théorème.", "definition_en": "A direct consequence of a theorem.", "example_en": "As a corollary, the sequence is bounded."},
        {"fr": "récurrence", "en": "induction", "definition_fr": "Raisonnement qui passe d’un rang au rang suivant.", "definition_en": "Reasoning that moves from one case to the next.", "example_en": "Assume the property holds for n; we prove it for n + 1."},
        {"fr": "dérivée", "en": "derivative", "definition_fr": "Taux de variation instantané d’une fonction.", "definition_en": "The instantaneous rate of change of a function.", "example_en": "The derivative of sin x is cos x."},
        {"fr": "intégrale", "en": "integral", "definition_fr": "Mesure de l’aire sous une courbe ; limite de sommes.", "definition_en": "The area under a curve; a limit of sums.", "example_en": "Evaluate the integral from 0 to 1."},
        {"fr": "matrice", "en": "matrix", "definition_fr": "Tableau rectangulaire de nombres.", "definition_en": "A rectangular array of numbers.", "example_en": "Multiply the matrix by the column vector."},
        {"fr": "ensemble", "en": "set", "definition_fr": "Collection d’objets bien définis.", "definition_en": "A collection of well-defined objects.", "example_en": "Let A be a non-empty set."},
        {"fr": "suite", "en": "sequence", "definition_fr": "Liste ordonnée de nombres indexée par les entiers.", "definition_en": "An ordered list of numbers indexed by integers.", "example_en": "The sequence converges to zero."},
        {"fr": "probabilité", "en": "probability", "definition_fr": "Mesure de la vraisemblance d’un événement.", "definition_en": "A measure of how likely an event is.", "example_en": "The probability of drawing a red ball is one third."},
        {"fr": "contre-exemple", "en": "counterexample", "definition_fr": "Cas particulier montrant qu’un énoncé est faux.", "definition_en": "A specific case showing that a statement is false.", "example_en": "A single counterexample is enough to disprove the claim."},
        {"fr": "axe des abscisses", "en": "x-axis", "definition_fr": "Axe horizontal d'un repère.", "definition_en": "The horizontal axis of a coordinate system.", "example_en": "Plot time on the x-axis."},
        {"fr": "zéro (d'une fonction)", "en": "zero (of a function)", "definition_fr": "Valeur de la variable qui annule la fonction.", "definition_en": "A value of the variable at which the function equals zero.", "example_en": "Find the zeros of the polynomial."},
    ],
    "architecture": [
        {"fr": "plan", "en": "floor plan", "definition_fr": "Représentation horizontale d’un niveau du bâtiment.", "definition_en": "A horizontal drawing of one level of a building.", "example_en": "The floor plan shows the circulation between rooms."},
        {"fr": "coupe", "en": "section", "definition_fr": "Dessin d’un bâtiment tranché verticalement.", "definition_en": "A drawing of a building cut vertically.", "example_en": "The section reveals the double-height space."},
        {"fr": "façade", "en": "elevation / façade", "definition_fr": "Face extérieure d’un bâtiment.", "definition_en": "An exterior face of a building.", "example_en": "The south elevation is fitted with sun shading."},
        {"fr": "maquette", "en": "scale model", "definition_fr": "Modèle réduit d’un projet.", "definition_en": "A reduced-size model of a project.", "example_en": "We built a 1:100 scale model of the site."},
        {"fr": "esquisse", "en": "sketch", "definition_fr": "Premier dessin exploratoire d’un projet.", "definition_en": "An early exploratory drawing of a project.", "example_en": "Start with quick sketches before drafting."},
        {"fr": "urbanisme", "en": "urban planning", "definition_fr": "Organisation et aménagement des villes.", "definition_en": "The organisation and design of towns and cities.", "example_en": "Urban planning must anticipate population growth."},
        {"fr": "programme", "en": "brief / design brief", "definition_fr": "Description des besoins du maître d’ouvrage.", "definition_en": "A description of the client's requirements.", "example_en": "The brief calls for a library and two lecture halls."},
        {"fr": "ossature", "en": "structural frame", "definition_fr": "Ensemble porteur d’un bâtiment.", "definition_en": "The load-bearing structure of a building.", "example_en": "The structural frame is made of reinforced concrete."},
        {"fr": "éclairage naturel", "en": "daylighting", "definition_fr": "Utilisation de la lumière du jour dans les espaces.", "definition_en": "Using natural light inside spaces.", "example_en": "Daylighting reduces energy consumption."},
        {"fr": "développement durable", "en": "sustainable design", "definition_fr": "Conception qui limite l’impact environnemental.", "definition_en": "Design that limits environmental impact.", "example_en": "Sustainable design favours local materials."},
        {"fr": "patrimoine", "en": "heritage", "definition_fr": "Bâtiments et ensembles à protéger et transmettre.", "definition_en": "Buildings and sites to be protected and passed on.", "example_en": "The Casbah of Algiers is a World Heritage site."},
        {"fr": "critique de projet", "en": "design review / crit", "definition_fr": "Présentation d’un projet devant un jury.", "definition_en": "Presenting a project to a panel for feedback.", "example_en": "Prepare three boards for Friday's crit."},
        {"fr": "zonage", "en": "zoning", "definition_fr": "Division d'un territoire en zones aux usages réglementés.", "definition_en": "Dividing land into areas with regulated uses.", "example_en": "Zoning rules limit building height in the old town."},
    ],
    "recherche": [
        {"fr": "résumé", "en": "abstract", "definition_fr": "Synthèse courte d’un article scientifique.", "definition_en": "A short summary of a research paper.", "example_en": "Keep the abstract under 250 words."},
        {"fr": "état de l’art", "en": "literature review / state of the art", "definition_fr": "Synthèse des travaux existants sur un sujet.", "definition_en": "A synthesis of existing work on a topic.", "example_en": "The literature review identifies a gap in current research."},
        {"fr": "problématique", "en": "research question / problem statement", "definition_fr": "Question centrale à laquelle répond la recherche.", "definition_en": "The central question the research answers.", "example_en": "Our research question concerns learner autonomy."},
        {"fr": "méthodologie", "en": "methodology", "definition_fr": "Démarche et méthodes suivies pour la recherche.", "definition_en": "The approach and methods used in the research.", "example_en": "The methodology section details the sampling procedure."},
        {"fr": "évaluation par les pairs", "en": "peer review", "definition_fr": "Examen d’un article par des experts avant publication.", "definition_en": "Expert evaluation of a paper before publication.", "example_en": "The manuscript is currently under peer review."},
        {"fr": "relecteur", "en": "reviewer / referee", "definition_fr": "Expert qui évalue un manuscrit.", "definition_en": "An expert who evaluates a manuscript.", "example_en": "Reviewer 2 asked for additional experiments."},
        {"fr": "revue à comité de lecture", "en": "peer-reviewed journal", "definition_fr": "Revue qui sélectionne les articles par évaluation des pairs.", "definition_en": "A journal that selects papers through peer review.", "example_en": "We aim to publish in a peer-reviewed journal."},
        {"fr": "facteur d’impact", "en": "impact factor", "definition_fr": "Indicateur de citations moyennes d’une revue.", "definition_en": "A measure of a journal's average citations.", "example_en": "The journal has an impact factor of 3.2."},
        {"fr": "soutenance", "en": "thesis defence / viva", "definition_fr": "Présentation orale d’une thèse devant un jury.", "definition_en": "The oral presentation of a thesis to a panel.", "example_en": "Her thesis defence is scheduled for June."},
        {"fr": "directeur de thèse", "en": "thesis supervisor / advisor", "definition_fr": "Enseignant qui encadre un doctorant.", "definition_en": "The academic who supervises a doctoral student.", "example_en": "Discuss the chapter plan with your supervisor."},
        {"fr": "plagiat", "en": "plagiarism", "definition_fr": "Reprise du travail d’autrui sans le citer.", "definition_en": "Using someone else's work without crediting them.", "example_en": "All submissions are checked for plagiarism."},
        {"fr": "communication", "en": "conference paper / talk", "definition_fr": "Présentation de travaux lors d’un colloque.", "definition_en": "A presentation of research at a conference.", "example_en": "I am giving a talk at the conference in Oran."},
        {"fr": "recherche qualitative", "en": "qualitative research", "definition_fr": "Approche qui étudie les phénomènes par l'analyse d'entretiens, d'observations ou de discours.", "definition_en": "Research that studies phenomena through interviews, observation or discourse analysis.", "example_en": "We used qualitative research to explore teachers' attitudes."},
        {"fr": "mot-clé", "en": "keyword", "definition_fr": "Terme qui résume le sujet d'un article et facilite son indexation.", "definition_en": "A term that summarises a paper's topic and helps index it.", "example_en": "List four to six keywords after the abstract."},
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
        blob = f"{item['fr']} {item['en']} {item['definition_fr']} {item.get('definition_en', '')}".lower()
        if item["domain"] in domains and (not q or q in blob):
            results.append(dict(item))
    for dom in domains:
        for item in TERMINOLOGY[dom]:
            blob = f"{item['fr']} {item['en']} {item['definition_fr']} {item.get('definition_en', '')}".lower()
            if not q or q in blob:
                results.append({"domain": dom, **item})
    return results
