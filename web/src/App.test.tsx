import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

// Deal the deck in adjacent pairs so the test can clear the board without peeking.
vi.mock("./lib/deck", () => ({
  animalEmojis: ["🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮"],
  createPairs: (emojis: string[], pairs: number) =>
    Array.from({ length: pairs * 2 }, (_, i) => emojis[Math.floor(i / 2)]),
}));

const card = (n: number) => screen.getByRole("button", { name: new RegExp(`^Card ${n},`) });

describe("App", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("opens on the start screen", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: /^play$/i })).toBeTruthy();
    expect(screen.queryByRole("group", { name: /difficulty/i })).toBeNull();
  });

  it("clears the board and shows the result screen", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /^play$/i }));
    // Medium is 4x4: eight adjacent pairs.
    for (let n = 1; n <= 16; n += 2) {
      fireEvent.click(card(n));
      fireEvent.click(card(n + 1));
      act(() => {
        vi.advanceTimersByTime(500);
      });
    }
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByRole("button", { name: /play again/i })).toBeTruthy();
  });
});
