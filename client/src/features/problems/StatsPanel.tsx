import { useMemo } from "react";
import { PROBLEM_STATUSES } from "../../shared/constants";
import type { Problem } from "./api";
import { CATEGORIES } from "./categories";
import { computeProblemStats } from "./problemStats";

const DIFFICULTIES = ["easy", "medium", "hard", "hardcore"];
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const Bar = ({
  label,
  done,
  total,
}: {
  label: string;
  done: number;
  total: number;
}) => (
  <div className="pr-bar">
    <div className="pr-bar-label">
      <span>{label}</span>
      <span>
        {done} of {total} done
      </span>
    </div>
    <div className="pr-bar-track">
      <div className="pr-bar-fill" style={{ width: `${pct(done, total)}%` }} />
    </div>
  </div>
);

export const StatsPanel = ({ problems }: { problems: Problem[] }) => {
  const s = useMemo(() => computeProblemStats(problems), [problems]);

  const noData = <p className="pr-muted">Add a problem to see this fill in.</p>;

  return (
    <section className="pr-overview" aria-label="Progress overview">
      <div className="pr-col">
        <div className="pr-headline">
          <strong>{pct(s.done, s.total)}%</strong>
          <span>
            {s.done} of {s.total} problems solved or mastered
          </span>
        </div>
        <div className="pr-segments" role="img" aria-label="Problems by status">
          {PROBLEM_STATUSES.map(
            ({ value: k, label }) =>
              s.byStatus[k] && (
                <span
                  key={k}
                  className={`seg s-${k.toLowerCase()}`}
                  style={{ flexGrow: s.byStatus[k] }}
                  title={`${label}: ${s.byStatus[k]}`}
                />
              ),
          )}
        </div>
        <ul className="pr-legend">
          {PROBLEM_STATUSES.map(({ value: k, label }) => (
            <li key={k}>
              <i className={`dot s-${k.toLowerCase()}`} />
              {label} <b>{s.byStatus[k] ?? 0}</b>
            </li>
          ))}
        </ul>
        <p className="pr-muted">{s.thisWeek} updated in the last 7 days</p>
      </div>

      <div className="pr-col">
        <h3>By difficulty</h3>
        {s.total === 0
          ? noData
          : DIFFICULTIES.filter((d) => s.byDifficulty[d]).map((d) => (
              <Bar key={d} label={cap(d)} {...s.byDifficulty[d]} />
            ))}
      </div>

      <div className="pr-col">
        <h3>By category</h3>
        {s.total === 0
          ? noData
          : CATEGORIES.filter((c) => s.byCategory[c.name]).map((c) => (
              <Bar key={c.name} label={c.label} {...s.byCategory[c.name]} />
            ))}
      </div>

      <div className="pr-col">
        <h3>Most used tags</h3>
        {s.topTags.length === 0 ? (
          <p className="pr-muted">Tag a problem to see your top topics.</p>
        ) : (
          <div className="pr-tag-list">
            {s.topTags.map(([t, n]) => (
              <span key={t} className="pr-tag">
                {t}
                <b>{n}</b>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
