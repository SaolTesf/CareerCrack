import { APPLICATION_STATUSES } from "../../../shared/constants";
import { timeAgo } from "../../../shared/formatters";
import { EmptyState } from "../../../shared/ui/Shared";
import type { StatusChange } from "../api";

const stageName = (status: string) =>
  APPLICATION_STATUSES.find((s) => s.value === status)?.label || status;

export const Timeline = ({ history }: { history: StatusChange[] }) => (
  <section className="ap-timeline">
    {[...history]
      .sort(
        (a, b) =>
          new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime(),
      )
      .map((item) => (
        <article key={item.id}>
          <i />
          <div>
            <strong>
              {item.fromStatus
                ? `${stageName(item.fromStatus)} → ${stageName(item.toStatus)}`
                : `Created as ${stageName(item.toStatus)}`}
            </strong>
            <small>{timeAgo(item.changedAt)}</small>
          </div>
        </article>
      ))}
    {!history.length && <EmptyState title="No status history yet" />}
  </section>
);
