import { useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "./Icon";
import { SIMULATOR_CRITERIA, themeOf } from "../data/agentThemes";

/**
 * En-tête et outils propres à chaque agent IA (sauf Speaking 3D, qui garde sa scène avec l’avatar).
 * Chaque outil compose une demande précise et l’envoie à l’agent.
 */
export function AgentStudio({
  agentId,
  agentName,
  discipline,
  busy,
  onSend,
}: {
  agentId: string;
  agentName: string;
  discipline: string;
  busy: boolean;
  onSend: (prompt: string) => void;
}) {
  const theme = themeOf(agentId);
  const tools: Record<string, ReactNode> = {
    expliquer: <ExplainTool busy={busy} onSend={onSend} />,
    enseignant: <LessonTool discipline={discipline} busy={busy} onSend={onSend} />,
    simulateur: <SimulatorTool discipline={discipline} busy={busy} onSend={onSend} />,
    recherche: <ResearchTool busy={busy} onSend={onSend} />,
    quiz: <QuizTool discipline={discipline} busy={busy} onSend={onSend} />,
  };

  return (
    <section className="studio" aria-label={agentName}>
      <div className="studio-hero">
        <img src={theme.photo} alt="" decoding="async" />
        <div className="studio-hero-copy">
          <span className="studio-kicker">{theme.kicker}</span>
          <h1>{agentName}</h1>
          <p>{theme.tagline}</p>
          <ol className="studio-steps">
            {theme.steps.map((step, i) => (
              <li key={step}>
                <span>{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
        <span className="photo-credit">Photo : {theme.credit}</span>
      </div>
      <div className="studio-tool">{tools[agentId]}</div>
    </section>
  );
}

type ToolProps = { busy: boolean; onSend: (prompt: string) => void };

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="segmented">
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function SubmitButton({ busy, disabled, children }: { busy: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="btn studio-submit" disabled={busy || disabled}>
      {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="sparkle" className="icon icon-sm" />} {children}
    </button>
  );
}

/* ---------- Expliquer ---------- */

const EXPLAIN_MODES = [
  { id: "terme", label: "Un terme", placeholder: "ex. signposting, peer review", prompt: (v: string) => `Explique le terme « ${v} » : sens, équivalent français, registre, et deux exemples en contexte universitaire.` },
  { id: "difference", label: "Différence", placeholder: "ex. assumption / hypothesis", prompt: (v: string) => `Quelle est la différence entre ${v} ? Donne une règle simple et un exemple pour chacun.` },
  { id: "fauxamis", label: "Faux amis", placeholder: "ex. actually, eventually, sensible", prompt: (v: string) => `Explique les faux amis suivants pour un francophone : ${v}. Pour chacun : le piège, le bon équivalent, un exemple.` },
  { id: "grammaire", label: "Grammaire", placeholder: "ex. present perfect dans un article", prompt: (v: string) => `Explique ce point de grammaire en contexte académique : ${v}. Règle, erreurs fréquentes des francophones, exemples.` },
  { id: "traduire", label: "Traduire", placeholder: "phrase en français à traduire", prompt: (v: string) => `Traduis en anglais académique : « ${v} ». Donne la meilleure traduction, une variante, et explique les choix.` },
  { id: "fiche", label: "Fiche", placeholder: "ex. vocabulaire de la soutenance", prompt: (v: string) => `Prépare une fiche de révision sur : ${v}. Tableau FR / EN, exemples, trois pièges à éviter.` },
] as const;

function ExplainTool({ busy, onSend }: ToolProps) {
  const [mode, setMode] = useState<(typeof EXPLAIN_MODES)[number]["id"]>("terme");
  const [value, setValue] = useState("");
  const current = EXPLAIN_MODES.find((m) => m.id === mode)!;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (value.trim()) onSend(current.prompt(value.trim()));
    setValue("");
  }
  return (
    <form className="studio-form" onSubmit={submit}>
      <Segmented label="Je veux comprendre" options={EXPLAIN_MODES.map(({ id, label }) => ({ id, label }))} value={mode} onChange={setMode} />
      <label className="field">
        Mot, expression ou phrase
        <input className="input" value={value} onChange={(e) => setValue(e.target.value)} placeholder={current.placeholder} maxLength={600} />
      </label>
      <SubmitButton busy={busy} disabled={!value.trim()}>
        Expliquer
      </SubmitButton>
    </form>
  );
}

/* ---------- Séance amphi ---------- */

function LessonTool({ discipline, busy, onSend }: ToolProps & { discipline: string }) {
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState("cours magistral");
  const [minutes, setMinutes] = useState("30");
  const [level, setLevel] = useState("licence");
  function submit(event: FormEvent) {
    event.preventDefault();
    onSend(
      `Prépare une séance de ${format} de ${minutes} minutes en anglais, en ${discipline}, niveau ${level}, sur le thème : « ${topic.trim()} ». ` +
        "Donne : objectifs, plan minuté, phrases d’ouverture et de transition, vocabulaire clé FR / EN, deux questions à poser aux étudiants et une mini-évaluation de fin de séance."
    );
  }
  return (
    <form className="studio-form" onSubmit={submit}>
      <label className="field">
        Thème de la séance
        <input className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="ex. les algorithmes de tri" maxLength={300} />
      </label>
      <div className="studio-row">
        <label className="field">
          Format
          <select className="select" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="cours magistral">Cours magistral</option>
            <option value="travaux dirigés">TD</option>
            <option value="travaux pratiques">TP</option>
            <option value="séminaire">Séminaire</option>
          </select>
        </label>
        <label className="field">
          Durée
          <select className="select" value={minutes} onChange={(e) => setMinutes(e.target.value)}>
            {["15", "30", "45", "90"].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Étudiants
          <select className="select" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="licence">Licence</option>
            <option value="master">Master</option>
            <option value="doctorat">Doctorat</option>
          </select>
        </label>
      </div>
      <SubmitButton busy={busy} disabled={!topic.trim()}>
        Générer le plan de séance
      </SubmitButton>
    </form>
  );
}

/* ---------- Simulateur d’enseignement ---------- */

function SimulatorTool({ discipline, busy, onSend }: ToolProps & { discipline: string }) {
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState<"simple" | "approfondie" | "difficile">("approfondie");
  function submit(event: FormEvent) {
    event.preventDefault();
    onSend(
      `Je fais un cours de ${discipline} sur : « ${topic.trim()} ». Joue un étudiant et pose-moi une question ${difficulty} sur ce sujet.`
    );
  }
  return (
    <form className="studio-form" onSubmit={submit}>
      <label className="field">
        Sujet de votre cours
        <input className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="ex. la photosynthèse, 1re année" maxLength={300} />
      </label>
      <Segmented
        label="Question de l’étudiant"
        options={[
          { id: "simple", label: "Simple" },
          { id: "approfondie", label: "Approfondie" },
          { id: "difficile", label: "Difficile" },
        ]}
        value={difficulty}
        onChange={setDifficulty}
      />
      <div className="studio-criteria" aria-label="Critères d’évaluation">
        <span>Votre réponse sera notée de 1 à 5 sur :</span>
        <ul>
          {SIMULATOR_CRITERIA.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
      <SubmitButton busy={busy} disabled={!topic.trim()}>
        Commencer la simulation
      </SubmitButton>
    </form>
  );
}

/* ---------- Recherche & publication ---------- */

const RESEARCH_DOCS = [
  { id: "abstract", label: "Abstract", icon: "file", prompt: "Rédige un abstract structuré (contexte, objectif, méthode, résultats, conclusion) de 200 mots" },
  { id: "intro", label: "Introduction", icon: "book", prompt: "Rédige l’introduction d’un article (contexte, état de l’art, lacune, contribution)" },
  { id: "reviewers", label: "Réponse aux relecteurs", icon: "mail", prompt: "Rédige une réponse courtoise et précise aux commentaires des relecteurs" },
  { id: "soutenance", label: "Soutenance", icon: "target", prompt: "Prépare l’introduction orale de ma soutenance (2 minutes) et trois questions probables du jury avec des réponses" },
  { id: "conference", label: "Conférence", icon: "mic", prompt: "Prépare une présentation de 10 minutes pour une conférence internationale : plan, phrases clés, et trois questions du public avec réponses" },
  { id: "cover", label: "Lettre à l’éditeur", icon: "pen", prompt: "Rédige une lettre d’accompagnement (cover letter) pour soumettre l’article à une revue" },
] as const;

function ResearchTool({ busy, onSend }: ToolProps) {
  const [doc, setDoc] = useState<(typeof RESEARCH_DOCS)[number]["id"]>("abstract");
  const [subject, setSubject] = useState("");
  const current = RESEARCH_DOCS.find((d) => d.id === doc)!;
  function submit(event: FormEvent) {
    event.preventDefault();
    onSend(`${current.prompt}, en anglais académique, sur ce sujet ou à partir de ce brouillon :\n\n${subject.trim()}\n\nCommente ensuite les choix de rédaction.`);
  }
  return (
    <form className="studio-form" onSubmit={submit}>
      <div className="doc-tiles" role="radiogroup" aria-label="Document">
        {RESEARCH_DOCS.map((d) => (
          <button key={d.id} type="button" role="radio" aria-checked={doc === d.id} className="doc-tile" onClick={() => setDoc(d.id)}>
            <Icon name={d.icon} className="icon icon-sm" />
            {d.label}
          </button>
        ))}
      </div>
      <label className="field">
        Sujet, résumé ou brouillon
        <textarea className="textarea" rows={3} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Collez vos notes, votre brouillon ou décrivez votre recherche…" maxLength={4000} />
      </label>
      <SubmitButton busy={busy} disabled={!subject.trim()}>
        Rédiger
      </SubmitButton>
    </form>
  );
}

/* ---------- Quiz ---------- */

function QuizTool({ discipline, busy, onSend }: ToolProps & { discipline: string }) {
  const [count, setCount] = useState<"5" | "10">("5");
  const [kind, setKind] = useState<"qcm" | "trous" | "traduction" | "vocabulaire">("qcm");
  const [level, setLevel] = useState<"B1" | "B2" | "C1">("B2");
  const kinds = { qcm: "à choix multiples", trous: "de textes à trous", traduction: "de traduction FR → EN", vocabulaire: "de vocabulaire de la discipline" };
  function submit(event: FormEvent) {
    event.preventDefault();
    onSend(
      `Lance un quiz de ${count} questions ${kinds[kind]} en ${discipline}, niveau ${level}. ` +
        "Pose une seule question à la fois, attends ma réponse, corrige-la avec une courte explication, puis passe à la suivante. Donne mon score à la fin."
    );
  }
  return (
    <form className="studio-form" onSubmit={submit}>
      <Segmented
        label="Type d’exercice"
        options={[
          { id: "qcm", label: "QCM" },
          { id: "trous", label: "Texte à trous" },
          { id: "traduction", label: "Traduction" },
          { id: "vocabulaire", label: "Vocabulaire" },
        ]}
        value={kind}
        onChange={setKind}
      />
      <div className="studio-row">
        <Segmented label="Questions" options={[{ id: "5", label: "5" }, { id: "10", label: "10" }]} value={count} onChange={setCount} />
        <Segmented label="Niveau" options={[{ id: "B1", label: "B1" }, { id: "B2", label: "B2" }, { id: "C1", label: "C1" }]} value={level} onChange={setLevel} />
      </div>
      <SubmitButton busy={busy}>Lancer le quiz</SubmitButton>
    </form>
  );
}
