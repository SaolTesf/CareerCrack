export const prefersLessMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const HOP_HEIGHT = 44;
const HOP_POINTS = 14;

// How a card was moved: dragged there, chosen in its menu, or by itself at the start
export type MoveKind = "drag" | "menu" | "intro";

// An arc from where the card was to where it is now, like a small jump.
const hop = (x: number, y: number) =>
  Array.from({ length: HOP_POINTS + 1 }, (_, index) => {
    const time = index / HOP_POINTS;
    const left = 1 - time;
    const lift = 4 * HOP_HEIGHT * time * left;
    return { transform: `translate(${x * left}px, ${y * left - lift}px)` };
  });

const ANIMATIONS: Record<
  "drag" | "jump" | "shift",
  (x: number, y: number) => [Keyframe[], KeyframeAnimationOptions]
> = {
  // The visitor already carried a dragged card over, so it only drops into place.
  drag: () => [
    [{ transform: "translateY(-14px)" }, { transform: "none" }],
    { duration: 180, easing: "ease-in" },
  ],
  jump: (x, y) => [hop(x, y), { duration: 620, easing: "ease-in-out" }],
  shift: (x, y) => [
    [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
    { duration: 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
  ],
};

// Call this before a move to remember where the cards are. The function it
// returns animates them from there, and has to run after the move is drawn.
export const cardMoves = (elements: Map<string, HTMLElement>) => {
  const before = new Map(
    [...elements].map(([id, element]) => [id, element.getBoundingClientRect()]),
  );
  return (movedId: string, by: MoveKind) => {
    if (prefersLessMotion()) return;
    elements.forEach((element, id) => {
      if (!element.animate) return;
      element.getAnimations().forEach((animation) => animation.cancel());
      const old = before.get(id)!;
      const now = element.getBoundingClientRect();
      const [x, y] = [old.left - now.left, old.top - now.top];
      if (!x && !y) return;
      const kind = id !== movedId ? "shift" : by === "drag" ? "drag" : "jump";
      element.animate(...ANIMATIONS[kind](x, y));
    });
  };
};
