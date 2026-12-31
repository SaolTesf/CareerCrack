import type { CSSProperties, ReactNode } from "react";
import { FaRegStar, FaStar } from "react-icons/fa";
import { StatusBadge } from "../../shared/ui/Shared";
import {
  APPLICATION_STATUSES,
  DOCUMENT_TYPES,
  EVENT_TYPES,
  IMPORT_STATUSES,
  type ApplicationStatus,
} from "../../shared/constants";
import { SAMPLE_SOLUTION } from "./landingData";
import "../../shared/ui/tracker.css"; // brings the badges
import "../problems/Problems.css"; // brings the practice colors

// Still pictures of the app's screens, drawn with sample data. Screen readers
// get the one-line description instead of the made-up details.
const Preview = ({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) => (
  <div className={`lp-panel ${className}`} role="img" aria-label={label}>
    {children}
  </div>
);

const colorOf = (
  types: readonly { value: string; color: string }[],
  value: string,
) => types.find((type) => type.value === value)!.color;

export const RecordPreview = () => (
  <Preview
    className="lp-record"
    label="A saved job with its salary range, location, dates, link and full description."
  >
    <div className="lp-record-head">
      <strong>Frontend Engineer</strong>
      <StatusBadge status="BOOKMARKED" items={APPLICATION_STATUSES} />
    </div>
    <dl>
      {[
        ["Company", "Google"],
        ["Salary", "$141,000 to $202,000 / yr"],
        ["Location / mode", "New York · Hybrid"],
        ["Posting date", "February 27"],
        ["Source", "LinkedIn"],
        ["Job link", "careers.google.com"],
      ].map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div className="lp-wide">
        <dt>Job description</dt>
        <dd>
          Build the parts of Google Maps that people use in a browser. You'll
          work in TypeScript with designers and product managers, and keep the
          map fast on slow connections.
        </dd>
      </div>
    </dl>
  </Preview>
);

export const ImportPreview = () => (
  <Preview
    className="lp-import"
    label="A finished import: 45 applications from a spreadsheet, each with its role, company and stage."
  >
    <div className="lp-record-head">
      <strong>jobs.xlsx</strong>
      <StatusBadge status="COMPLETED" items={IMPORT_STATUSES} />
    </div>
    <p>
      <b>45</b> imported
    </p>
    {[
      ["APPLIED", "Software Engineer", "Apple"],
      ["INTERVIEWING", "Software Dev Engineer II", "Amazon"],
      ["BOOKMARKED", "UI Engineer", "Netflix"],
    ].map(([stage, role, company]) => (
      <div className="lp-row" key={company}>
        <span>
          <b>{role}</b>
          <small>{company}</small>
        </span>
        <StatusBadge status={stage} items={APPLICATION_STATUSES} />
      </div>
    ))}
  </Preview>
);

export const DocumentsPreview = () => (
  <Preview
    className="lp-list"
    label="Documents attached to an application: version 4 of a resume and version 1 of a cover letter."
  >
    <strong>Attached documents</strong>
    {[
      ["RESUME", "Frontend resume v4", "Moved the maps project to the top"],
      ["COVER_LETTER", "Google cover letter v1", "google-cover-letter.pdf"],
    ].map(([type, name, detail]) => (
      <div className="lp-row" key={name}>
        <span>
          <b>{name}</b>
          <small>{detail}</small>
        </span>
        <StatusBadge status={type} items={DOCUMENT_TYPES} />
      </div>
    ))}
  </Preview>
);

export const ContactsPreview = () => (
  <Preview
    className="lp-list"
    label="Contacts linked to an application: a recruiter and an engineering manager."
  >
    <strong>Contacts</strong>
    {[
      ["Dana Okafor", "Recruiter"],
      ["Priya Raman", "Engineering manager"],
    ].map(([name, role]) => (
      <div className="lp-row" key={name}>
        <span>
          <b>{name}</b>
          <small>{role}</small>
        </span>
      </div>
    ))}
  </Preview>
);

export const TimelinePreview = () => (
  <Preview
    className="lp-list lp-timeline"
    label="The timeline of an application, with each change of stage and when it happened."
  >
    <strong>Timeline</strong>
    {[
      ["Bookmarked → Applied", "5 days ago"],
      ["Created as Bookmarked", "last week"],
    ].map(([change, when]) => (
      <div className="lp-row" key={change}>
        <span>
          <b>{change}</b>
          <small>{when}</small>
        </span>
      </div>
    ))}
  </Preview>
);

const MONTH_LENGTH = 31; // the sample month starts on a Sunday
const EVENTS = (
  [
    [5, "FOLLOW_UP", "Email Dana", "Google", "9:00 AM"],
    [10, "INTERVIEW", "Phone screen", "Google", "10:30 AM"],
    [13, "ASSESSMENT", "Assessment", "Amazon", "5:00 PM"],
    [19, "INTERVIEW", "On-site", "Google", "1:00 PM"],
    [31, "OFFER_DEADLINE", "Reply to offer", "Google", "5:00 PM"],
  ] as const
).map(([day, type, title, company, time]) => ({
  day,
  title,
  company,
  time,
  color: colorOf(EVENT_TYPES, type),
}));

export const CalendarPreview = () => (
  <Preview
    className="lp-calendar"
    label="A month in the calendar with a follow-up, a phone screen, an assessment, an on-site interview and an offer deadline."
  >
    <strong>March</strong>
    <div className="lp-month">
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) => (
        <span className="lp-weekday" key={name}>
          {name}
        </span>
      ))}
      {Array.from({ length: 35 }, (_, index) => {
        const day = index + 1;
        const event = EVENTS.find((item) => item.day === day);
        return (
          <div className="lp-day" key={day}>
            <span>{day <= MONTH_LENGTH ? day : ""}</span>
            {event && (
              <span
                className="lp-event"
                style={{ "--badge-color": event.color } as CSSProperties}
              >
                {event.title}
                <small>{event.company}</small>
              </span>
            )}
          </div>
        );
      })}
    </div>
    <div className="lp-agenda">
      {EVENTS.map((event) => (
        <div className="lp-row" key={event.day}>
          <span
            className="lp-event"
            style={{ "--badge-color": event.color } as CSSProperties}
          >
            {event.title}
          </span>
          <small>
            {event.company} · March {event.day}, {event.time}
          </small>
        </div>
      ))}
    </div>
  </Preview>
);

export const InterviewLogPreview = () => (
  <Preview
    className="lp-log"
    label="An interview log entry: a phone screen rated 4 out of 5, with the questions asked and notes for the next round."
  >
    <div className="lp-record-head">
      <strong>Phone screen</strong>
      <span className="lp-stars">
        {[1, 2, 3, 4].map((star) => (
          <FaStar key={star} />
        ))}
        <FaRegStar />
      </span>
    </div>
    <dl>
      <div>
        <dt>Questions asked</dt>
        <dd>
          How would you draw 10,000 pins on a map without it slowing down?
        </dd>
        <dd>Tell me about a release that went wrong.</dd>
      </div>
      <div>
        <dt>Notes</dt>
        <dd>
          Priya leads the team. Have a shorter answer ready for the release
          question.
        </dd>
      </div>
    </dl>
  </Preview>
);

// The same colors the app's editor gives to keywords and numbers.
const CodeLine = ({ text }: { text: string }) =>
  text
    .split(/(\b(?:def|for|in|if|else|return)\b|\b\d+\b)/)
    .map((part, index) =>
      index % 2 ? (
        <span
          key={index}
          className={/\d/.test(part) ? "lp-number" : "lp-keyword"}
        >
          {part}
        </span>
      ) : (
        part
      ),
    );

export const PracticePreview = () => (
  <Preview
    className="lp-practice-panel"
    label="A list of practice questions. One is open and shows a Python solution, with a missing colon on line 4 pointed out."
  >
    <div className="lp-question">
      <b>Merge Intervals</b>
      <span>LeetCode</span>
      <span className="pr-badge d-medium">Medium</span>
      <span className="pr-badge s-review">Review</span>
    </div>
    <div className="lp-code">
      <pre>
        {SAMPLE_SOLUTION.code.split("\n").map((line, index) => {
          const wrong = index + 1 === SAMPLE_SOLUTION.errorLine;
          return (
            <code key={index} className={wrong ? "is-wrong" : ""}>
              <CodeLine text={line} />
              {"\n"}
            </code>
          );
        })}
      </pre>
      <p>1 syntax error: line {SAMPLE_SOLUTION.errorLine}</p>
    </div>
    <div className="lp-question">
      <b>Tell me about a time you disagreed with your team</b>
      <span>Behavioral</span>
      <span className="pr-badge d-easy">Easy</span>
      <span className="pr-badge s-solved">Solved</span>
    </div>
    <div className="lp-question">
      <b>Design a URL shortener</b>
      <span>System Design</span>
      <span className="pr-badge d-hard">Hard</span>
      <span className="pr-badge s-attempted">Attempted</span>
    </div>
  </Preview>
);

const BY_STAGE: Record<ApplicationStatus, number> = {
  BOOKMARKED: 8,
  APPLIED: 13,
  INTERVIEWING: 3,
  OFFER_RECEIVED: 1,
  REJECTED: 12,
  WITHDRAWN: 3,
};
// Everything but the bookmarks was sent: 32. The weeks below add up to that.
const REACHED = [
  ["Applied", 32],
  ["Interviewed", 7],
  ["Offers", 1],
] as const;
const PER_WEEK = [2, 4, 3, 5, 2, 0, 3, 4, 2, 3, 1, 3];

const Bar = ({
  name,
  count,
  most,
  color,
}: {
  name: string;
  count: number;
  most: number;
  color?: string;
}) => (
  <div className="lp-bar">
    <span>{name}</span>
    <span className="lp-track">
      <i style={{ width: `${(count / most) * 100}%`, background: color }} />
    </span>
    <b>{count}</b>
  </div>
);

export const DashboardPreview = () => (
  <Preview
    className="lp-dashboard"
    label="The dashboard for 40 sample applications: 32 applied, 7 interviewed and 1 offer, an interview rate of 22% and an offer rate of 3%, with charts by stage and by week."
  >
    <div>
      <strong>Application funnel</strong>
      {REACHED.map(([name, count]) => (
        <Bar key={name} name={name} count={count} most={REACHED[0][1]} />
      ))}
      <p className="lp-counts">
        <span>
          <b>22%</b> interview rate
        </span>
        <span>
          <b>3%</b> offer rate
        </span>
      </p>
    </div>
    <div>
      <strong>By stage</strong>
      {APPLICATION_STATUSES.map(({ value, label, color }) => (
        <Bar
          key={value}
          name={label}
          count={BY_STAGE[value]}
          most={Math.max(...Object.values(BY_STAGE))}
          color={color}
        />
      ))}
    </div>
    <div className="lp-wide">
      <strong>Applications per week</strong>
      <div className="lp-weeks">
        {PER_WEEK.map((count, index) => (
          <i
            key={index}
            style={{ height: `${(count / Math.max(...PER_WEEK)) * 100}%` }}
          >
            {count === Math.max(...PER_WEEK) && <b>{count}</b>}
          </i>
        ))}
      </div>
      <div className="lp-weeks-axis">
        <span>Jan 5</span>
        <span>Mar 23</span>
      </div>
    </div>
  </Preview>
);
