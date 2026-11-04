import { Link } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { Icon } from "../components/Icon";
import { locale } from "../i18n";
import { MODULE_LABEL, SKILLS, SKILL_META, cefrForBand, formatBand, useIeltsLevel } from "../lib/ielts";
import type { IeltsModule } from "../types";

const TARGETS = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];

export function IeltsHubPage() {
  const level = useIeltsLevel();
  const measured = level.overall != null;

  return (
    <AppShell wide>
      <div className="ielts-hub">
        <section className="photo-banner page-hero ielts-hero">
          <img src="/static/img/campus/etudiants-djemila.jpg" alt="Étudiants en sortie pédagogique à Djémila" decoding="async" />
          <div className="photo-banner-copy">
            <span className="badge badge-accent">{MODULE_LABEL[level.module]}</span>
            <h1>Mon espace IELTS</h1>
            <p>
              Un agent mesure votre niveau, puis quatre agents IA vous entraînent en Listening, Reading, Writing et
              Speaking, chacun à votre band.
            </p>
            <div className="hero-buttons">
              <Link to="/ielts/test" className="btn hero-btn">
                <Icon name="target" /> {measured ? "Repasser le test de niveau" : "Passer le test de niveau"}
              </Link>
            </div>
          </div>
          <div className="hero-band" aria-live="polite">
            <span>Overall band</span>
            <strong>{formatBand(level.overall)}</strong>
            <small>{measured ? <>CECRL {cefrForBand(level.overall!)}</> : "pas encore mesuré"}</small>
          </div>
          <span className="photo-credit">Photo : Dan Sloan · CC BY-SA 2.0</span>
        </section>

        <div className="agent-cards">
          {SKILLS.map((skill) => {
            const meta = SKILL_META[skill];
            const band = level.bands?.[skill];
            const gap = band != null && level.target != null ? level.target - band : null;
            return (
              <article key={skill} className={`agent-card skill-${skill}`}>
                <div className="agent-card-photo">
                  <img src={meta.photo} alt="" aria-hidden="true" loading="lazy" />
                  <span className="agent-card-icon">
                    <Icon name={meta.icon} />
                  </span>
                </div>
                <div className="agent-card-body">
                  <div className="agent-card-title">
                    <h2>{meta.agentName}</h2>
                    <span className="band-chip">
                      {formatBand(band)}
                      {level.estimated.includes(skill) && <small>estimé</small>}
                    </span>
                  </div>
                  <p className="muted">{meta.pitch}</p>
                  {gap != null && gap > 0 && (
                    <p className="gap-note">
                      <Icon name="target" className="icon icon-sm" /> +{gap.toFixed(1)} pour atteindre votre objectif
                    </p>
                  )}
                  <Link to={`/ielts/${skill}`} className="btn btn-primary btn-block">
                    S’entraîner <Icon name="arrowRight" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <div className="ielts-side-grid">
          <section className="panel-card">
            <h2>
              <Icon name="settings" /> Mes réglages
            </h2>
            <label className="field">
              <span>Module</span>
              <select
                className="select"
                value={level.module}
                onChange={(e) => level.update({ module: e.target.value as IeltsModule })}
              >
                <option value="academic">IELTS Academic</option>
                <option value="general">IELTS General Training</option>
              </select>
            </label>
            <label className="field">
              <span>Band visé</span>
              <select
                className="select"
                value={level.target ?? ""}
                onChange={(e) => level.update({ target_band: e.target.value ? Number(e.target.value) : null })}
              >
                <option value="">Pas d’objectif</option>
                {TARGETS.map((t) => (
                  <option key={t} value={t}>
                    Band {t.toFixed(1)}
                  </option>
                ))}
              </select>
            </label>
            <p className="muted small">Les agents tiennent compte de votre module et de votre objectif.</p>
          </section>

          <section className="panel-card">
            <h2>
              <Icon name="chart" /> Mes résultats
            </h2>
            {level.history.length ? (
              <ol className="history-list">
                {[...level.history].reverse().map((h) => (
                  <li key={h.id}>
                    <span>{new Date(h.created_at).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" })}</span>
                    <span className="muted">{MODULE_LABEL[h.module]}</span>
                    <strong>{formatBand(h.overall)}</strong>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="empty-note">
                {measured
                  ? "Créez un compte pour conserver l’historique de vos tests."
                  : "Votre premier test de niveau apparaîtra ici."}
              </p>
            )}
          </section>

          <section className="panel-card how-card">
            <h2>
              <Icon name="sparkle" /> Comment ça marche
            </h2>
            <ol className="ielts-steps">
              <li>
                <strong>1.</strong> L’agent de positionnement mesure votre band dans chaque compétence.
              </li>
              <li>
                <strong>2.</strong> Chaque agent travaille juste au-dessus de votre niveau (+0,5 à +1 band).
              </li>
              <li>
                <strong>3.</strong> Repassez le test régulièrement : les agents suivent votre progression.
              </li>
            </ol>
            <p className="muted small">Les band scores sont des estimations, pas des résultats officiels IELTS.</p>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
