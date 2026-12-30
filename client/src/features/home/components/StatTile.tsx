import { Link } from "react-router-dom";
import type { SourceStatus } from "../useHomeData";

export const StatTile = ({
  label,
  value,
  detail,
  href,
  status,
  onRetry,
}: {
  label: string;
  value: number | string;
  detail?: string;
  href: string;
  status?: SourceStatus;
  onRetry: () => void;
}) => (
  <article className="hm-stat-tile" aria-busy={status?.state === "loading"}>
    {status?.state === "loading" ? (
      <div className="hm-skeleton" aria-label={`Loading ${label}`} />
    ) : status?.state === "error" ? (
      <div className="hm-section-error" role="alert">
        <span>{status.message}</span>
        <button type="button" className="hm-text-button" onClick={onRetry}>
          Try again
        </button>
      </div>
    ) : (
      <Link to={href}>
        <span className="hm-stat-value">{value}</span>
        <span className="hm-stat-label">{label}</span>
        {detail ? <span className="hm-stat-detail">{detail}</span> : null}
      </Link>
    )}
  </article>
);
