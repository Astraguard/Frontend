import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The badge runs `init()` as a side effect of loading, reading its config
 * from `document.currentScript`. Each test builds the embedding <script>,
 * points currentScript at it, then imports a fresh copy of the module.
 */

const BADGE_ENTRY = "./index.ts";
const fetchMock = vi.fn<typeof fetch>();
let consoleError: ReturnType<typeof vi.spyOn>;

function embed(attrs: Record<string, string>): HTMLScriptElement {
  const script = document.createElement("script");
  for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
  document.body.appendChild(script);
  Object.defineProperty(document, "currentScript", { value: script, configurable: true });
  return script;
}

async function loadBadge(): Promise<void> {
  vi.resetModules();
  // index.ts deliberately has no exports (an `export {}` adds module helpers to
  // the IIFE bundle), so TypeScript won't accept a static "./index" specifier.
  await import(/* @vite-ignore */ BADGE_ENTRY);
  // init() is async: let the fetch + render microtasks settle.
  await vi.waitFor(() =>
    expect(fetchMock.mock.calls.length + consoleError.mock.calls.length).toBeGreaterThan(0)
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function respondWith(body: unknown, status = 200): void {
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  document.body.replaceChildren();
  Object.defineProperty(document, "currentScript", { value: null, configurable: true });
  vi.unstubAllGlobals();
  consoleError.mockRestore();
});

describe("merchant badge", () => {
  it("renders a verified badge linking to the merchant's dashboard page", async () => {
    const script = embed({ "data-merchant": "shop 1" });
    respondWith({ verdict: "safe", score: 91 });

    await loadBadge();

    const container = script.nextElementSibling as HTMLElement;
    expect(container.id).toBe("astraguard-badge-shop 1");
    const link = container.querySelector("a")!;
    expect(link).toHaveTextContent("Verified by Astraguard · 91");
    expect(link.href).toBe("https://app.astraguard.io/project/shop%201");
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener noreferrer");
    expect(link.style.color).toBe("rgb(15, 110, 86)"); // #0F6E56
    expect(container).toHaveAttribute("role", "status");
    expect(link).toHaveAccessibleName(
      "Verified by Astraguard, trust score 91 out of 100 (opens in a new tab)"
    );
    expect(link.title).toBe(
      "Verified by Astraguard, trust score 91 out of 100 (opens in a new tab)"
    );
  });

  it("fetches live status without caching, from the default API", async () => {
    const script = embed({ "data-merchant": "m1" });
    respondWith({ verdict: "caution", score: 50 });

    await loadBadge();

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.astraguard.io/v1/scores/m1");
    expect(init?.cache).toBe("no-store");
    expect(script.nextElementSibling!.querySelector("a")).toHaveAccessibleName(
      "Unverified merchant, trust score 50 out of 100 (opens in a new tab)"
    );
  });

  it("respects data-api-url and data-dashboard-url overrides", async () => {
    const script = embed({
      "data-merchant": "m1",
      "data-api-url": "http://localhost:4000",
      "data-dashboard-url": "http://localhost:3001"
    });
    respondWith({ verdict: "danger", score: 5 });

    await loadBadge();

    expect(fetchMock.mock.calls[0]![0]).toBe("http://localhost:4000/v1/scores/m1");
    const link = script.nextElementSibling!.querySelector("a")!;
    expect(link.href).toBe("http://localhost:3001/project/m1");
    expect(link).toHaveTextContent("Flagged by Astraguard · 5");
    expect(link).toHaveAccessibleName(
      "Flagged by Astraguard, trust score 5 out of 100 (opens in a new tab)"
    );
  });

  it("renders nothing visible when the status fetch fails", async () => {
    const script = embed({ "data-merchant": "m1" });
    respondWith({ error: "boom" }, 500);

    await loadBadge();

    const container = script.nextElementSibling as HTMLElement;
    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toBe("");
    expect(consoleError).toHaveBeenCalled();
  });

  it("does not fetch or render without data-merchant", async () => {
    const script = embed({ "data-merchant": "  " });

    await loadBadge();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(script.nextElementSibling).toBeNull();
    expect(consoleError.mock.calls[0]![0]).toContain("Missing required attribute: data-merchant");
  });
});
