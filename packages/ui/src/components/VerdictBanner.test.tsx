import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { verdictLabels } from "../tokens";
import { VerdictBanner } from "./VerdictBanner";

const OVERRIDE = /proceed anyway/i;

describe("VerdictBanner", () => {
  it("announces the verdict label as an alert", () => {
    render(<VerdictBanner verdict="caution" />);
    expect(screen.getByRole("alert")).toHaveTextContent(verdictLabels.caution);
  });

  it("lists every reason", () => {
    render(<VerdictBanner verdict="danger" reasons={["Known scam wallet", "New contract"]} />);
    const items = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["Known scam wallet", "New contract"]);
  });

  it("renders no list when there are no reasons", () => {
    render(<VerdictBanner verdict="safe" />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("offers an explicit override for danger verdicts and calls the handler on click", () => {
    const onOverride = vi.fn();
    render(<VerdictBanner verdict="danger" onOverride={onOverride} />);

    expect(onOverride).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: OVERRIDE }));
    expect(onOverride).toHaveBeenCalledTimes(1);
  });

  it("hides the override when no handler is given (read-only contexts)", () => {
    render(<VerdictBanner verdict="danger" />);
    expect(screen.queryByRole("button", { name: OVERRIDE })).not.toBeInTheDocument();
  });

  it.each(["safe", "caution"] as const)("never offers an override for %s verdicts", (verdict) => {
    render(<VerdictBanner verdict={verdict} onOverride={vi.fn()} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
