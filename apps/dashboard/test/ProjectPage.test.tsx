import { screen } from "@testing-library/react";
import type { Project } from "@astraguard/api-client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProjectPage from "../app/project/[id]/page";
import { renderWithQuery } from "./render";

const getProject = vi.hoisted(() => vi.fn());
vi.mock("../lib/api", () => ({ apiClient: { getProject, reportAddress: vi.fn() } }));

const project: Project = {
  id: "p1",
  name: "Stellar Swap",
  contractId: "CSWAP",
  score: { assetOrContract: "CSWAP", score: 87, verdict: "safe", updatedAt: "2026-01-01" },
  verification: {
    contractAudit: "passed",
    reserveRatio: null,
    teamKyc: "verified",
    behavioralFlags: []
  },
  coverage: { eligible: false }
};

beforeEach(() => {
  getProject.mockReset();
});

describe("ProjectPage", () => {
  it("shows a loading state while the project is fetched", () => {
    getProject.mockReturnValue(new Promise(() => {}));
    renderWithQuery(<ProjectPage params={{ id: "p1" }} />);
    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });

  it("shows not-found when the API errors", async () => {
    getProject.mockRejectedValue(new Error("404"));
    renderWithQuery(<ProjectPage params={{ id: "missing" }} />);
    expect(await screen.findByText("Project not found.")).toBeInTheDocument();
    expect(getProject).toHaveBeenCalledWith("missing");
  });

  it("renders score, verification breakdown and coverage", async () => {
    getProject.mockResolvedValue(project);
    renderWithQuery(<ProjectPage params={{ id: "p1" }} />);

    expect(await screen.findByRole("heading", { name: "Stellar Swap" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Trust score 87 out of 100" })).toBeInTheDocument();
    expect(screen.getByText("passed")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument(); // null reserve ratio
    expect(screen.getByText("None")).toBeInTheDocument(); // no behavioural flags
    expect(screen.getByText("Not currently insurance-eligible.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Report this project" })).toBeInTheDocument();
  });

  it("lists behavioural flags and the coverage reason when present", async () => {
    getProject.mockResolvedValue({
      ...project,
      verification: { ...project.verification, behavioralFlags: ["wash trading", "mixer"] },
      coverage: { eligible: false, reason: "Audit expired" }
    });
    renderWithQuery(<ProjectPage params={{ id: "p1" }} />);

    expect(await screen.findByText("wash trading, mixer")).toBeInTheDocument();
    expect(screen.getByText("Audit expired")).toBeInTheDocument();
  });
});
