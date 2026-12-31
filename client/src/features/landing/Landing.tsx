import {
  useEffect,
  useLayoutEffect,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import logo from "../../shared/assets/CareerCrack-logo530.png";
import { CODE_LANGUAGES } from "../problems/codeLanguages";
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from "../../shared/constants";
import { FEATURES } from "./landingData";
import { PipelineSteps } from "./PipelineSteps";
import {
  CalendarPreview,
  ContactsPreview,
  DashboardPreview,
  DocumentsPreview,
  ImportPreview,
  InterviewLogPreview,
  PracticePreview,
  RecordPreview,
  TimelinePreview,
} from "./Previews";
import "./Landing.css";

const TITLE = "CareerCrack: track job applications and practice for interviews";

// The section in the address that the app was opened at. The browser looks for it
// before React has drawn it, so the page scrolls there itself. It does so only
// once: coming back later, the visitor belongs where they left off.
let sectionToOpen = window.location.hash.slice(1);

const LANGUAGES = new Intl.ListFormat("en-GB", { type: "disjunction" }).format(
  CODE_LANGUAGES.map((language) => language.label),
);

const PRACTICE_STEPS = (
  [
    ["To do", "s-todo", 14],
    ["Attempted", "s-attempted", 6],
    ["Review", "s-review", 5],
    ["Solved", "s-solved", 18],
    ["Mastered", "s-mastered", 9],
  ] as const
).map(([label, className, count]) => ({ label, className, count }));

// a colored step under the screens, with its name on it
interface Step {
  label: string;
  color?: string;
  className?: string;
  count?: number;
}

const stageSteps = (...values: ApplicationStatus[]): Step[] =>
  APPLICATION_STATUSES.filter((stage) => values.includes(stage.value));

const SignUpLink = () => (
  <Link className="lp-button" to="/login">
    Sign up
  </Link>
);
const LogInLink = () => <Link to="/login?mode=login">Log in</Link>;

const Section = ({
  id,
  className = "",
  title,
  children,
}: {
  id: string;
  className?: string;
  title: string;
  children: ReactNode;
}) => (
  <section
    id={id}
    className={`lp-section ${className}`}
    aria-labelledby={`${id}-title`}
  >
    <h2 id={`${id}-title`}>{title}</h2>
    {children}
  </section>
);

// App screens standing on colored steps. Each step has its name on it, because
// some of the colors look the same to people who are color-blind.
const Scene = ({ steps, children }: { steps: Step[]; children: ReactNode }) => (
  <div className="lp-scene">
    <div className="lp-scene-panels">{children}</div>
    <div className="lp-ledge">
      {steps.map(({ label, color, className, count }) => (
        <p
          key={label}
          className={className}
          style={{ "--step": color } as CSSProperties}
        >
          {label} {count && <b>{count}</b>}
        </p>
      ))}
    </div>
  </div>
);

export const Landing = () => {
  useEffect(() => {
    const previous = document.title;
    document.title = TITLE;
    return () => {
      document.title = previous;
    };
  }, []);

  useLayoutEffect(() => {
    if (!sectionToOpen) return;
    document
      .getElementById(sectionToOpen)
      ?.scrollIntoView({ behavior: "instant" });
    sectionToOpen = "";
  }, []);

  return (
    <div className="lp-page">
      <a className="lp-skip" href="#content">
        Skip to content
      </a>
      <header className="lp-header">
        <a className="lp-brand" href="#content">
          <img src={logo} alt="" width="38" height="38" />
          CareerCrack
        </a>
        <nav aria-label="Sections">
          <a href="#track">Track</a>
          <a href="#practice">Practice</a>
          <a href="#results">Results</a>
          <a href="#features">All features</a>
        </nav>
        <div className="lp-account">
          <LogInLink />
          <SignUpLink />
        </div>
      </header>

      <main id="content">
        <section className="lp-hero">
          <div className="lp-hero-text">
            <h1>Know where every application stands.</h1>
            <div>
              <p>
                Track every job you apply to, from the first bookmark to the
                offer, and practice for the interviews in between.
              </p>
              <div className="lp-actions">
                <SignUpLink />
                <a href="#features">See everything it does</a>
              </div>
            </div>
          </div>
          <PipelineSteps />
        </section>

        <Section
          id="track"
          className="lp-beside"
          title="Save the job before the posting comes down."
        >
          <div className="lp-text">
            <p>
              Start with a company and a role. Add the salary range, the link
              and the full description when you have them, and they'll still be
              there on the day someone calls.
            </p>
            <p>
              Already keeping a spreadsheet? Copy it into our template and bring
              every job over at once. If something looks wrong, undo the import.
            </p>
          </div>
          <Scene steps={stageSteps("BOOKMARKED")}>
            <RecordPreview />
            <ImportPreview />
          </Scene>
        </Section>

        <Section
          id="applied"
          className="lp-beside lp-flipped"
          title="Remember what you sent, and who you sent it to."
        >
          <div className="lp-text">
            <p>
              Attach the exact version of the resume and cover letter that went
              out, and link the people you've talked to.
            </p>
            <p>
              Each change of stage is dated for you, so you never have to work
              out how long you've been waiting.
            </p>
          </div>
          <Scene steps={stageSteps("APPLIED")}>
            <DocumentsPreview />
            <div className="lp-pile">
              <TimelinePreview />
              <ContactsPreview />
            </div>
          </Scene>
        </Section>

        <Section
          id="interviewing"
          className="lp-above"
          title="See what's next, and what they asked last time."
        >
          <div className="lp-text">
            <p>
              Interviews, assessments, follow-ups and offer deadlines share one
              calendar, and anything overdue is marked in red.
            </p>
            <p>
              After each round, write down the questions and rate how it went.
              You'll walk into the next one knowing more.
            </p>
          </div>
          <Scene steps={stageSteps("INTERVIEWING")}>
            <CalendarPreview />
            <InterviewLogPreview />
          </Scene>
        </Section>

        <Section
          id="practice"
          className="lp-beside lp-full lp-dark"
          title="Practice before they ask."
        >
          <div className="lp-text">
            <p>
              Keep coding, behavioral and system design questions in one list,
              and move each one from To do to Mastered.
            </p>
            <p>
              Write your solutions in {LANGUAGES}. The editor points out syntax
              mistakes while you type.
            </p>
          </div>
          <Scene steps={PRACTICE_STEPS}>
            <PracticePreview />
          </Scene>
        </Section>

        <Section
          id="results"
          className="lp-beside lp-full lp-flipped"
          title="Find out what's working."
        >
          <div className="lp-text">
            <p>
              The dashboard counts how many applications led to an interview,
              and how many led to an offer.
            </p>
            <p>
              Few interviews? Look at the resume you're sending. Interviews but
              no offers? Spend the week practicing.
            </p>
          </div>
          <Scene steps={stageSteps("OFFER_RECEIVED", "REJECTED", "WITHDRAWN")}>
            <DashboardPreview />
          </Scene>
        </Section>

        <Section
          id="features"
          className="lp-features"
          title="Everything in CareerCrack"
        >
          <dl>
            {FEATURES.map(({ name, description }) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{description}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <section className="lp-close">
          <div className="lp-close-text">
            <h2>Start with the job you're looking at now.</h2>
            <div className="lp-actions">
              <SignUpLink />
              <span>
                Already have an account? <LogInLink />
              </span>
            </div>
          </div>
          <ol className="lp-steps" aria-hidden="true">
            {APPLICATION_STATUSES.map(({ value, label, color }) => (
              <li
                key={value}
                className="lp-step"
                data-stage={value}
                style={{ "--step": color } as CSSProperties}
              >
                <p className="lp-step-face">{label}</p>
                {value === "OFFER_RECEIVED" && (
                  <div className="lp-stack">
                    <div className="lp-card">
                      <strong>Frontend Engineer</strong>
                      <span>Google</span>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="lp-footer">
        <span className="lp-brand">CareerCrack</span>
        <span>
          The applications, people and numbers on this page are sample data.
          CareerCrack is not affiliated with the companies named.
        </span>
      </footer>
    </div>
  );
};
