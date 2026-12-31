import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from "../../shared/constants";
import { cardMoves, prefersLessMotion, type MoveKind } from "./cardMotion";
import { FOLLOWED_CARD, SAMPLE_CARDS, type SampleCard } from "./landingData";

const INTRO_DELAY = 1400;

const stageOf = (card: SampleCard) => card.stages.at(-1);
const labelOf = (stage: ApplicationStatus) =>
  APPLICATION_STATUSES.find((status) => status.value === stage)!.label;
const nameOf = (card: SampleCard) => `${card.role} at ${card.company}`;

// The dashboard's rule: a stage counts once a card has reached it, even if the
// card has moved on since.
const ratesOf = (cards: SampleCard[]) => {
  const reached = (...stages: ApplicationStatus[]) =>
    cards.filter((card) => card.stages.some((stage) => stages.includes(stage)))
      .length;
  const applied = reached("APPLIED", "INTERVIEWING", "OFFER_RECEIVED");
  const rate = (count: number) => `${Math.round((count / applied) * 100)}%`;
  return {
    interview: rate(reached("INTERVIEWING", "OFFER_RECEIVED")),
    offer: rate(reached("OFFER_RECEIVED")),
  };
};

const moveCard = (
  cards: SampleCard[],
  id: string,
  stage: ApplicationStatus,
) => {
  const card = cards.find((item) => item.id === id);
  if (!card || stageOf(card) === stage) return cards;
  return [
    ...cards.filter((item) => item !== card),
    { ...card, stages: [...card.stages, stage] },
  ];
};

// A small working copy of the applications board, with sample cards.
export const PipelineSteps = () => {
  const [cards, setCards] = useState(SAMPLE_CARDS);
  const [lastMoved, setLastMoved] = useState<SampleCard | null>(null); // by the visitor
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [target, setTarget] = useState<ApplicationStatus | null>(null);

  const elements = useRef(new Map<string, HTMLLIElement>()); // card id -> its element
  // the move that is about to be drawn
  const pending = useRef<{
    id: string;
    by: MoveKind;
    animate: ReturnType<typeof cardMoves>;
  } | null>(null);
  const started = useRef(false); // whether the visitor has used the board
  const scroller = useRef<HTMLDivElement>(null);

  // a move by the visitor
  const move = (id: string, stage: ApplicationStatus, by: "drag" | "menu") => {
    const next = moveCard(cards, id, stage);
    if (next === cards) return;
    pending.current = { id, by, animate: cardMoves(elements.current) };
    setCards(next);
    setLastMoved(next.at(-1)!);
  };

  // On small screens the steps scroll sideways, so start at the card that is
  // about to move.
  useLayoutEffect(() => {
    const step = elements.current
      .get(FOLLOWED_CARD)!
      .closest<HTMLElement>(".lp-step")!;
    scroller.current!.scrollLeft = step.offsetLeft;
  }, []);

  useLayoutEffect(() => {
    if (!pending.current) return;
    const { id, by, animate } = pending.current;
    pending.current = null;
    const element = elements.current.get(id)!;
    animate(id, by);
    if (by === "menu") {
      element.querySelector("select")!.focus({ preventScroll: true });
    }
    // Follow the card where the steps scroll sideways.
    const view = scroller.current!;
    if (by !== "intro" && view.scrollWidth > view.clientWidth) {
      view.scrollTo({
        left: element.offsetLeft - (view.clientWidth - element.offsetWidth) / 2,
        behavior: prefersLessMotion() ? "auto" : "smooth",
      });
    }
  }, [cards]);

  // Shows once how a card moves, unless the visitor gets there first.
  useEffect(() => {
    if (prefersLessMotion()) return undefined;
    const timer = setTimeout(() => {
      if (started.current) return;
      pending.current = {
        id: FOLLOWED_CARD,
        by: "intro",
        animate: cardMoves(elements.current),
      };
      setCards((current) => moveCard(current, FOLLOWED_CARD, "INTERVIEWING"));
    }, INTRO_DELAY);
    return () => clearTimeout(timer);
  }, []);

  const start = () => {
    started.current = true;
  };

  const rates = ratesOf(cards);
  const [from, to] = lastMoved?.stages.slice(-2).map(labelOf) ?? [];

  return (
    <div className="lp-board" onPointerDown={start} onFocus={start}>
      <div className="lp-board-view" ref={scroller}>
        <ol className="lp-steps">
          {APPLICATION_STATUSES.map(({ value: stage, label, color }) => {
            const here = cards.filter((card) => stageOf(card) === stage);
            const nameId = `lp-step-${stage}`;
            return (
              <li
                key={stage}
                className={`lp-step ${target === stage ? "is-target" : ""}`}
                data-stage={stage}
                style={{ "--step": color } as CSSProperties}
                onDragOver={(event) => {
                  if (!draggedId) return;
                  event.preventDefault();
                  setTarget(stage);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setTarget(null);
                  setDraggedId(null); // a card that moved gets no dragend
                  move(event.dataTransfer.getData("text/plain"), stage, "drag");
                }}
              >
                <p className="lp-step-face">
                  <span id={nameId}>{label}</span> <span>{here.length}</span>
                </p>
                <ul
                  className={`lp-stack ${here.length > 2 ? "is-tight" : ""}`}
                  aria-labelledby={nameId}
                >
                  {here.map((card) => (
                    <li
                      key={card.id}
                      ref={(element) => {
                        elements.current.set(card.id, element!);
                        return () => {
                          elements.current.delete(card.id);
                        };
                      }}
                      className={`lp-card ${draggedId === card.id ? "is-dragged" : ""}`}
                      draggable
                      onDragStart={(event) => {
                        start();
                        event.dataTransfer.setData("text/plain", card.id);
                        event.dataTransfer.effectAllowed = "move";
                        setDraggedId(card.id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setTarget(null);
                      }}
                    >
                      <strong>{card.role}</strong>
                      <span>{card.company}</span>
                      <select
                        aria-label={`Move ${nameOf(card)}`}
                        value={stage}
                        onChange={(event) =>
                          move(
                            card.id,
                            event.target.value as ApplicationStatus,
                            "menu",
                          )
                        }
                      >
                        <option value={stage}>Move to…</option>
                        {APPLICATION_STATUSES.filter(
                          (status) => status.value !== stage,
                        ).map((status) => (
                          <option key={status.value} value={status.value}>
                            {status.label}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
                {stage === "OFFER_RECEIVED" && here.length === 0 && (
                  <p className="lp-slot">Your offer goes here</p>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="lp-floor">
        <p>
          {lastMoved ? (
            <>
              {nameOf(lastMoved)}:{" "}
              <strong>
                {from} → {to}
              </strong>
            </>
          ) : (
            "A sample board. Drag a card, or use its menu."
          )}
        </p>
        <dl>
          <div>
            <dt>Interview rate</dt>
            <dd>{rates.interview}</dd>
          </div>
          <div>
            <dt>Offer rate</dt>
            <dd>{rates.offer}</dd>
          </div>
        </dl>
      </div>
      <p className="lp-sr-only" role="status">
        {lastMoved
          ? `${nameOf(lastMoved)} moved to ${to}. Interview rate ${rates.interview}, offer rate ${rates.offer}.`
          : ""}
      </p>
    </div>
  );
};
