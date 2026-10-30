"""Cours transversaux : enseigner, animer, publier en anglais."""
from app.data.courses_base import course, lesson, q

LECTURING = course(
    "lecturing-in-english",
    title="Lecturing in English",
    title_fr="Donner un cours magistral en anglais",
    group="transversal",
    domains=["pedagogie", "physique", "medecine", "genie", "economie", "biologie", "informatique", "nlp"],
    level="B1 → C1",
    summary="Ouvrir un cours, annoncer le plan, enchaîner les parties, exploiter le tableau et conclure avec clarté.",
    cover=0,
    lessons=[
        lesson(
            "opening-a-lecture",
            "Opening a lecture",
            12,
            objectives=[
                "Accueillir les étudiants et poser le cadre de la séance",
                "Annoncer l’objectif et le plan du cours",
                "Relier la séance au cours précédent",
            ],
            intro=(
                "Les deux premières minutes d’un cours en anglais décident de l’attention de l’amphi. Une ouverture "
                "efficace suit trois temps : accueil bref, rappel de la séance précédente, puis objectif et plan. "
                "Phrases courtes, débit posé : on annonce ce qui va se passer avant de le faire."
            ),
            vocabulary=[
                ("learning outcome", "objectif d’apprentissage", "Ce que l’étudiant saura faire à la fin."),
                ("outline", "plan", "« Here is the outline of today’s lecture. »"),
                ("to recap", "récapituler", "Rappel rapide de la séance précédente."),
                ("handout", "polycopié", "Document distribué aux étudiants."),
                ("to cover", "traiter (un sujet)", "« Today we will cover three topics. »"),
            ],
            phrases=[
                ("Good morning, everyone. Let’s get started.", "Ouvrir la séance"),
                ("Last time, we looked at… Today, we will build on that.", "Relier au cours précédent"),
                ("By the end of this session, you will be able to…", "Annoncer l’objectif"),
                ("The lecture is divided into three parts.", "Annoncer le plan"),
                ("Please feel free to interrupt me if something is unclear.", "Inviter les questions"),
            ],
            example=(
                "Ouverture d’un cours de thermodynamique",
                "Good morning, everyone. Let’s get started. Last time, we introduced the first law of thermodynamics. "
                "Today, we will build on that and look at entropy. By the end of this session, you will be able to "
                "explain why some processes are irreversible. The lecture is divided into three parts: first, a "
                "definition; second, two classic examples; and finally, a short exercise.",
            ),
            pitfalls=[
                "« Today we will see… » est un calque de « nous allons voir » : préférez « look at », « cover » ou « discuss ».",
                "Évitez « Hello guys » en amphi : « Good morning, everyone » est neutre et professionnel.",
            ],
            exercises=[
                q("ol-1", "Quelle phrase annonce le mieux l’objectif de la séance ?",
                  "By the end of this session, you will be able to solve linear systems.",
                  ["At the end of the session, you will know to solve linear systems.", "This session's finality is solving linear systems."],
                  "« Be able to + verbe » est la formule standard ; « finality » est un faux ami."),
                q("ol-2", "Pour relier le cours au précédent :",
                  "Last time, we looked at vectors. Today, we will build on that.",
                  ["The last time, we have seen vectors.", "Before, we saw vectors, now different."],
                  "« Last time » (sans article) + prétérit ; « build on » marque la continuité."),
                q("ol-3", "Le meilleur équivalent de « Voici le plan du cours » :",
                  "Here is the outline of today's lecture.",
                  ["Here is the plan of today's course.", "This is the program of the lecture."],
                  "« Outline » est le terme attendu ; « course » désigne tout l’enseignement, pas la séance."),
            ],
            practice=("speaking", "Let's practise opening my next lecture: I will say my opening, then correct it and suggest a better version."),
        ),
        lesson(
            "signposting",
            "Signposting and transitions",
            14,
            objectives=[
                "Guider l’auditoire d’une partie à l’autre",
                "Mettre en relief les points importants",
                "Revenir en arrière et faire des synthèses partielles",
            ],
            intro=(
                "Le « signposting » consiste à dire où l’on est dans le cours et où l’on va. En anglais académique, il "
                "est plus explicite qu’en français : on annonce chaque transition, on souligne l’essentiel et on résume "
                "régulièrement. C’est ce qui permet à un auditoire non natif de vous suivre."
            ),
            vocabulary=[
                ("signposting", "balisage du discours", "Formules qui indiquent la structure."),
                ("to move on to", "passer à", "« Let’s move on to the second part. »"),
                ("to digress", "faire une digression", "« Let me digress for a moment. »"),
                ("key takeaway", "point essentiel à retenir", "« The key takeaway is… »"),
                ("to sum up", "résumer", "« To sum up, … »"),
            ],
            phrases=[
                ("Having established this, let’s move on to…", "Enchaîner après un résultat"),
                ("This is the key point, so let me repeat it.", "Souligner l’essentiel"),
                ("Let me go back to what I said earlier about…", "Revenir en arrière"),
                ("So far, we have seen two things…", "Synthèse partielle"),
                ("To sum up, there are three main ideas.", "Conclure une partie"),
            ],
            example=(
                "Transition dans un cours d’économie",
                "So far, we have seen how supply responds to prices. Having established this, let’s move on to demand. "
                "This is the key point of today’s session, so let me repeat it: demand falls when prices rise, all "
                "else being equal. Let me go back for a moment to the graph we drew earlier…",
            ),
            pitfalls=[
                "« Resume » ne veut pas dire « résumer » mais « reprendre » : dites « sum up » ou « summarise ».",
                "« Actually » signifie « en fait », pas « actuellement » (« currently »).",
            ],
            exercises=[
                q("sp-1", "Pour passer à la partie suivante :",
                  "Let's move on to the second part.",
                  ["Let's pass to the second part.", "Let's go in the second part."],
                  "« Move on to » est la formule idiomatique ; « pass to » est un calque."),
                q("sp-2", "Pour insister sur un point important :",
                  "This is the key point, so let me repeat it.",
                  ["This is the capital point, I repeat it.", "Here is the point the most important."],
                  "« Key point » ; « capital » dans ce sens est un gallicisme."),
                q("sp-3", "Choisissez la synthèse correcte :",
                  "To sum up, we have seen two methods.",
                  ["To resume, we have seen two methods.", "In resume, we saw two methods."],
                  "« To sum up » ; « resume » est un faux ami."),
            ],
            practice=("enseignant", "Donne-moi 10 formules de signposting pour un cours de ma discipline, classées par fonction."),
        ),
        lesson(
            "board-and-slides",
            "Using the board and slides",
            12,
            objectives=[
                "Commenter une diapositive, un schéma ou une équation",
                "Lire à voix haute formules et graphiques",
                "Donner des consignes claires pendant l’écriture au tableau",
            ],
            intro=(
                "Quand vous écrivez ou projetez, verbalisez ce que vous faites : les étudiants doivent pouvoir suivre "
                "à l’oral ce qu’ils voient. On désigne la zone (top left, on the right-hand side), on décrit le type "
                "de support (graph, diagram, table) et on dit ce qu’il faut en retenir."
            ),
            vocabulary=[
                ("slide", "diapositive", "« As shown on this slide… »"),
                ("board / whiteboard", "tableau", "« Let me write this on the board. »"),
                ("x-axis / y-axis", "abscisse / ordonnée", "« The x-axis shows time. »"),
                ("bullet point", "puce", "Élément d’une liste."),
                ("to zoom in on", "se focaliser sur", "« Let’s zoom in on this part. »"),
            ],
            phrases=[
                ("As shown on this slide, …", "Commenter une diapositive"),
                ("Let me write this on the board.", "Annoncer l’écriture"),
                ("The x-axis shows time, and the y-axis shows temperature.", "Décrire un graphique"),
                ("Look at the top left of the diagram.", "Désigner une zone"),
                ("Can everyone see this at the back?", "Vérifier la visibilité"),
            ],
            example=(
                "Commenter un graphique",
                "As shown on this slide, the x-axis shows time, in seconds, and the y-axis shows the temperature of the "
                "sample. Look at the top right of the graph: the curve flattens out. Let me write the equation on the "
                "board so that you can copy it. Can everyone see this at the back?",
            ),
            pitfalls=[
                "« Tableau » au sens de table de données se dit « table », pas « board ».",
                "On lit « x² » « x squared » et « √x » « the square root of x ».",
            ],
            exercises=[
                q("bs-1", "Pour commenter une diapositive :",
                  "As shown on this slide, the rate increases.",
                  ["Like you see on this slide, the rate increases.", "As it is shown in this slide, rate is increasing."],
                  "« As shown on this slide » est la formule consacrée."),
                q("bs-2", "« L’axe des abscisses représente le temps » se dit :",
                  "The x-axis shows time.",
                  ["The abscissa axis represents the time.", "The horizontal shows the time."],
                  "« x-axis » (ou « horizontal axis ») ; « abscissa » est rare à l’oral."),
                q("bs-3", "Comment lire « x² » à voix haute ?",
                  "x squared",
                  ["x square", "x two"],
                  "« Squared » (participe) ; « cubed » pour la puissance 3, « to the power of n » ensuite."),
            ],
            practice=("prononciation", "Comment lire à voix haute des équations et des unités courantes de ma discipline ?"),
        ),
        lesson(
            "closing-a-lecture",
            "Closing a lecture",
            10,
            objectives=[
                "Résumer les idées clés",
                "Donner le travail à faire et annoncer la suite",
                "Clore la séance de façon professionnelle",
            ],
            intro=(
                "Une bonne fin de cours se prépare : gardez trois à cinq minutes pour la synthèse, le travail personnel "
                "et l’annonce de la séance suivante. Les étudiants retiennent surtout ce qui est dit en dernier."
            ),
            vocabulary=[
                ("assignment", "devoir, travail à rendre", "« The assignment is due next week. »"),
                ("due date / deadline", "date limite", "« The deadline is Friday. »"),
                ("reading list", "bibliographie de cours", "Lectures conseillées."),
                ("office hours", "permanence", "Créneau où l’enseignant reçoit."),
                ("to wrap up", "conclure", "« Let’s wrap up. »"),
            ],
            phrases=[
                ("Let’s wrap up. The three things to remember are…", "Résumer"),
                ("For next week, please read chapter 4.", "Donner un travail"),
                ("The assignment is due on Friday.", "Fixer une échéance"),
                ("Next time, we will look at…", "Annoncer la suite"),
                ("Thank you for your attention. See you on Monday.", "Clore"),
            ],
            example=(
                "Fin d’un cours d’informatique",
                "Let’s wrap up. The three things to remember are: what a hash function is, why collisions happen, and "
                "how to handle them. For next week, please read chapter 4 and try exercises 1 to 3. The assignment is "
                "due on Friday. Next time, we will look at binary trees. Thank you for your attention.",
            ),
            pitfalls=[
                "« Devoir » à rendre : « assignment » ou « homework » (indénombrable : « some homework », jamais « homeworks »).",
                "« Lecture » signifie « cours magistral » ; la lecture d’un texte se dit « reading ».",
            ],
            exercises=[
                q("cl-1", "Pour donner une lecture à faire :",
                  "For next week, please read chapter 4.",
                  ["For next week, please do the lecture of chapter 4.", "For the next week, read the chapter 4."],
                  "« Lecture » est un faux ami ; pas d’article devant « chapter 4 »."),
                q("cl-2", "Choisissez la forme correcte :",
                  "Please do this homework before Monday.",
                  ["Please do these homeworks before Monday.", "Please make this homework before Monday."],
                  "« Homework » est indénombrable et se construit avec « do »."),
                q("cl-3", "Pour conclure la séance :",
                  "Let's wrap up.",
                  ["Let's conclude us.", "Let's finish the course here now we stop."],
                  "« Wrap up » est courant et naturel en fin de séance."),
            ],
            practice=("speaking", "Ask me to close a lecture in my discipline, then give me feedback on my summary and homework instructions."),
        ),
    ],
)

INTERACTION = course(
    "classroom-interaction",
    title="Managing Classroom Interaction",
    title_fr="Animer les échanges en séance",
    group="transversal",
    domains=["pedagogie", "physique", "medecine", "genie", "economie", "biologie", "informatique", "nlp"],
    level="B1 → C1",
    summary="Susciter et gérer les questions, animer les TD et groupes de travail, donner un retour constructif.",
    cover=1,
    lessons=[
        lesson(
            "handling-questions",
            "Inviting and handling questions",
            12,
            objectives=[
                "Inviter les questions et reformuler celles des étudiants",
                "Répondre quand on ne connaît pas la réponse",
                "Recentrer un échange qui dérive",
            ],
            intro=(
                "Répondre à une question imprévue est le moment le plus redouté en anglais. La clé : gagner quelques "
                "secondes en reformulant, répondre simplement, et assumer de vérifier plus tard si nécessaire."
            ),
            vocabulary=[
                ("to rephrase", "reformuler", "« Let me rephrase your question. »"),
                ("off the top of my head", "de mémoire, sans vérifier", "Pour une réponse prudente."),
                ("to get back to someone", "revenir vers quelqu’un", "« I’ll get back to you. »"),
                ("tangent", "digression", "« That’s an interesting tangent. »"),
                ("follow-up question", "question complémentaire", ""),
            ],
            phrases=[
                ("That’s a good question. If I understand correctly, you’re asking whether…", "Reformuler"),
                ("I’m not sure off the top of my head; I’ll check and get back to you.", "Ne pas savoir"),
                ("Does that answer your question?", "Vérifier la réponse"),
                ("Let’s discuss that after class.", "Reporter une question hors sujet"),
                ("Any other questions before we move on?", "Relancer"),
            ],
            example=(
                "Une question imprévue",
                "That’s a good question. If I understand correctly, you’re asking whether the model still works at very "
                "low temperatures. Honestly, I’m not sure off the top of my head. I’ll check and get back to you next "
                "week. Does that help for now? Any other questions before we move on?",
            ),
            pitfalls=[
                "« Pose a question » est correct mais formel ; à l’oral, « ask a question » est plus naturel.",
                "Ne dites pas « I don’t know » sec : ajoutez ce que vous allez faire (« I’ll check »).",
            ],
            exercises=[
                q("hq-1", "Pour reformuler une question :",
                  "If I understand correctly, you're asking whether…",
                  ["If I understood well, you ask if…", "So your question is wrong because…"],
                  "Reformuler montre l’écoute et laisse le temps de réfléchir."),
                q("hq-2", "Vous ne connaissez pas la réponse :",
                  "I'm not sure off the top of my head; I'll check and get back to you.",
                  ["I don't know. Next question.", "Nobody knows that."],
                  "Réponse honnête et professionnelle, avec engagement."),
                q("hq-3", "Pour recadrer une digression :",
                  "That's an interesting tangent, but let's get back to the main point.",
                  ["Stop, this is out of the subject.", "This is not the question of today."],
                  "Recadrage courtois ; « out of the subject » est un calque."),
            ],
            practice=("speaking", "Ask me three difficult questions a student might ask in my discipline, one at a time, and coach my answers."),
        ),
        lesson(
            "running-tutorials",
            "Running tutorials and group work",
            12,
            objectives=[
                "Donner des consignes de travail en groupe",
                "Gérer le temps et circuler entre les groupes",
                "Organiser la restitution",
            ],
            intro=(
                "En TD, les consignes doivent être brèves, numérotées et vérifiées. Annoncez la tâche, le temps, le "
                "format du rendu, puis demandez à un étudiant de reformuler la consigne."
            ),
            vocabulary=[
                ("tutorial / seminar", "travaux dirigés", ""),
                ("lab session", "travaux pratiques", ""),
                ("to pair up", "se mettre par deux", "« Please pair up. »"),
                ("worksheet", "feuille d’exercices", ""),
                ("to report back", "faire la restitution", "« Each group will report back. »"),
            ],
            phrases=[
                ("Please work in groups of three.", "Former des groupes"),
                ("You have fifteen minutes for this task.", "Fixer le temps"),
                ("Could someone tell me what you have to do?", "Vérifier la consigne"),
                ("Two more minutes, please.", "Gérer le temps"),
                ("Each group will report back in two minutes.", "Restitution"),
            ],
            example=(
                "Consigne de TD",
                "Please work in groups of three. You have fifteen minutes to solve exercises 2 and 3 on the worksheet. "
                "Write your final answers on a single sheet. Could someone tell me what you have to do? Great. At the "
                "end, each group will report back in two minutes.",
            ),
            pitfalls=[
                "« Travaux pratiques » ≠ « practical work » au sens large : dites « lab session » ou « practical ».",
                "« Exercise » (exercice) s’écrit sans « c » après le « x ».",
            ],
            exercises=[
                q("rt-1", "Pour former des binômes :",
                  "Please pair up.",
                  ["Please make couples.", "Please do binomials."],
                  "« Pair up » ; « binôme » n’a pas d’équivalent littéral."),
                q("rt-2", "« Vous avez quinze minutes » :",
                  "You have fifteen minutes for this task.",
                  ["You dispose of fifteen minutes.", "You are fifteen minutes."],
                  "« Disposer de » est un faux ami ; on dit simplement « have »."),
                q("rt-3", "« TP » se dit :",
                  "lab session",
                  ["practical joke", "work practice"],
                  "« Lab session » ou « practical »."),
            ],
            practice=("enseignant", "Prépare-moi une consigne de travail de groupe en anglais pour un TD de ma discipline, avec gestion du temps."),
        ),
        lesson(
            "giving-feedback",
            "Giving feedback to students",
            10,
            objectives=[
                "Valoriser une bonne réponse sans exagérer",
                "Corriger une erreur avec tact",
                "Encourager la participation",
            ],
            intro=(
                "Le retour en anglais académique est souvent plus encourageant qu’en français. La structure classique : "
                "reconnaître ce qui est juste, préciser ce qui doit être amélioré, proposer une piste."
            ),
            vocabulary=[
                ("feedback", "retour, appréciation", "Indénombrable : « some feedback »."),
                ("to be on the right track", "être sur la bonne voie", ""),
                ("to double-check", "revérifier", ""),
                ("grade / mark", "note", ""),
                ("rubric", "grille d’évaluation", ""),
            ],
            phrases=[
                ("Good point. Can you explain why?", "Valoriser et approfondir"),
                ("You’re on the right track, but…", "Corriger avec tact"),
                ("Not quite. Let’s look at it together.", "Signaler une erreur"),
                ("Could you double-check the units?", "Pointer un détail"),
                ("Thanks for sharing that.", "Remercier une intervention"),
            ],
            example=(
                "Corriger une réponse",
                "You’re on the right track: the formula is correct. Not quite for the final value, though. Could you "
                "double-check the units? Let’s look at it together on the board. Thanks for sharing that — it’s a very "
                "common mistake.",
            ),
            pitfalls=[
                "« Feedback » est indénombrable : « a piece of feedback », jamais « feedbacks ».",
                "« Note » (note scolaire) se dit « mark » (UK) ou « grade » (US).",
            ],
            exercises=[
                q("gf-1", "Corriger avec tact :",
                  "You're on the right track, but check the second step.",
                  ["It's false, do it again.", "You are in the good way, but…"],
                  "« On the right track » ; « in the good way » est un calque."),
                q("gf-2", "Choisissez la forme correcte :",
                  "I'll give you some feedback on your essays.",
                  ["I'll give you feedbacks on your essays.", "I'll give you a feedbacks."],
                  "« Feedback » est indénombrable."),
                q("gf-3", "« Quelle note as-tu eue ? » (anglais britannique) :",
                  "What mark did you get?",
                  ["What note did you have?", "Which notation did you get?"],
                  "« Mark » (UK) / « grade » (US) ; « note » est un faux ami."),
            ],
            practice=("quiz", "Fais-moi un quiz de 5 questions sur les formules pour donner un retour constructif aux étudiants."),
        ),
    ],
)

RESEARCH = course(
    "research-and-publications",
    title="Research & Publications",
    title_fr="Rédiger et présenter ses travaux",
    group="transversal",
    domains=["pedagogie", "physique", "medecine", "genie", "economie", "biologie", "informatique", "nlp"],
    level="B2 → C1",
    summary="Abstract, prudence scientifique, réponse aux relecteurs et présentation en conférence internationale.",
    cover=2,
    lessons=[
        lesson(
            "writing-an-abstract",
            "Writing an abstract",
            15,
            objectives=[
                "Structurer un abstract en 4 mouvements",
                "Choisir les temps verbaux adaptés",
                "Écrire de façon concise et précise",
            ],
            intro=(
                "Un abstract suit presque toujours la même structure : contexte et problème, objectif, méthode, "
                "résultats et apport. Présent pour les faits établis et l’apport, prétérit pour ce que vous avez fait. "
                "Visez 150 à 250 mots, sans abréviation non définie ni référence."
            ),
            vocabulary=[
                ("to investigate", "étudier, examiner", "« This study investigates… »"),
                ("findings", "résultats", "Toujours au pluriel dans ce sens."),
                ("to outperform", "être plus performant que", ""),
                ("novel", "nouveau, inédit", "« a novel method »"),
                ("to shed light on", "éclairer", ""),
            ],
            phrases=[
                ("Despite recent advances, little is known about…", "Poser le problème"),
                ("This study aims to investigate…", "Objectif"),
                ("We collected data from… and analysed…", "Méthode (prétérit)"),
                ("Our findings show that…", "Résultats"),
                ("These results shed light on…", "Apport"),
            ],
            example=(
                "Abstract (extrait)",
                "Despite recent advances in renewable energy, little is known about the long-term performance of "
                "photovoltaic panels in Saharan conditions. This study aims to investigate the effect of dust "
                "accumulation on panel efficiency. We collected data from 40 installations over two years. Our findings "
                "show an average efficiency loss of 18%. These results shed light on optimal cleaning schedules.",
            ),
            pitfalls=[
                "« Has for objective » est un calque : écrivez « aims to ».",
                "« Data » est souvent traité comme pluriel en sciences : « the data are… » (« the data is » est aussi admis).",
            ],
            exercises=[
                q("ab-1", "Pour présenter l’objectif :",
                  "This study aims to investigate the effect of dust on efficiency.",
                  ["This study has for objective to investigate…", "This study aims investigating…"],
                  "« Aim to + verbe »."),
                q("ab-2", "Quel temps pour décrire votre méthode ?",
                  "We collected data from 40 sites.",
                  ["We collect data from 40 sites.", "We have collected data since 40 sites."],
                  "Prétérit pour ce qui a été fait pendant l’étude."),
                q("ab-3", "« Nos résultats montrent que… » :",
                  "Our findings show that…",
                  ["Our founds show that…", "Our results are showing that…"],
                  "« Findings » ; présent simple pour les résultats rapportés."),
            ],
            practice=("recherche", "Aide-moi à rédiger l’abstract de mon article : je te donne le contexte, la méthode et les résultats."),
        ),
        lesson(
            "hedging",
            "Hedging and academic stance",
            12,
            objectives=[
                "Nuancer une affirmation (hedging)",
                "Exprimer son accord ou son désaccord avec la littérature",
                "Éviter les affirmations trop catégoriques",
            ],
            intro=(
                "En anglais scientifique, on évite « prove » et « always » : on montre le degré de certitude. Les "
                "« hedges » (suggest, may, appear to, likely) ne trahissent pas un manque d’assurance, ils signalent la "
                "rigueur."
            ),
            vocabulary=[
                ("to suggest", "suggérer, indiquer", "« The results suggest that… »"),
                ("likely / unlikely", "probable / improbable", ""),
                ("to appear to", "sembler", ""),
                ("to a certain extent", "dans une certaine mesure", ""),
                ("in line with", "conforme à", "« in line with previous studies »"),
            ],
            phrases=[
                ("These findings suggest that…", "Interprétation prudente"),
                ("This may be due to…", "Hypothèse explicative"),
                ("It is likely that…", "Probabilité"),
                ("This is in line with previous studies (…).", "Accord avec la littérature"),
                ("Unlike previous work, our approach accounts for…", "Se démarquer"),
            ],
            example=(
                "Discussion",
                "These findings suggest that early exposure plays a role, although the effect appears to be smaller in "
                "older groups. This may be due to the limited sample size. Our results are in line with previous studies; "
                "unlike earlier work, however, our approach accounts for seasonal variation.",
            ),
            pitfalls=[
                "« Prove » est rarement justifié en sciences expérimentales : préférez « show », « demonstrate », « suggest ».",
                "« Contrary to » s’emploie pour une contradiction ; pour une simple différence, utilisez « unlike ».",
            ],
            exercises=[
                q("hg-1", "La formulation la plus prudente :",
                  "These results suggest that the treatment is effective.",
                  ["These results prove definitively the treatment works.", "These results are suggesting the treatment is effective."],
                  "« Suggest » au présent simple : prudence attendue."),
                q("hg-2", "Pour proposer une explication :",
                  "This may be due to the small sample size.",
                  ["This is because of the small sample size, certainly.", "This must be the small sample."],
                  "« May be due to » nuance la causalité."),
                q("hg-3", "Pour signaler l’accord avec la littérature :",
                  "This is in line with previous studies.",
                  ["This goes in the sense of previous studies.", "This is in the line of previous studies."],
                  "« In line with » ; « aller dans le sens de » est un calque."),
            ],
            practice=("recherche", "Reformule ces phrases de ma discussion en anglais académique prudent (hedging) : …"),
        ),
        lesson(
            "responding-to-reviewers",
            "Responding to reviewers",
            12,
            objectives=[
                "Remercier et répondre point par point",
                "Accepter ou contester poliment une remarque",
                "Indiquer précisément les modifications",
            ],
            intro=(
                "La lettre de réponse aux relecteurs est un exercice de courtoisie et de précision : citez chaque "
                "remarque, répondez-y, et indiquez où le manuscrit a été modifié (section, page, ligne)."
            ),
            vocabulary=[
                ("reviewer", "relecteur, évaluateur", ""),
                ("revised manuscript", "manuscrit révisé", ""),
                ("to address a comment", "répondre à une remarque", ""),
                ("accordingly", "en conséquence", ""),
                ("to clarify", "clarifier", ""),
            ],
            phrases=[
                ("We thank the reviewer for this insightful comment.", "Remercier"),
                ("We have revised Section 3 accordingly (page 5, lines 12–20).", "Indiquer la modification"),
                ("We respectfully disagree, because…", "Contester poliment"),
                ("To address this point, we have added…", "Répondre à une remarque"),
                ("We have clarified this in the revised manuscript.", "Clarifier"),
            ],
            example=(
                "Réponse à un relecteur",
                "Comment 2: The sample size seems small. — We thank the reviewer for this insightful comment. To address "
                "this point, we have added a power analysis in Section 2.3 (page 6, lines 4–15). We respectfully "
                "disagree, however, that the conclusions are affected, because the effect remains significant.",
            ),
            pitfalls=[
                "« In consequence » est un calque : écrivez « accordingly ».",
                "Pas d’article devant « Section 3 » ou « Figure 2 ».",
            ],
            exercises=[
                q("rr-1", "Pour indiquer une modification :",
                  "We have revised Section 3 accordingly.",
                  ["We have revised the section 3 in consequence.", "We revised in consequence the 3rd section."],
                  "« Accordingly » ; pas d’article devant « Section 3 »."),
                q("rr-2", "Pour contester poliment :",
                  "We respectfully disagree, because…",
                  ["The reviewer is wrong.", "We don't agree at all with this."],
                  "Ton respectueux et argumenté."),
                q("rr-3", "Pour remercier :",
                  "We thank the reviewer for this insightful comment.",
                  ["Thanks for your remark, it is interesting.", "We thank the reviewer of this comment."],
                  "Formule standard : « thank … for ». "),
            ],
            practice=("recherche", "Voici une remarque de relecteur sur mon article : aide-moi à rédiger une réponse polie et précise."),
        ),
        lesson(
            "conference-talk",
            "Presenting at a conference",
            14,
            objectives=[
                "Ouvrir et structurer une communication de 15 minutes",
                "Commenter des résultats à l’oral",
                "Gérer la séance de questions",
            ],
            intro=(
                "Une communication en conférence est plus courte et plus directe qu’un cours : une idée forte, trois "
                "parties, des diapositives sobres. Préparez les transitions et les réponses aux questions probables."
            ),
            vocabulary=[
                ("talk / presentation", "communication", ""),
                ("chair", "président de séance", "« Thank you, Madam Chair. »"),
                ("Q&A session", "séance de questions", ""),
                ("takeaway", "message à retenir", ""),
                ("briefly", "brièvement", "« Let me briefly explain… »"),
            ],
            phrases=[
                ("Thank you for the introduction. My talk is divided into three parts.", "Ouvrir"),
                ("Let me briefly explain the method.", "Méthode"),
                ("This graph shows a clear trend.", "Commenter un résultat"),
                ("The main takeaway is that…", "Conclure"),
                ("Thank you. I’m happy to take any questions.", "Lancer les questions"),
            ],
            example=(
                "Fin de communication",
                "To conclude, the main takeaway is that low-cost sensors can detect early leaks in water networks with "
                "90% accuracy. Future work will test the system in Oran and Constantine. Thank you for your attention. "
                "I’m happy to take any questions.",
            ),
            pitfalls=[
                "« Communication » au sens de conférence se dit « talk » ou « presentation ».",
                "Évitez de lire vos diapositives : commentez-les.",
            ],
            exercises=[
                q("ct-1", "Pour annoncer votre plan :",
                  "My talk is divided into three parts.",
                  ["My communication is cut in three parts.", "My talk makes three parts."],
                  "« Talk » + « divided into »."),
                q("ct-2", "Pour inviter les questions :",
                  "I'm happy to take any questions.",
                  ["Do you have questions? No? OK.", "You can pose your questions to me."],
                  "Formule accueillante et naturelle."),
                q("ct-3", "Pour conclure :",
                  "The main takeaway is that…",
                  ["The thing to take with you is…", "To finish, the most important it is…"],
                  "« Main takeaway » est l’expression attendue."),
            ],
            practice=("recherche", "Simule 3 questions d’un public de conférence internationale sur mon sujet de recherche, une à une."),
        ),
    ],
)

TRANSVERSAL_COURSES = [LECTURING, INTERACTION, RESEARCH]
