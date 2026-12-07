import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REPORT_CATEGORIES, ReportButton } from "../app/project/[id]/ReportButton";
import { renderWithQuery } from "./render";

const reportAddress = vi.hoisted(() => vi.fn());
vi.mock("../lib/api", () => ({ apiClient: { reportAddress } }));

beforeEach(() => {
  reportAddress.mockReset();
});

async function openForm() {
  const user = userEvent.setup();
  renderWithQuery(<ReportButton contractId="CCONTRACT" />);
  await user.click(screen.getByRole("button", { name: "Report this project" }));
  return user;
}

describe("ReportButton", () => {
  it("starts collapsed and opens the report form on click", async () => {
    await openForm();
    expect(screen.getByLabelText("Category")).toBeInTheDocument();
    expect(screen.getByLabelText(/What happened/)).toBeRequired();
  });

  it("offers every backend report category", async () => {
    await openForm();
    const options = screen.getAllByRole("option").map((o) => (o as HTMLOptionElement).value);
    expect(options).toEqual(REPORT_CATEGORIES.map((c) => c.value));
  });

  it("submits the chosen category and evidence for this contract", async () => {
    reportAddress.mockResolvedValue({ id: "r1" });
    const user = await openForm();

    await user.selectOptions(screen.getByLabelText("Category"), "phishing");
    await user.type(screen.getByLabelText(/What happened/), "Fake mint site, tx abc123");
    await user.click(screen.getByRole("button", { name: "Submit report" }));

    await waitFor(() => expect(reportAddress).toHaveBeenCalledTimes(1));
    expect(reportAddress).toHaveBeenCalledWith({
      address: "CCONTRACT",
      category: "phishing",
      evidence: "Fake mint site, tx abc123"
    });
    expect(await screen.findByText(/Report filed/)).toBeInTheDocument();
  });

  it("does not submit without evidence", async () => {
    const user = await openForm();
    await user.click(screen.getByRole("button", { name: "Submit report" }));
    expect(reportAddress).not.toHaveBeenCalled();
  });

  it("disables the submit button while the report is in flight", async () => {
    reportAddress.mockReturnValue(new Promise(() => {}));
    const user = await openForm();

    await user.type(screen.getByLabelText(/What happened/), "evidence");
    await user.click(screen.getByRole("button", { name: "Submit report" }));

    expect(await screen.findByRole("button", { name: "Submitting…" })).toBeDisabled();
  });
});
