/**
 * Graphiques de progression (Recharts). Module chargé à la demande : n'importer que via React.lazy.
 * Les données restent lisibles sans couleur (libellés, valeurs directes) et une vue tableau
 * est fournie par ChartCard.
 */
import { useReducedMotion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from "recharts";

export type ScorePoint = { label: string; date: string; score: number; cefr: string };
export type SkillPoint = { id: string; label: string; score: number; color: string };

const AXIS = { fontSize: 12, fill: "var(--text-muted)" };

function ScoreTooltip({ active, payload }: TooltipContentProps<TooltipValueType, string | number>) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as ScorePoint;
  return (
    <div className="chart-tooltip">
      <strong className="tabular">{point.score} / 100</strong>
      <span>
        Niveau {point.cefr}
        {point.date && ` · ${point.date}`}
      </span>
    </div>
  );
}

/** Évolution du score aux tests de positionnement (aire, une série). */
export function ScoreTrendChart({ data }: { data: ScorePoint[] }) {
  const reduce = useReducedMotion();
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <defs>
          <linearGradient id="score-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--line)" strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--line)" }} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip content={ScoreTooltip} cursor={{ stroke: "var(--line-strong)" }} />
        <Area
          type="monotone"
          dataKey="score"
          stroke="var(--primary)"
          strokeWidth={2.5}
          fill="url(#score-fill)"
          dot={{ r: 4, fill: "var(--surface)", stroke: "var(--primary)", strokeWidth: 2 }}
          activeDot={{ r: 6 }}
          isAnimationActive={!reduce}
          animationDuration={600}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Scores par compétence (barres horizontales, valeur écrite au bout de chaque barre). */
export function SkillBarsChart({ data }: { data: SkillPoint[] }) {
  const reduce = useReducedMotion();
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 52)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 0 }} barCategoryGap={14}>
        <XAxis type="number" domain={[0, 100]} hide />
        <YAxis type="category" dataKey="label" width={150} tick={AXIS} tickLine={false} axisLine={false} />
        <Bar
          dataKey="score"
          radius={[0, 6, 6, 0]}
          background={{ fill: "var(--surface-sunken)", radius: 6 }}
          isAnimationActive={!reduce}
          animationDuration={600}
        >
          {data.map((d) => (
            <Cell key={d.id} fill={d.color} />
          ))}
          <LabelList dataKey="score" position="right" className="chart-value" formatter={(v) => `${v}`} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
