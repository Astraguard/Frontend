import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScoreRing } from "./ScoreRing";

describe("ScoreRing", () => {
  it("labels the gauge with the score for assistive tech", () => {
    render(<ScoreRing score={73} />);
    expect(screen.getByRole("img", { name: "Trust score 73 out of 100" })).toHaveTextContent("73");
  });

  it.each([
    [150, 100],
    [-20, 0]
  ])("clamps %i to %i", (input, expected) => {
    render(<ScoreRing score={input} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(`Trust score ${expected} out of 100`);
  });

  it("fills the progress arc in proportion to the score", () => {
    const { container } = render(<ScoreRing score={25} size={100} strokeWidth={10} />);
    const arc = container.querySelectorAll("circle")[1]!;
    const circumference = 2 * Math.PI * 45;

    expect(Number(arc.getAttribute("stroke-dasharray"))).toBeCloseTo(circumference);
    expect(Number(arc.getAttribute("stroke-dashoffset"))).toBeCloseTo(circumference * 0.75);
  });
});
