"""Cours par discipline : médecine, ingénierie & informatique, sciences, sciences sociales."""
from app.data.courses_base import course, lesson, q

MEDICINE = course(
    "medical-english",
    title="Medical English for Teaching",
    title_fr="Anglais médical pour l’enseignement",
    group="medecine",
    domains=["medecine", "biologie"],
    level="B1 → C1",
    summary="Terminologie médicale, communication avec le patient et présentation de cas cliniques en anglais.",
    cover=3,
    lessons=[
        lesson(
            "medical-terminology",
            "Core medical terminology",
            14,
            objectives=[
                "Décomposer un terme médical (préfixe, racine, suffixe)",
                "Distinguer termes savants et termes courants",
                "Éviter les faux amis médicaux",
            ],
            intro=(
                "La terminologie médicale anglaise repose largement sur des racines grecques et latines, proches du "
                "français. Savoir décomposer « gastr-o-enter-itis » permet de comprendre et d’enseigner des centaines de "
                "termes. Mais face aux patients ou en vulgarisation, l’anglais préfère souvent le mot courant."
            ),
            vocabulary=[
                ("cardiology / heart", "cardiologie / cœur", "Terme savant / terme courant."),
                ("hypertension / high blood pressure", "hypertension", ""),
                ("diagnosis (pl. diagnoses)", "diagnostic", ""),
                ("prognosis", "pronostic", ""),
                ("drug / medication", "médicament", "« Drug » n’a pas forcément le sens de stupéfiant."),
                ("-itis", "-ite (inflammation)", "appendicitis, arthritis"),
            ],
            phrases=[
                ("The term is made up of a prefix, a root and a suffix.", "Expliquer la formation d’un mot"),
                ("In lay terms, this means…", "Vulgariser"),
                ("The suffix -ectomy refers to surgical removal.", "Expliquer un affixe"),
                ("Note the difference between the clinical term and the everyday word.", "Registres"),
            ],
            example=(
                "Explication en amphi",
                "Let’s break down the word ‘gastroenteritis’. ‘Gastro’ refers to the stomach, ‘entero’ to the intestine, "
                "and the suffix ‘-itis’ means inflammation. In lay terms, it’s a stomach bug. Note that patients will "
                "rarely use the clinical term.",
            ),
            pitfalls=[
                "« Ordonnance » se dit « prescription » ; « posologie » se dit « dosage ».",
                "« Médecin » (« doctor », « physician ») ≠ « medicine » (la discipline ou le médicament).",
            ],
            exercises=[
                q("mt-1", "Le suffixe « -itis » signifie :",
                  "inflammation",
                  ["surgical removal", "tumour"],
                  "« -ectomy » = ablation ; « -oma » = tumeur."),
                q("mt-2", "« Hypertension » en termes courants :",
                  "high blood pressure",
                  ["hard heart pressure", "high tension of blood"],
                  "Le terme courant est « high blood pressure »."),
                q("mt-3", "« Une ordonnance » se dit :",
                  "a prescription",
                  ["an ordinance", "an order"],
                  "« Ordinance » est un texte réglementaire."),
            ],
            practice=("expliquer", "Explique-moi la formation de 5 termes médicaux courants à partir de leurs préfixes et suffixes."),
        ),
        lesson(
            "patient-communication",
            "Patient communication",
            14,
            objectives=[
                "Mener un interrogatoire (history taking) en anglais",
                "Poser des questions ouvertes et fermées",
                "Enseigner ces formules aux étudiants en médecine",
            ],
            intro=(
                "Enseigner la communication avec le patient en anglais suppose de maîtriser l’interrogatoire : motif de "
                "consultation, histoire de la maladie, antécédents, traitements. Les questions ouvertes d’abord, les "
                "questions fermées pour préciser."
            ),
            vocabulary=[
                ("chief complaint", "motif de consultation", ""),
                ("medical history", "antécédents médicaux", ""),
                ("symptom onset", "début des symptômes", ""),
                ("allergy", "allergie", ""),
                ("informed consent", "consentement éclairé", ""),
            ],
            phrases=[
                ("What brings you here today?", "Question ouverte d’ouverture"),
                ("When did the pain start?", "Chronologie"),
                ("Can you describe the pain?", "Caractériser un symptôme"),
                ("Are you taking any medication at the moment?", "Traitements en cours"),
                ("Do you have any allergies?", "Allergies"),
            ],
            example=(
                "Début de consultation",
                "Good morning, I’m Dr. Hamidi. What brings you here today? — I’ve had a headache for two days. — I see. "
                "When did it start exactly? Can you describe the pain? Is it constant or does it come and go? Are you "
                "taking any medication at the moment?",
            ),
            pitfalls=[
                "« Since two days » est une erreur fréquente : « for two days » (durée), « since Monday » (point de départ).",
                "« Actually » ne veut pas dire « actuellement » : « Are you currently taking… ».",
            ],
            exercises=[
                q("pc-1", "La meilleure question d’ouverture :",
                  "What brings you here today?",
                  ["What is your problem?", "Why are you coming?"],
                  "Question ouverte, polie et standard."),
                q("pc-2", "« J’ai mal à la tête depuis deux jours » :",
                  "I've had a headache for two days.",
                  ["I have a headache since two days.", "I have headache from two days."],
                  "Present perfect + « for » + durée."),
                q("pc-3", "« Prenez-vous actuellement un traitement ? » :",
                  "Are you currently taking any medication?",
                  ["Are you actually taking a treatment?", "Do you take actually medicines?"],
                  "« Currently » ; « actually » est un faux ami."),
            ],
            practice=("speaking", "Let's role-play a consultation: you are the patient, I am the doctor taking your history. Correct my questions."),
        ),
        lesson(
            "clinical-case",
            "Presenting a clinical case",
            12,
            objectives=[
                "Présenter un cas selon la structure standard",
                "Employer les temps adaptés",
                "Animer la discussion diagnostique",
            ],
            intro=(
                "Une présentation de cas suit un ordre attendu : identification du patient, motif, histoire, examen, "
                "examens complémentaires, diagnostic, prise en charge. Présent pour l’état actuel, prétérit pour "
                "l’histoire."
            ),
            vocabulary=[
                ("presented with", "s’est présenté pour", "« a 45-year-old man presented with chest pain »"),
                ("on examination", "à l’examen", ""),
                ("differential diagnosis", "diagnostic différentiel", ""),
                ("work-up", "bilan", ""),
                ("management", "prise en charge", ""),
            ],
            phrases=[
                ("A 45-year-old man presented with chest pain.", "Identification et motif"),
                ("On examination, his blood pressure was 160/95.", "Examen"),
                ("The differential diagnosis includes…", "Diagnostic différentiel"),
                ("What would be your next step?", "Interroger les étudiants"),
                ("He was started on…", "Traitement"),
            ],
            example=(
                "Présentation de cas",
                "A 45-year-old man presented with chest pain radiating to the left arm. On examination, his blood "
                "pressure was 160 over 95. The ECG showed ST elevation. What would be your differential diagnosis? "
                "And what would be your next step in the management?",
            ),
            pitfalls=[
                "« Bilan » ne se traduit pas par « balance » : « work-up » ou « tests ».",
                "« Prise en charge » : « management » ou « care », pas « taking in charge ».",
            ],
            exercises=[
                q("cc-1", "Pour présenter un patient :",
                  "A 45-year-old man presented with chest pain.",
                  ["A man of 45 years presented chest pain.", "A 45-years-old man came for chest pain."],
                  "« A 45-year-old man » (adjectif composé invariable) + « presented with »."),
                q("cc-2", "« La prise en charge » se dit :",
                  "management",
                  ["taking in charge", "the charge"],
                  "« Management » ou « care »."),
                q("cc-3", "Pour interroger les étudiants :",
                  "What would be your next step?",
                  ["What is your next step to make?", "Which step you do after?"],
                  "Conditionnel poli et ouvert."),
            ],
            practice=("enseignant", "Prépare une séance de 20 minutes en anglais où je présente un cas clinique à mes étudiants."),
        ),
    ],
)

ENGINEERING = course(
    "engineering-computing-english",
    title="Engineering & Computing English",
    title_fr="Anglais technique : ingénierie et informatique",
    group="ingenierie",
    domains=["genie", "informatique", "nlp"],
    level="B1 → C1",
    summary="Décrire un système, rédiger des spécifications et présenter des résultats chiffrés.",
    cover=0,
    lessons=[
        lesson(
            "describing-systems",
            "Describing systems and processes",
            12,
            objectives=[
                "Décrire les composants d’un système et leur rôle",
                "Expliquer un processus étape par étape",
                "Utiliser la voix passive à bon escient",
            ],
            intro=(
                "Pour décrire un système, on part de l’ensemble puis on détaille les composants (consists of, is made "
                "up of). Pour un processus, on enchaîne les étapes avec des connecteurs clairs et souvent la voix "
                "passive, qui met l’accent sur l’action plutôt que sur l’acteur."
            ),
            vocabulary=[
                ("to consist of", "se composer de", "Pas de forme progressive."),
                ("component", "composant", ""),
                ("input / output", "entrée / sortie", ""),
                ("throughput", "débit", ""),
                ("to feed into", "alimenter", ""),
            ],
            phrases=[
                ("The system consists of three main components.", "Composition"),
                ("The data is first collected, then filtered.", "Processus (passif)"),
                ("The output of this stage feeds into the next one.", "Enchaînement"),
                ("This module is responsible for…", "Rôle d’un composant"),
            ],
            example=(
                "Description d’un pipeline",
                "The system consists of three main components: a sensor network, a server and a dashboard. Data is "
                "first collected by the sensors, then filtered and stored on the server. The output of this stage feeds "
                "into the dashboard, which is responsible for displaying alerts.",
            ),
            pitfalls=[
                "« Is consisting of » est incorrect : « consists of ».",
                "« Informatique » se dit « computer science » (discipline) ou « IT » (secteur).",
            ],
            exercises=[
                q("ds-1", "Choisissez la forme correcte :",
                  "The system consists of three components.",
                  ["The system is consisting of three components.", "The system consists in three components."],
                  "« Consist of » (composition), sans forme progressive."),
                q("ds-2", "Processus au passif :",
                  "The data is first collected, then filtered.",
                  ["The data collects first, then filters.", "We are collecting first the data."],
                  "Le passif met l’accent sur les étapes."),
                q("ds-3", "« L’informatique » (la discipline) :",
                  "computer science",
                  ["informatics science", "the computing"],
                  "« Computer science » ; « informatics » existe mais est plus rare."),
            ],
            practice=("expliquer", "Aide-moi à décrire en anglais un système de ma discipline (composants, rôles, flux de données)."),
        ),
        lesson(
            "specifications",
            "Specifications and requirements",
            12,
            objectives=[
                "Rédiger des exigences avec shall / must / should",
                "Distinguer exigences fonctionnelles et non fonctionnelles",
                "Employer le vocabulaire du cahier des charges",
            ],
            intro=(
                "Dans un cahier des charges, chaque mot de modalité a un poids : « shall » ou « must » pour une "
                "obligation, « should » pour une recommandation, « may » pour une option. Une exigence doit être "
                "vérifiable : chiffrée, testable, sans ambiguïté."
            ),
            vocabulary=[
                ("specifications / requirements document", "cahier des charges", ""),
                ("functional requirement", "exigence fonctionnelle", ""),
                ("constraint", "contrainte", ""),
                ("deliverable", "livrable", ""),
                ("stakeholder", "partie prenante", ""),
            ],
            phrases=[
                ("The system shall respond within two seconds.", "Exigence obligatoire"),
                ("The interface should be available in Arabic and French.", "Recommandation"),
                ("Users may export their data as CSV.", "Option"),
                ("This requirement must be verifiable.", "Critère de qualité"),
            ],
            example=(
                "Extrait de spécifications",
                "R1. The system shall authenticate users with an e-mail address and a password. R2. The search function "
                "shall return results within two seconds for 95% of queries. R3. The interface should be available in "
                "Arabic and French. R4. Users may export their data as a CSV file.",
            ),
            pitfalls=[
                "« Cahier des charges » ≠ « charges book » : « specifications » ou « requirements document ».",
                "« Fast » ou « user-friendly » ne sont pas vérifiables : chiffrez (« within two seconds »).",
            ],
            exercises=[
                q("sr-1", "Une exigence obligatoire s’écrit :",
                  "The system shall log every transaction.",
                  ["The system could log every transaction.", "The system logs maybe every transaction."],
                  "« Shall » (ou « must ») exprime l’obligation."),
                q("sr-2", "Quelle exigence est vérifiable ?",
                  "The page shall load in under two seconds.",
                  ["The page shall load fast.", "The page shall be very user-friendly."],
                  "Un critère chiffré est testable."),
                q("sr-3", "« Cahier des charges » :",
                  "requirements document",
                  ["charges book", "load notebook"],
                  "Ou « specifications »."),
            ],
            practice=("expliquer", "Traduis en anglais ces exigences de mon cahier des charges, avec shall / should / may."),
        ),
        lesson(
            "presenting-data",
            "Presenting data and results",
            12,
            objectives=[
                "Décrire une tendance sur un graphique",
                "Comparer des valeurs et des performances",
                "Lire à voix haute nombres, pourcentages et unités",
            ],
            intro=(
                "Présenter des résultats chiffrés exige un vocabulaire précis de la variation (increase, drop, peak, "
                "level off) et de la comparaison (twice as fast as, 20% lower than). Attention à la lecture des nombres : "
                "le point décimal anglais remplace la virgule."
            ),
            vocabulary=[
                ("to increase / to decrease", "augmenter / diminuer", ""),
                ("to peak", "atteindre un pic", ""),
                ("to level off", "se stabiliser", ""),
                ("twice as fast as", "deux fois plus rapide que", ""),
                ("decimal point", "virgule décimale", "3.5 = « three point five »"),
            ],
            phrases=[
                ("Accuracy increased sharply from 72% to 91%.", "Hausse"),
                ("The error rate then levelled off.", "Stabilisation"),
                ("Our model is twice as fast as the baseline.", "Comparaison"),
                ("This represents a 20% reduction in energy consumption.", "Variation relative"),
            ],
            example=(
                "Commentaire de résultats",
                "As you can see, accuracy increased sharply from 72% to 91% during the first ten epochs, then levelled "
                "off. Our model is twice as fast as the baseline and uses 20% less memory. Training took 3.5 hours on a "
                "single GPU.",
            ),
            pitfalls=[
                "3,5 en français s’écrit 3.5 en anglais et se lit « three point five ».",
                "« Augmenter de 20 % » : « increase by 20% » ; « augmenter à 20 % » : « increase to 20% ».",
            ],
            exercises=[
                q("pd-1", "« La précision a atteint un plateau » :",
                  "Accuracy levelled off.",
                  ["Accuracy made a plateau.", "Accuracy stabilised itself."],
                  "« Level off » (UK : levelled ; US : leveled)."),
                q("pd-2", "« Deux fois plus rapide que la référence » :",
                  "twice as fast as the baseline",
                  ["two times more rapid than the reference", "twice more fast than the baseline"],
                  "Structure « twice as + adjectif + as »."),
                q("pd-3", "« Augmenter de 20 % » :",
                  "increase by 20%",
                  ["increase of 20%", "increase with 20%"],
                  "« By » pour l’écart, « to » pour la valeur atteinte."),
            ],
            practice=("expliquer", "Donne-moi des exemples d’usage pour commenter un graphique de résultats dans un article de ma discipline."),
        ),
    ],
)

SCIENCES = course(
    "teaching-science",
    title="Teaching Science in English",
    title_fr="Enseigner les sciences en anglais",
    group="sciences",
    domains=["physique", "biologie"],
    level="B1 → C1",
    summary="Grandeurs et équations à l’oral, consignes de TP, hypothèses et interprétation de résultats.",
    cover=1,
    lessons=[
        lesson(
            "quantities-equations",
            "Quantities, units and equations",
            12,
            objectives=[
                "Lire équations et unités à voix haute",
                "Parler de grandeurs, d’ordres de grandeur et d’incertitudes",
                "Dériver une relation en verbalisant chaque étape",
            ],
            intro=(
                "En cours de sciences, beaucoup d’anglais passe par la lecture des formules. Entraînez-vous à lire "
                "F = ma (« F equals m a »), à nommer les unités et à commenter chaque étape d’une démonstration."
            ),
            vocabulary=[
                ("physical quantity", "grandeur physique", ""),
                ("to derive", "dériver, établir", "« Let’s derive the expression. »"),
                ("order of magnitude", "ordre de grandeur", ""),
                ("uncertainty", "incertitude", ""),
                ("to substitute", "remplacer (dans une équation)", ""),
            ],
            phrases=[
                ("F equals m times a.", "Lire une équation"),
                ("Let’s derive the expression step by step.", "Démonstration"),
                ("Substituting this into equation 2, we get…", "Substitution"),
                ("Express the result in SI units.", "Unités"),
                ("The uncertainty is plus or minus 0.2 seconds.", "Incertitude"),
            ],
            example=(
                "Démonstration au tableau",
                "Let’s derive the expression for kinetic energy step by step. We start from Newton’s second law: F equals "
                "m times a. Substituting the acceleration into the work integral, we get one half m v squared. Express "
                "the result in joules, and don’t forget the uncertainty: plus or minus five percent.",
            ),
            pitfalls=[
                "« Dériver » (établir une relation) : « derive » ; « dérivée » (mathématiques) : « derivative ».",
                "« Grandeur » se dit « quantity », pas « greatness » ni « size ».",
            ],
            exercises=[
                q("qe-1", "Comment lire « F = ma » ?",
                  "F equals m times a",
                  ["F is equal of m a", "F egal m multiply a"],
                  "« Equals » ou « is equal to » ; « times » pour la multiplication."),
                q("qe-2", "« Une grandeur physique » :",
                  "a physical quantity",
                  ["a physical greatness", "a physical size"],
                  "« Quantity »."),
                q("qe-3", "« La dérivée de f » :",
                  "the derivative of f",
                  ["the derivation of f", "the derived of f"],
                  "« Derivative » en mathématiques."),
            ],
            practice=("speaking", "Aide-moi à lire à voix haute 6 équations de ma discipline, avec les unités."),
        ),
        lesson(
            "lab-instructions",
            "Lab instructions and safety",
            12,
            objectives=[
                "Donner des consignes de TP claires à l’impératif",
                "Formuler les règles de sécurité",
                "Décrire un protocole expérimental",
            ],
            intro=(
                "En TP, l’impératif est la norme : court, direct, numéroté. Les règles de sécurité utilisent « must » "
                "et « never ». Dans un compte rendu, le protocole se décrit au passif et au prétérit."
            ),
            vocabulary=[
                ("safety goggles", "lunettes de protection", ""),
                ("lab coat", "blouse", ""),
                ("fume hood", "hotte aspirante", ""),
                ("sample", "échantillon", ""),
                ("protocol / procedure", "protocole", ""),
            ],
            phrases=[
                ("Put on your safety goggles before you start.", "Sécurité"),
                ("Never pipette by mouth.", "Interdiction"),
                ("Add 10 millilitres of the solution and stir gently.", "Consigne"),
                ("Record your measurements in the table.", "Relevés"),
                ("The samples were heated to 80 °C for ten minutes.", "Protocole (compte rendu)"),
            ],
            example=(
                "Consignes de TP",
                "Before you start, put on your lab coat and safety goggles. Work under the fume hood. Add 10 millilitres "
                "of the solution to the beaker and stir gently. Never pipette by mouth. Record your measurements in the "
                "table every two minutes.",
            ),
            pitfalls=[
                "« Manipulation » (TP) se dit « experiment » ou « lab work » ; « manipulation » a souvent un sens négatif.",
                "« Expérience » scientifique : « experiment », pas « experience ».",
            ],
            exercises=[
                q("li-1", "Consigne de sécurité :",
                  "Put on your safety goggles before you start.",
                  ["Wear your security glasses before to start.", "You put the protection glasses."],
                  "« Safety goggles » ; « before you start » ou « before starting »."),
                q("li-2", "« Une expérience » de laboratoire :",
                  "an experiment",
                  ["an experience", "a manipulation"],
                  "« Experiment »."),
                q("li-3", "Protocole au passif (compte rendu) :",
                  "The samples were heated to 80 °C.",
                  ["We heat the samples at 80 °C.", "The samples heated to 80 °C."],
                  "Passif + prétérit pour un protocole réalisé."),
            ],
            practice=("enseignant", "Rédige en anglais les consignes d’un TP de ma discipline, avec les règles de sécurité."),
        ),
        lesson(
            "hypotheses-results",
            "Hypotheses and results",
            12,
            objectives=[
                "Formuler une hypothèse et une prédiction",
                "Comparer résultats et prédictions",
                "Discuter des sources d’erreur",
            ],
            intro=(
                "La démarche scientifique se raconte en anglais avec quelques structures récurrentes : « We hypothesise "
                "that… », « If…, then… », « The results are consistent with… ». Les sources d’erreur se discutent avec "
                "prudence."
            ),
            vocabulary=[
                ("hypothesis (pl. hypotheses)", "hypothèse", ""),
                ("assumption", "hypothèse de travail, supposition", ""),
                ("to be consistent with", "être cohérent avec", ""),
                ("source of error", "source d’erreur", ""),
                ("outlier", "valeur aberrante", ""),
            ],
            phrases=[
                ("We hypothesise that temperature affects the reaction rate.", "Hypothèse"),
                ("If the temperature rises, then the rate should increase.", "Prédiction"),
                ("The results are consistent with our prediction.", "Comparaison"),
                ("One possible source of error is…", "Erreurs"),
                ("This outlier may be due to a calibration problem.", "Valeur aberrante"),
            ],
            example=(
                "Discussion de TP",
                "We hypothesised that temperature affects the reaction rate. If the temperature rises, then the rate "
                "should increase. Overall, the results are consistent with this prediction. One possible source of error "
                "is heat loss; the outlier at 60 °C may be due to a calibration problem.",
            ),
            pitfalls=[
                "« Hypothesis » (hypothèse testée) ≠ « assumption » (supposition admise pour raisonner).",
                "Pluriel : « hypotheses » (prononcé « hy-PO-the-sees »).",
            ],
            exercises=[
                q("hr-1", "Formuler une hypothèse :",
                  "We hypothesise that light affects growth.",
                  ["We make the hypothesis that light affects the growth.", "We suppose light affect growth."],
                  "« Hypothesise that » (UK) / « hypothesize » (US)."),
                q("hr-2", "« Les résultats sont cohérents avec notre prédiction » :",
                  "The results are consistent with our prediction.",
                  ["The results are coherent to our prediction.", "The results agree to our prediction."],
                  "« Consistent with » ; « coherent » s’emploie pour un raisonnement."),
                q("hr-3", "Le pluriel de « hypothesis » :",
                  "hypotheses",
                  ["hypothesises", "hypothesis's"],
                  "Pluriel savant en -es."),
            ],
            practice=("expliquer", "Explique la différence entre hypothesis, assumption, prediction et theory avec des exemples de ma discipline."),
        ),
    ],
)

SOCIAL_SCIENCES = course(
    "economics-social-sciences",
    title="Economics & Social Sciences in English",
    title_fr="Économie et sciences sociales en anglais",
    group="sciences-sociales",
    domains=["economie", "pedagogie"],
    level="B1 → C1",
    summary="Décrire des tendances, argumenter, citer des sources et animer un débat en anglais.",
    cover=2,
    lessons=[
        lesson(
            "describing-trends",
            "Describing economic trends",
            12,
            objectives=[
                "Décrire l’évolution d’un indicateur",
                "Nuancer l’intensité et la vitesse d’une variation",
                "Parler de causes et de conséquences",
            ],
            intro=(
                "Inflation, chômage, croissance : la description de tendances est au cœur de l’enseignement de l’économie. "
                "On combine un verbe de variation, un adverbe d’intensité et une période, puis on explique la cause."
            ),
            vocabulary=[
                ("growth rate", "taux de croissance", ""),
                ("unemployment rate", "taux de chômage", ""),
                ("to rise sharply / slightly", "augmenter fortement / légèrement", ""),
                ("to fluctuate", "fluctuer", ""),
                ("as a result of", "en raison de", ""),
            ],
            phrases=[
                ("Inflation rose sharply in 2022.", "Variation forte"),
                ("Unemployment fell slightly over the period.", "Variation faible"),
                ("Oil prices fluctuated throughout the decade.", "Fluctuation"),
                ("This was largely a result of…", "Cause"),
                ("This led to a decline in purchasing power.", "Conséquence"),
            ],
            example=(
                "Commentaire d’indicateurs",
                "Inflation rose sharply in 2022, largely as a result of higher energy and food prices. This led to a "
                "decline in purchasing power. Meanwhile, unemployment fell slightly over the period, while oil prices "
                "fluctuated throughout the decade.",
            ),
            pitfalls=[
                "« Rise » (intransitif : les prix augmentent) ≠ « raise » (transitif : augmenter les prix).",
                "« Économie » au sens de discipline : « economics » ; au sens du système : « the economy ».",
            ],
            exercises=[
                q("dt-1", "« Les prix ont fortement augmenté » :",
                  "Prices rose sharply.",
                  ["Prices raised strongly.", "Prices have risen strong."],
                  "« Rise » est intransitif ; adverbe « sharply »."),
                q("dt-2", "« L’économie » (la discipline enseignée) :",
                  "economics",
                  ["economy", "the economies"],
                  "« Economics » (discipline) ; « the economy » (système)."),
                q("dt-3", "Exprimer une conséquence :",
                  "This led to a decline in purchasing power.",
                  ["This conducted to a decline of the purchase power.", "This led at a decline of buying power."],
                  "« Lead to » ; « purchasing power »."),
            ],
            practice=("expliquer", "Donne-moi des exemples pour décrire l’évolution de l’inflation et du chômage dans un cours d’économie."),
        ),
        lesson(
            "argumentation-sources",
            "Argumentation and citing sources",
            12,
            objectives=[
                "Structurer un argument (thèse, appui, limite)",
                "Citer et rapporter la pensée d’un auteur",
                "Utiliser les verbes de citation adaptés",
            ],
            intro=(
                "En sciences sociales, on argumente en s’appuyant sur la littérature. Les verbes de citation (argue, "
                "claim, suggest, note) indiquent la position de l’auteur et la vôtre : « claim » laisse entendre une "
                "réserve, « demonstrate » une adhésion."
            ),
            vocabulary=[
                ("to argue", "soutenir (une thèse)", ""),
                ("to claim", "affirmer (avec réserve)", ""),
                ("evidence", "éléments probants, preuves", "Indénombrable."),
                ("counter-argument", "contre-argument", ""),
                ("according to", "selon", ""),
            ],
            phrases=[
                ("Sen (1999) argues that development is freedom.", "Rapporter une thèse"),
                ("According to recent evidence, …", "S’appuyer sur des données"),
                ("However, critics point out that…", "Contre-argument"),
                ("While this view is influential, it overlooks…", "Nuancer"),
                ("This supports the hypothesis that…", "Conclure"),
            ],
            example=(
                "Paragraphe argumenté",
                "Sen (1999) argues that development should be understood as the expansion of freedoms. According to "
                "recent evidence, access to education is a key factor. However, critics point out that this approach is "
                "hard to measure. While the capability approach is influential, it overlooks institutional constraints.",
            ),
            pitfalls=[
                "« Evidence » est indénombrable : « a piece of evidence », jamais « evidences ».",
                "« According to me » est maladroit : « In my view » ou « I would argue that ».",
            ],
            exercises=[
                q("as-1", "Choisissez la forme correcte :",
                  "There is strong evidence that…",
                  ["There are strong evidences that…", "There is a strong evidences that…"],
                  "« Evidence » est indénombrable."),
                q("as-2", "Pour donner son avis dans un écrit académique :",
                  "I would argue that…",
                  ["According to me, …", "For me, it is evident that…"],
                  "« I would argue » est la formule attendue."),
                q("as-3", "Quel verbe marque une réserve vis-à-vis de l’auteur cité ?",
                  "claims",
                  ["demonstrates", "shows"],
                  "« Claim » suggère que l’affirmation reste à prouver."),
            ],
            practice=("recherche", "Aide-moi à rédiger un paragraphe argumenté en anglais, avec citations, sur un sujet de ma discipline."),
        ),
        lesson(
            "leading-a-debate",
            "Leading a seminar debate",
            12,
            objectives=[
                "Lancer et cadrer un débat en séminaire",
                "Distribuer la parole et relancer",
                "Synthétiser les positions",
            ],
            intro=(
                "Le séminaire anglo-saxon repose sur le débat. L’enseignant pose une question ouverte, distribue la "
                "parole, oppose les points de vue et conclut par une synthèse. Le ton reste neutre et inclusif."
            ),
            vocabulary=[
                ("to chair a debate", "animer un débat", ""),
                ("to take turns", "parler à tour de rôle", ""),
                ("point of view / standpoint", "point de vue", ""),
                ("to play devil’s advocate", "se faire l’avocat du diable", ""),
                ("common ground", "terrain d’entente", ""),
            ],
            phrases=[
                ("Today’s question is: should…? Who would like to start?", "Lancer"),
                ("Let’s hear from someone who hasn’t spoken yet.", "Distribuer la parole"),
                ("Would anyone like to challenge this view?", "Relancer"),
                ("Let me play devil’s advocate for a moment.", "Provoquer la réflexion"),
                ("So, there seems to be some common ground on…", "Synthèse"),
            ],
            example=(
                "Animation de séminaire",
                "Today’s question is: should universities charge tuition fees? Who would like to start? … Thank you. "
                "Let’s hear from someone who hasn’t spoken yet. Would anyone like to challenge this view? Let me play "
                "devil’s advocate for a moment… So, there seems to be some common ground on the need for scholarships.",
            ),
            pitfalls=[
                "« Animer » un débat : « chair », « lead » ou « moderate », pas « animate ».",
                "« Discuter de quelque chose » : « discuss something » (sans « about »).",
            ],
            exercises=[
                q("ld-1", "« Animer un débat » :",
                  "chair a debate",
                  ["animate a debate", "make a debate alive"],
                  "« Chair », « lead » ou « moderate »."),
                q("ld-2", "Pour faire participer un étudiant silencieux :",
                  "Let's hear from someone who hasn't spoken yet.",
                  ["You, why you don't speak?", "The silent ones must speak now."],
                  "Formule inclusive et bienveillante."),
                q("ld-3", "Choisissez la forme correcte :",
                  "We will discuss this issue.",
                  ["We will discuss about this issue.", "We will discuss on this issue."],
                  "« Discuss » est transitif direct."),
            ],
            practice=("speaking", "Let's practise chairing a seminar debate: give me a controversial question in my field and react to my moderation."),
        ),
    ],
)

DISCIPLINE_COURSES = [MEDICINE, ENGINEERING, SCIENCES, SOCIAL_SCIENCES]
