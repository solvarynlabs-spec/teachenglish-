import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Icon, type IconName } from "../Icon";
import { CountUp, StaggerItem } from "./motion";

type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "gold" | "ai";

/** Tuile de la grille bento. `span` = colonnes sur 12, `to` rend toute la tuile cliquable. */
export function Tile({
  children,
  span = 4,
  rows,
  to,
  tone = "default",
  className = "",
  label,
}: {
  children: ReactNode;
  span?: 3 | 4 | 5 | 6 | 7 | 8 | 12;
  rows?: 2;
  to?: string;
  tone?: "default" | "ink" | "ai" | "gold";
  className?: string;
  label?: string;
}) {
  const classes =
    `tile tile-${tone} span-${span}${rows ? ` rows-${rows}` : ""}${to ? " is-link" : ""} ${className}`.trim();
  return (
    <StaggerItem className={classes} as="section">
      {to ? (
        <Link to={to} className="tile-link" aria-label={label}>
          {children}
        </Link>
      ) : (
        children
      )}
    </StaggerItem>
  );
}

/** En-tête de tuile : surtitre, titre et action secondaire. */
export function TileHeader({
  title,
  overline,
  icon,
  action,
}: {
  title: ReactNode;
  overline?: ReactNode;
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    <header className="tile-header">
      <div className="tile-heading">
        {icon && (
          <span className="tile-icon" aria-hidden="true">
            <Icon name={icon} />
          </span>
        )}
        <div>
          {overline && <p className="overline">{overline}</p>}
          <h2 className="tile-title">{title}</h2>
        </div>
      </div>
      {action && <div className="tile-action">{action}</div>}
    </header>
  );
}

/** Indicateur chiffré : libellé, valeur (comptée), variation en texte. */
export function StatTile({
  label,
  value,
  suffix,
  hint,
  delta,
  icon,
  format,
  span = 3,
  to,
}: {
  label: string;
  value: number | null;
  suffix?: string;
  hint?: ReactNode;
  delta?: { value: string; direction: "up" | "down" | "flat" };
  icon?: IconName;
  format?: (n: number) => string;
  span?: 3 | 4 | 6;
  to?: string;
}) {
  return (
    <Tile span={span} to={to} className="stat-tile" label={to ? label : undefined}>
      <div className="stat-tile-head">
        <span className="stat-tile-label">{label}</span>
        {icon && <Icon name={icon} className="icon icon-sm" />}
      </div>
      <p className="kpi">
        {value === null ? <span className="kpi-empty">—</span> : <CountUp value={value} format={format} />}
        {suffix && value !== null && <span className="kpi-suffix">{suffix}</span>}
      </p>
      {delta && (
        <p className={`delta delta-${delta.direction}`}>
          <Icon name={delta.direction === "down" ? "arrowRight" : "trendingUp"} className="icon icon-sm" />
          {delta.value}
        </p>
      )}
      {hint && <p className="stat-tile-hint">{hint}</p>}
    </Tile>
  );
}

/** Pastille de statut : toujours un mot (et éventuellement une icône), jamais la couleur seule. */
export function Badge({ children, tone = "neutral", icon }: { children: ReactNode; tone?: Tone; icon?: IconName }) {
  return (
    <span className={`pill pill-${tone}`}>
      {icon && <Icon name={icon} className="icon icon-xs" />}
      {children}
    </span>
  );
}

/** Mention obligatoire sur tout contenu produit par un agent IA. */
export function AIBadge({ children = "Généré par l’IA" }: { children?: ReactNode }) {
  return (
    <Badge tone="ai" icon="sparkle">
      {children}
    </Badge>
  );
}

/** Pastille de niveau CECRL (le code reste lisible : la couleur n'est qu'un renfort). */
export function CefrBadge({ level, size = "md" }: { level: string; size?: "md" | "lg" }) {
  return (
    <span className={`cefr cefr-${level.toLowerCase()} cefr-${size}`} aria-label={`Niveau ${level}`}>
      {level}
    </span>
  );
}

/** Bloc de chargement à la taille du contenu attendu (évite les sauts de mise en page). */
export function Skeleton({
  width = "100%",
  height = 16,
  radius,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number;
}) {
  return <span className="skeleton" style={{ width, height, borderRadius: radius }} aria-hidden="true" />;
}

/** État vide : explication + action utile. */
export function EmptyState({
  icon = "info",
  title,
  children,
  action,
}: {
  icon?: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon" aria-hidden="true">
        <Icon name={icon} />
      </span>
      <p className="empty-state-title">{title}</p>
      {children && <p className="empty-state-text">{children}</p>}
      {action}
    </div>
  );
}

/** Cadre de graphique : titre, résumé lisible par lecteur d'écran, bascule « Voir en tableau ». */
export function ChartCard({
  title,
  caption,
  summary,
  table,
  children,
  action,
}: {
  title: string;
  caption?: ReactNode;
  summary: string;
  table?: { columns: string[]; rows: (string | number)[][] };
  children: ReactNode;
  action?: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <figure className="chart-card" aria-labelledby={`${id}-title`}>
      <header className="chart-card-head">
        <div>
          <h3 id={`${id}-title`} className="chart-card-title">
            {title}
          </h3>
          {caption && <p className="chart-card-caption">{caption}</p>}
        </div>
        <div className="chart-card-actions">
          {action}
          {table && (
            <button type="button" className="link-btn" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
              {asTable ? "Voir le graphique" : "Voir en tableau"}
            </button>
          )}
        </div>
      </header>
      <p className="sr-only">{summary}</p>
      {asTable && table ? (
        <div className="chart-table-wrap">
          <table className="chart-table">
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="chart-card-body" aria-hidden="true">
          {children}
        </div>
      )}
    </figure>
  );
}
