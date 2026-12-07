import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "../app/page";

describe("HomePage", () => {
  it("renders the product name as the page heading", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1, name: "Astraguard" })).toBeInTheDocument();
  });

  it("presents the three product pillars", () => {
    render(<HomePage />);
    const pillars = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(pillars).toEqual([
      "Check any project's live rating",
      "Get instant risk verdicts",
      "Shop with verified merchants"
    ]);
  });
});
