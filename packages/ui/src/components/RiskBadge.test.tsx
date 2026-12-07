import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { verdictColors } from "../tokens";
import { RiskBadge } from "./RiskBadge";

describe("RiskBadge", () => {
  it.each(["safe", "caution", "danger"] as const)(
    "renders the %s verdict in its colours",
    (verdict) => {
      render(<RiskBadge verdict={verdict} />);

      const badge = screen.getByText(verdict.toUpperCase());
      expect(badge).toHaveStyle({
        color: verdictColors[verdict].fg,
        background: verdictColors[verdict].bg
      });
    }
  );

  it("shows the score when one is given", () => {
    render(<RiskBadge verdict="safe" score={82} />);
    expect(screen.getByText("· 82")).toBeInTheDocument();
  });

  it("renders a score of 0 rather than treating it as missing", () => {
    render(<RiskBadge verdict="danger" score={0} />);
    expect(screen.getByText("· 0")).toBeInTheDocument();
  });

  it("omits the score when none is given", () => {
    const { container } = render(<RiskBadge verdict="caution" />);
    expect(container.textContent).toBe("CAUTION");
  });
});
