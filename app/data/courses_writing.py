"""Module E — Academic Writing (cahier des charges §4.6)."""
from app.data.courses_base import course, lesson, q

ACADEMIC_WRITING = course(
    "academic-writing",
    title="Academic Writing",
    title_fr="Rédaction académique en anglais",
    group="transversal",
    domains=["pedagogie", "physique", "medecine", "genie", "economie", "biologie", "informatique", "nlp"],
    level="B1 → C1",
    summary="Paragraphes structurés, introductions et conclusions, méthode et résultats, clarté et style académique.",
    cover=3,
    lessons=[
        lesson(
            "academic-paragraph",
            "Structuring an academic paragraph",
            12,
            objectives=[
                "Construire un paragraphe autour d’une phrase-thème",
                "Relier les idées avec des connecteurs logiques",
                "Conclure un paragraphe sans répéter",
            ],
            intro=(
                "Un paragraphe académique développe une seule idée. Il commence par une phrase-thème (topic sentence) "
                "qui annonce cette idée, la développe avec des arguments, des données ou des exemples, puis se termine "
                "par une phrase qui en tire la conséquence ou fait la transition. Les connecteurs (however, therefore, "
                "in addition) rendent la logique visible au lecteur."
            ),
            vocabulary=[
                ("topic sentence", "phrase-thème", "Première phrase, qui annonce l’idée du paragraphe."),
                ("supporting evidence", "éléments à l’appui", "Données, exemples, citations."),
                ("furthermore", "de plus", "Ajoute un argument de même sens."),
                ("however", "cependant", "Toujours suivi d’une virgule en début de phrase."),
                ("consequently", "par conséquent", ""),
            ],
            phrases=[
                ("One major advantage of this approach is that…", "Phrase-thème"),
                ("For instance, …", "Donner un exemple"),
                ("In addition, …", "Ajouter un argument"),
                ("However, this result should be interpreted with caution.", "Nuancer"),
                ("Consequently, …", "Tirer une conséquence"),
            ],
            example=(
                "Paragraphe modèle",
                "One major advantage of blended learning is its flexibility. Students can review recorded lectures at "
                "their own pace, which is particularly useful for complex topics. For instance, in our first-year "
                "physics course, 70% of students watched the recordings at least twice before the exam. However, "
                "flexibility also requires autonomy, which not all students have developed. Consequently, blended "
                "courses should include regular checkpoints.",
            ),
            pitfalls=[
                "Une idée par paragraphe : si vous changez d’idée, changez de paragraphe.",
                "« Moreover » et « furthermore » ajoutent ; ils ne servent pas à opposer.",
                "Évitez « In this paragraph, I will… » : entrez directement dans l’idée.",
            ],
            exercises=[
                q("ap-1", "Quelle phrase est la meilleure phrase-thème ?",
                  "Peer assessment improves students’ understanding of evaluation criteria.",
                  ["In this paragraph, I will talk about peer assessment.",
                   "Peer assessment is a thing that many people use sometimes."],
                  "Une phrase-thème annonce une idée précise et défendable."),
                q("ap-2", "Pour introduire une idée opposée :",
                  "However, this method requires more time.",
                  ["Furthermore, this method requires more time.", "For instance, this method requires more time."],
                  "« However » marque l’opposition ; « furthermore » ajoute."),
                q("ap-3", "Pour tirer une conséquence :",
                  "Consequently, the protocol was revised.",
                  ["Nevertheless, the protocol was revised.", "Similarly, the protocol was revised."],
                  "« Consequently » = par conséquent."),
                q("ap-4", "Choisissez la ponctuation correcte :",
                  "However, the results were not significant.",
                  ["However the results, were not significant.", "However; the results were not significant."],
                  "« However » en tête de phrase est suivi d’une virgule."),
            ],
            practice=("recherche", "Corrige ce paragraphe académique : vérifie la phrase-thème, les connecteurs et la conclusion."),
        ),
        lesson(
            "introductions-conclusions",
            "Writing introductions and conclusions",
            15,
            objectives=[
                "Rédiger une introduction en entonnoir (contexte → lacune → objectif)",
                "Annoncer le plan d’un article ou d’un chapitre",
                "Conclure : rappel, apport, limites et perspectives",
            ],
            intro=(
                "L’introduction va du général au particulier : le contexte, ce que l’on sait, la lacune (gap) que votre "
                "travail comble, puis l’objectif et le plan. La conclusion fait le chemin inverse : elle rappelle "
                "l’objectif, résume les résultats principaux, précise l’apport, reconnaît les limites et ouvre des "
                "perspectives. Elle n’introduit pas de résultat nouveau."
            ),
            vocabulary=[
                ("research gap", "lacune de la recherche", "Ce que la littérature n’a pas encore traité."),
                ("to address", "traiter, aborder", "« This paper addresses… »"),
                ("outline", "plan, grandes lignes", ""),
                ("contribution", "apport", ""),
                ("further research", "recherches futures", "« further » et non « farther »."),
            ],
            phrases=[
                ("In recent years, there has been growing interest in…", "Contexte"),
                ("However, little attention has been paid to…", "Lacune"),
                ("This paper aims to address this gap by…", "Objectif"),
                ("The remainder of this paper is organised as follows.", "Annoncer le plan"),
                ("Further research is needed to…", "Perspectives"),
            ],
            example=(
                "Introduction (extrait)",
                "In recent years, there has been growing interest in English-medium instruction in Algerian universities. "
                "However, little attention has been paid to how lecturers adapt their teaching strategies. This paper "
                "aims to address this gap by analysing 30 recorded lectures. The remainder of this paper is organised "
                "as follows: Section 2 reviews the literature, Section 3 describes the method and Section 4 discusses "
                "the results.",
            ),
            pitfalls=[
                "Ne commencez pas par « Since the dawn of time… » : partez d’un contexte précis.",
                "La conclusion ne contient ni nouvelle donnée ni nouvelle référence.",
                "« In conclusion » suffit ; évitez « To conclude, in conclusion… ».",
            ],
            exercises=[
                q("ic-1", "Pour signaler la lacune de la recherche :",
                  "However, little attention has been paid to rural schools.",
                  ["However, many attention was paid to rural schools.", "However, rural schools are a gap."],
                  "« Little attention has been paid to… » est la formule classique."),
                q("ic-2", "Pour annoncer le plan de l’article :",
                  "The remainder of this paper is organised as follows.",
                  ["The rest of this paper will be organised like this.", "The remaining of this paper is organised as follow."],
                  "Formule figée : « the remainder of this paper is organised as follows »."),
                q("ic-3", "Que ne doit PAS contenir une conclusion ?",
                  "New results that were not presented before",
                  ["A summary of the main findings", "The limitations of the study"],
                  "La conclusion synthétise ; elle n’apporte pas de résultat nouveau."),
                q("ic-4", "Pour ouvrir des perspectives :",
                  "Further research is needed to confirm these findings.",
                  ["Farther research is needing to confirm these findings.", "More researches are needed to confirm these findings."],
                  "« Further research » ; « research » est indénombrable (pas de « researches »)."),
            ],
            practice=("recherche", "Aide-moi à rédiger l’introduction de mon article : contexte, lacune, objectif et plan."),
        ),
        lesson(
            "methods-results",
            "Describing methodology and results",
            15,
            objectives=[
                "Décrire une méthode au passé et à la voix passive",
                "Présenter des résultats chiffrés avec précision",
                "Distinguer résultats et interprétation",
            ],
            intro=(
                "La section méthode décrit ce qui a été fait, au prétérit, souvent à la voix passive : « Samples were "
                "collected… ». Les résultats présentent les données sans les interpréter : « Table 2 shows that… », "
                "« The mean score increased from 11.2 to 13.5 ». L’interprétation (pourquoi, ce que cela signifie) va "
                "dans la discussion, avec prudence."
            ),
            vocabulary=[
                ("sample", "échantillon", ""),
                ("to collect data", "recueillir des données", ""),
                ("mean / median", "moyenne / médiane", ""),
                ("significant", "significatif", "Au sens statistique : à réserver aux tests statistiques."),
                ("to account for", "expliquer, représenter", "« Women accounted for 60% of participants. »"),
            ],
            phrases=[
                ("Data were collected through a questionnaire administered to…", "Méthode"),
                ("Participants were randomly assigned to two groups.", "Méthode"),
                ("As shown in Table 2, …", "Renvoyer à une figure"),
                ("The mean score rose from 11.2 to 13.5.", "Évolution chiffrée"),
                ("This difference was statistically significant (p < 0.05).", "Significativité"),
            ],
            example=(
                "Résultats (extrait)",
                "A total of 120 students took part in the study. As shown in Table 2, the mean score of the experimental "
                "group rose from 11.2 to 13.5, whereas the control group remained stable. This difference was "
                "statistically significant (p < 0.05).",
            ),
            pitfalls=[
                "« Significant » a un sens statistique : ne l’employez pas pour dire « important ».",
                "Pas de virgule décimale : écrivez 13.5 et non 13,5.",
                "Évitez « We did a questionnaire » : « We administered a questionnaire ».",
            ],
            exercises=[
                q("mr-1", "Pour décrire la collecte des données :",
                  "Data were collected through semi-structured interviews.",
                  ["Data are collecting by semi-structured interviews.", "We did interviews semi-structured for the data."],
                  "Prétérit passif : « data were collected »."),
                q("mr-2", "Pour renvoyer à un tableau :",
                  "As shown in Table 3, the error rate decreased.",
                  ["Like shown in the Table 3, the error rate decreased.", "As it is showing Table 3, the error rate decreased."],
                  "« As shown in Table 3 » ; pas d’article devant « Table 3 »."),
                q("mr-3", "Écrivez correctement le nombre « 13,5 » en anglais :",
                  "13.5", ["13,5", "13'5"],
                  "L’anglais utilise le point décimal."),
                q("mr-4", "Quelle phrase relève de la discussion et non des résultats ?",
                  "This improvement may be explained by the weekly feedback sessions.",
                  ["The mean score increased by 2.3 points.", "Table 2 presents the scores of both groups."],
                  "Expliquer pourquoi est une interprétation : elle va dans la discussion."),
            ],
            practice=("recherche", "Relis ma section méthode et résultats : temps verbaux, voix passive et présentation des chiffres."),
        ),
        lesson(
            "clarity-style",
            "Clarity, concision and academic style",
            12,
            objectives=[
                "Écrire des phrases claires et concises",
                "Choisir le registre académique",
                "Respecter les conventions de publication en anglais",
            ],
            intro=(
                "Le style académique anglais privilégie des phrases courtes et précises, un verbe fort plutôt qu’un nom "
                "(« analyse » plutôt que « carry out an analysis of »), pas de contractions (don’t, it’s) ni de "
                "vocabulaire familier (a lot of, things). Les revues demandent aussi de la cohérence : orthographe "
                "britannique ou américaine, abréviations définies à leur première occurrence, références au format exigé."
            ),
            vocabulary=[
                ("concise", "concis", ""),
                ("wordy", "verbeux", ""),
                ("register", "registre", "Formel, neutre ou familier."),
                ("to comply with", "respecter, se conformer à", "« comply with the journal guidelines »"),
                ("peer review", "évaluation par les pairs", ""),
            ],
            phrases=[
                ("We analysed the data.", "Plutôt que « We carried out an analysis of the data. »"),
                ("A considerable number of…", "Plutôt que « a lot of »"),
                ("It is not possible to…", "Plutôt que « It’s not possible to… »"),
                ("The manuscript complies with the journal’s guidelines.", "Conventions de publication"),
                ("Artificial intelligence (AI) is…", "Définir une abréviation à sa première occurrence"),
            ],
            example=(
                "Avant / après",
                "Before: « It is important to note that we carried out an analysis of a lot of things that are related "
                "to the performance of students. » After: « We analysed several factors related to student performance. »",
            ),
            pitfalls=[
                "Pas de contractions dans un article : « do not », « it is ».",
                "Gardez une seule orthographe : « analyse » (britannique) ou « analyze » (américaine), pas les deux.",
                "Définissez chaque abréviation la première fois : « natural language processing (NLP) ».",
            ],
            exercises=[
                q("cs-1", "Quelle version est la plus concise ?",
                  "We analysed the results.",
                  ["We carried out an analysis of the results.", "An analysis of the results was carried out by us."],
                  "Un verbe fort (« analysed ») plutôt qu’un nom (« carried out an analysis »)."),
                q("cs-2", "Quel registre convient à un article ?",
                  "A considerable number of participants withdrew.",
                  ["A lot of participants dropped out.", "Loads of participants quit."],
                  "« A considerable number of » et « withdrew » relèvent du registre académique."),
                q("cs-3", "Comment introduire une abréviation ?",
                  "Natural language processing (NLP) is widely used.",
                  ["NLP (natural language processing) is widely used.", "NLP is widely used."],
                  "Forme complète d’abord, puis l’abréviation entre parenthèses."),
                q("cs-4", "Quelle phrase respecte le style académique ?",
                  "It is not possible to generalise these findings.",
                  ["It's not possible to generalise these findings.", "You can't really generalise these findings."],
                  "Pas de contractions ni de « you » générique dans un article."),
            ],
            practice=("recherche", "Rends ce paragraphe plus concis et plus académique, et explique chaque modification."),
        ),
    ],
)

WRITING_COURSES = [ACADEMIC_WRITING]
