// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { PipelineSteps } from "./PipelineSteps";

const CARD = "Frontend Engineer at Google";

const cardsOn = (stage) => within(screen.getByRole("list", { name: stage }));
const isOn = (stage) => cardsOn(stage).queryByText("Google") !== null;
const menu = () => screen.getByRole("combobox", { name: `Move ${CARD}` });
const moveTo = (stage) => userEvent.selectOptions(menu(), stage);
const announcement = () => screen.getByRole("status").textContent;
const rate = (name) => screen.getByText(name).nextElementSibling.textContent;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("moves a card to the step chosen in its menu", async () => {
  render(<PipelineSteps />);
  expect(isOn("Applied")).toBe(true);

  await moveTo("Offer received");

  expect(isOn("Applied")).toBe(false);
  expect(isOn("Offer received")).toBe(true);
});

// The card is drawn again on its new step, which would otherwise lose the focus.
it("keeps keyboard focus on the menu of the card that moved", async () => {
  render(<PipelineSteps />);
  act(() => menu().focus());

  await moveTo("Interviewing");

  expect(menu()).toHaveFocus();
});

it("moves a card that is dragged to another step", () => {
  render(<PipelineSteps />);
  const data = {};
  const dataTransfer = {
    setData: (type, value) => {
      data[type] = value;
    },
    getData: (type) => data[type],
  };

  const card = () => screen.getByText("Google").closest("[draggable]");
  fireEvent.dragStart(card(), { dataTransfer });
  expect(card()).toHaveClass("is-dragged");
  fireEvent.drop(screen.getByRole("list", { name: "Interviewing" }), {
    dataTransfer,
  });

  expect(isOn("Interviewing")).toBe(true);
  // No "dragend" follows: the card it would go to was replaced by the one on
  // the new step.
  expect(card()).not.toHaveClass("is-dragged");
});

it("ignores anything dropped on it that is not one of its cards", () => {
  render(<PipelineSteps />);

  fireEvent.drop(screen.getByRole("list", { name: "Interviewing" }), {
    dataTransfer: { getData: () => "https://example.com" },
  });

  expect(isOn("Applied")).toBe(true);
  expect(announcement()).toBe("");
});

// Same rule as the dashboard: reaching a stage counts, even after leaving it.
it("works out the rates from every stage a card has reached", async () => {
  render(<PipelineSteps />);
  expect(rate("Interview rate")).toBe("40%");
  expect(rate("Offer rate")).toBe("0%");

  await moveTo("Interviewing");
  expect(rate("Interview rate")).toBe("60%");

  await moveTo("Rejected");
  expect(rate("Interview rate")).toBe("60%");
  expect(rate("Offer rate")).toBe("0%");
});

it("tells screen readers what the visitor's move changed", async () => {
  render(<PipelineSteps />);
  expect(announcement()).toBe("");

  await moveTo("Offer received");

  expect(announcement()).toBe(
    `${CARD} moved to Offer received. Interview rate 60%, offer rate 20%.`,
  );
});

it("moves one card by itself to show how the steps work", () => {
  vi.useFakeTimers();
  render(<PipelineSteps />);

  act(() => vi.advanceTimersByTime(10_000));

  expect(isOn("Interviewing")).toBe(true);
  expect(announcement()).toBe(""); // nobody asked for this move
  expect(screen.getByText(/Drag a card/)).toBeInTheDocument(); // still their turn
});

// The steps scroll sideways on phones, where the first ones would otherwise
// hide the card that moves and the step it moves to.
it("starts at the step of the card that moves by itself", () => {
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(
    function () {
      return this.dataset.stage === "APPLIED" ? 148 : 0; // jsdom has no layout
    },
  );
  const { container } = render(<PipelineSteps />);

  expect(container.querySelector(".lp-board-view").scrollLeft).toBe(148);
});

it("does not move a card by itself once the visitor has started", () => {
  vi.useFakeTimers();
  render(<PipelineSteps />);

  act(() => menu().focus());
  act(() => vi.advanceTimersByTime(10_000));

  expect(isOn("Applied")).toBe(true);
});

it("does not move a card by itself for visitors who prefer less motion", () => {
  vi.stubGlobal("matchMedia", (query) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
  }));
  vi.useFakeTimers();
  render(<PipelineSteps />);

  act(() => vi.advanceTimersByTime(10_000));

  expect(isOn("Applied")).toBe(true);
});
