"""Placement bank for the IELTS level check.

Listening and Reading are adaptive multiple-choice items at 4 band levels (3 items per level and
skill). Listening items carry a `script` that the browser reads aloud (speech synthesis); the page plays
it without displaying it, and shows it in the review once the test is finished. The first choice of each item is the correct one: the order is shuffled for
display and grading happens on the server. Writing and Speaking are single production tasks graded
by the placement agent (LLM).
"""

from __future__ import annotations

# Band value targeted by each difficulty level.
LEVEL_BANDS = [4.5, 5.5, 6.5, 7.5]

MODULES = {"academic": "IELTS Academic", "general": "IELTS General Training"}

SKILLS = {
    "listening": "Listening",
    "reading": "Reading",
    "writing": "Writing",
    "speaking": "Speaking",
}
RECEPTIVE = ["listening", "reading"]


def _q(qid, skill, level, prompt, correct, wrong, explanation, passage=None, script=None):
    return {
        "id": qid,
        "skill": skill,
        "level": level,
        "passage": passage,
        "script": script,
        "prompt": prompt,
        "choices": [{"id": "a", "text": correct}]
        + [{"id": chr(ord("b") + i), "text": text} for i, text in enumerate(wrong)],
        "answer": "a",
        "explanation": explanation,
    }


QUESTIONS = [
    # ---------------------------------------------------------------- Listening
    _q("l0a", "listening", 0, "What time does the bus leave?", "At 8:15", ["At 8:50", "At 7:15", "At 9:15"],
       "The speaker says 'quarter past eight', which is 8:15.",
       script="Hello, this is a message for the students on the city tour. The bus will leave from the main gate at quarter past eight tomorrow morning, so please be there ten minutes early."),
    _q("l0b", "listening", 0, "Where is the library now?", "Next to the sports hall", ["Opposite the canteen", "Behind the main building", "Above the bookshop"],
       "The old building is closed; the new library is 'right next to the sports hall'.",
       script="Just a quick reminder: the old library building is closed for repairs. Until June, the library is in the temporary building right next to the sports hall."),
    _q("l0c", "listening", 0, "How much does the student ticket cost?", "Six pounds", ["Sixteen pounds", "Nine pounds", "Sixty pounds"],
       "Adults pay nine pounds; students pay six.",
       script="Tickets for the museum are nine pounds for adults. If you show a student card, the price is only six pounds, and children under twelve go in free."),
    _q("l1a", "listening", 1, "Why was the meeting moved?", "The manager is travelling on Monday", ["The room is too small", "Several staff are ill", "The report is not ready"],
       "The meeting moved because the manager 'will be away at a conference on Monday'.",
       script="Hi everyone. Our weekly meeting won't be on Monday this time, because Sarah will be away at a conference in Leeds. We'll meet on Wednesday at two instead, in the same room."),
    _q("l1b", "listening", 1, "What does the speaker recommend for new members?", "Booking an induction session first", ["Using the pool in the evening", "Buying a yearly membership", "Bringing a friend"],
       "New members should 'book a free induction before using the machines'.",
       script="Welcome to the fitness centre. Before you use any of the machines, we strongly recommend that you book a free induction with one of our trainers. It only takes thirty minutes and it helps you avoid injuries."),
    _q("l1c", "listening", 1, "What is the main problem with the flat?", "It is noisy at night", ["The rent is too high", "It is far from the station", "The kitchen is very small"],
       "The rent and location are fine; the problem is the noise from the bar downstairs.",
       script="The flat is in a great location, only five minutes from the station, and the rent is quite reasonable. The only real drawback is that there's a bar downstairs, so it can get pretty noisy late at night."),
    _q("l2a", "listening", 2, "According to the lecturer, why did early cities develop near rivers?", "Rivers supported both farming and trade", ["Rivers protected them from invaders", "River water was safer to drink", "Kings preferred river views"],
       "The lecturer links rivers to irrigation for crops and transport for trade.",
       script="Most of the earliest cities grew up along major rivers. This wasn't a coincidence. Rivers provided water to irrigate crops, which produced food surpluses, and they also served as natural highways for trade between settlements."),
    _q("l2b", "listening", 2, "What does the student decide to do about the essay?", "Narrow the topic to one country", ["Change to a different module", "Ask for more time", "Work with a partner"],
       "The tutor says the topic is too broad, and the student agrees to focus on Brazil only.",
       script="Tutor: Your topic, renewable energy in South America, is rather broad for two thousand words. Student: I see. Maybe I could focus only on Brazil, then? Tutor: That would work much better."),
    _q("l2c", "listening", 2, "What surprised the researchers?", "Older participants learned the task faster", ["The task was too easy for everyone", "Many participants left the study", "Results differed between men and women"],
       "Contrary to expectations, the older group learned faster.",
       script="We expected younger participants to pick up the memory task more quickly. Surprisingly, it was the over-sixties who learned it faster, possibly because they used more deliberate strategies."),
    _q("l3a", "listening", 3, "What is the speaker's attitude towards the new policy?", "Cautiously supportive", ["Strongly opposed", "Completely indifferent", "Openly enthusiastic"],
       "'In principle I welcome it, but…' signals cautious support with reservations.",
       script="In principle, I welcome the new policy on remote work. That said, I'd want to see how it's applied in practice before I fully endorse it; the details of implementation will matter a great deal."),
    _q("l3b", "listening", 3, "Why does the speaker mention the 1950s study?", "To show how a flawed method led to a false conclusion", ["To prove that the theory is correct", "To praise the researchers involved", "To introduce a new experiment"],
       "The study is used as a cautionary example of a small, biased sample.",
       script="The often-quoted 1950s study is a useful cautionary tale. Its sample was tiny and drawn entirely from one hospital, so its striking conclusion, repeated for decades, simply doesn't hold up."),
    _q("l3c", "listening", 3, "What does 'it's a moot point' suggest in this context?", "The question no longer matters in practice", ["The point is very important", "Everyone agrees with the point", "The point was made too quickly"],
       "Since the funding was withdrawn, whether to expand is no longer a practical question.",
       script="We spent weeks debating whether to expand the programme to other campuses. Now that the funding has been withdrawn, it's a moot point, really."),
    # ---------------------------------------------------------------- Reading
    _q("r0a", "reading", 0, "What should visitors do before entering the laboratory?", "Sign the visitor book", ["Turn off their phones", "Wear a white coat", "Call the technician"],
       "The notice says all visitors 'must sign the visitor book at reception'.",
       passage="Laboratory notice: All visitors must sign the visitor book at reception before entering. Safety glasses are provided inside. Food and drink are not allowed."),
    _q("r0b", "reading", 0, "When is the swimming pool open to the public?", "At weekends only", ["Every weekday morning", "Every evening", "During school holidays"],
       "On weekdays it is reserved for schools; the public can swim on Saturday and Sunday.",
       passage="The Riverside pool is used by local schools from Monday to Friday. Members of the public are welcome on Saturdays and Sundays from 9 am to 6 pm."),
    _q("r0c", "reading", 0, "Why did Maria move to the city?", "To start a new job", ["To study at university", "To live with her family", "To find a cheaper flat"],
       "'She moved there last year when she was offered a job at a bank.'",
       passage="Maria grew up in a small village in the mountains. She moved to the city last year when she was offered a job at a bank, and she now shares a flat with two colleagues."),
    _q("r1a", "reading", 1, "According to the text, why do some people prefer e-books?", "They are easier to carry while travelling", ["They are always cheaper", "They are better for the eyes", "They never need electricity"],
       "The passage gives portability as the main reason; price and eye strain are not claimed.",
       passage="Although many readers still love the feel of paper, e-books have become popular, particularly among people who travel often. A single device can hold hundreds of titles and weighs less than one paperback."),
    _q("r1b", "reading", 1, "Is this statement TRUE, FALSE or NOT GIVEN? 'The festival is older than the town hall.'", "Not given", ["True", "False"],
       "The text dates the festival but says nothing about when the town hall was built.",
       passage="The town's music festival was first held in 1972. It now takes place every July in the square in front of the town hall and attracts around twenty thousand visitors."),
    _q("r1c", "reading", 1, "What is the main purpose of the paragraph?", "To explain why the company changed its delivery system", ["To advertise a new product", "To complain about customers", "To describe the history of the company"],
       "The paragraph states a problem (late deliveries) and the solution adopted.",
       passage="Last year, customer complaints about late deliveries rose sharply. In response, the company replaced its single central warehouse with four regional centres, cutting average delivery times by half."),
    _q("r2a", "reading", 2, "What does the writer imply about the bees' decline?", "It has more than one cause", ["It is caused only by pesticides", "It has now stopped", "It affects only wild bees"],
       "The writer lists pesticides, habitat loss and disease, so the decline is multi-causal.",
       passage="It is tempting to blame pesticides alone for the decline in bee populations. However, researchers increasingly point to a combination of factors, including the loss of wildflower habitats and the spread of parasitic mites."),
    _q("r2b", "reading", 2, "Is this statement TRUE, FALSE or NOT GIVEN? 'The scheme reduced traffic in the city centre.'", "True", ["False", "Not given"],
       "'Car journeys into the centre fell by a quarter' supports the statement.",
       passage="Two years after the congestion charge was introduced, car journeys into the city centre had fallen by a quarter, while bus use rose by twelve percent. Critics, however, argue that local shops lost customers."),
    _q("r2c", "reading", 2, "The word 'mitigate' in the passage is closest in meaning to:", "Reduce", ["Measure", "Ignore", "Predict"],
       "To mitigate an effect is to make it less severe.",
       passage="Planting trees along streets can help mitigate the effects of extreme heat in cities, as shade and evaporation lower surface temperatures by several degrees."),
    _q("r3a", "reading", 3, "What is the author's main criticism of the study?", "Its conclusions go beyond what the data show", ["It used too many participants", "It was published too late", "Its authors lacked funding"],
       "The author accepts the data but rejects the causal leap from correlation.",
       passage="The study's data are not in dispute: cities with more parks report lower stress levels. What is questionable is the authors' leap from this correlation to the claim that parks cause lower stress, given that wealthier areas tend to have both."),
    _q("r3b", "reading", 3, "Which statement best reflects the writer's view?", "Technological change has both costs and benefits for workers", ["Automation will eventually eliminate all jobs", "Workers always resist new technology", "Governments should ban automation"],
       "The writer balances lost routine jobs against new roles created.",
       passage="Automation has undeniably displaced many routine jobs. Yet history suggests a more nuanced picture: each wave of technology has also generated roles that were previously unimaginable, even if the transition has been painful for those affected."),
    _q("r3c", "reading", 3, "Is this statement YES, NO or NOT GIVEN? 'The writer believes the original theory should be abandoned.'", "No", ["Yes", "Not given"],
       "The writer argues for refining the theory, not discarding it.",
       passage="Recent findings have exposed weaknesses in the original theory. Rather than discarding it altogether, however, the more productive course is to refine it so that it accounts for the new evidence."),
]

QUESTIONS_BY_ID = {q["id"]: q for q in QUESTIONS}

# One production task per skill and module, graded by the placement agent.
WRITING_TASKS = {
    "academic": (
        "Some people think universities should focus on preparing students for jobs, while others believe "
        "their main role is to develop knowledge for its own sake. Discuss both views and give your own opinion. "
        "Write at least 120 words."
    ),
    "general": (
        "You recently stayed in a hotel and left a personal item in your room. Write a letter to the hotel manager. "
        "Say when you stayed, describe the item, and explain how you would like it returned. Write at least 120 words."
    ),
}

SPEAKING_TASKS = {
    "academic": (
        "Describe a skill you would like to learn in the future. Say what the skill is, why you want to learn it, "
        "and how you would learn it. Speak for about one minute."
    ),
    "general": (
        "Describe a place in your town that you enjoy visiting. Say where it is, what you do there, "
        "and why you like it. Speak for about one minute."
    ),
}
