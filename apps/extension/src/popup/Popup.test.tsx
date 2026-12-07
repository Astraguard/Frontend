import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createChromeMock } from "../test/chrome";

const getScore = vi.hoisted(() => vi.fn());
vi.mock("@astraguard/api-client", () => ({
  createAstraguardClient: () => ({ getScore })
}));

const SETTINGS_KEY = "astraguard:settings";
let mock: ReturnType<typeof createChromeMock>;

async function renderPopup() {
  const { Popup } = await import("./Popup");
  render(<Popup />);
  return userEvent.setup();
}

beforeEach(() => {
  mock = createChromeMock();
  vi.stubGlobal("chrome", mock.chrome);
  getScore.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Popup", () => {
  it("defaults the scan toggle to on", async () => {
    await renderPopup();
    expect(screen.getByLabelText("Scan transactions before signing")).toBeChecked();
  });

  it("restores a persisted scan setting", async () => {
    mock.areas.sync.set(SETTINGS_KEY, { scanEnabled: false });
    await renderPopup();
    await waitFor(() =>
      expect(screen.getByLabelText("Scan transactions before signing")).not.toBeChecked()
    );
  });

  it("persists the toggle to chrome.storage.sync", async () => {
    const user = await renderPopup();
    await user.click(screen.getByLabelText("Scan transactions before signing"));

    expect(mock.areas.sync.get(SETTINGS_KEY)).toEqual({ scanEnabled: false });
  });

  it("looks up a trimmed query and shows the risk badge", async () => {
    getScore.mockResolvedValue({
      assetOrContract: "X",
      score: 42,
      verdict: "caution",
      updatedAt: ""
    });
    const user = await renderPopup();

    await user.type(screen.getByPlaceholderText("Contract ID or asset"), "  CABC  ");
    await user.click(screen.getByRole("button", { name: "Check" }));

    expect(getScore).toHaveBeenCalledWith("CABC");
    expect(await screen.findByText("CAUTION")).toBeInTheDocument();
  });

  it("shows no badge when the lookup fails", async () => {
    getScore.mockRejectedValue(new Error("404"));
    const user = await renderPopup();

    await user.type(screen.getByPlaceholderText("Contract ID or asset"), "nope");
    await user.click(screen.getByRole("button", { name: "Check" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Check" })).toBeEnabled());
    expect(screen.queryByText(/SAFE|CAUTION|DANGER/)).not.toBeInTheDocument();
  });
});
