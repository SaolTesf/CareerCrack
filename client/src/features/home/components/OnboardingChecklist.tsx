import { Link } from "react-router-dom";
import type { onboardingSteps } from "../homeUtils";

export const OnboardingChecklist = ({
  progress,
  onDismiss,
}: {
  progress: ReturnType<typeof onboardingSteps>;
  onDismiss: () => void;
}) => (
  <section
    className="hm-card hm-onboarding"
    aria-labelledby="hm-onboarding-title"
  >
    <div className="hm-card-heading">
      <div>
        <h2 id="hm-onboarding-title">Getting started</h2>
        <p>
          {progress.done} of {progress.steps.length} done
        </p>
      </div>
      <button type="button" className="hm-text-button" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
    <progress
      className="hm-onboarding-progress"
      value={progress.done}
      max={progress.steps.length}
      aria-label={`${progress.done} of ${progress.steps.length} getting-started steps complete`}
    />
    <ul className="hm-onboarding-list">
      {progress.steps.map((step) => (
        <li key={step.key} className={step.done ? "is-done" : ""}>
          <span aria-hidden="true">{step.done ? "✓" : "○"}</span>
          {step.done ? (
            <span>{step.label}</span>
          ) : (
            <Link to={step.href}>{step.label}</Link>
          )}
        </li>
      ))}
    </ul>
  </section>
);
