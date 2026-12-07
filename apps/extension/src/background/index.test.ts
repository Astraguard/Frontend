import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ScanResponse } from "@astraguard/api-client";
import { createChromeMock } from "../test/chrome";

const fetchMock = vi.fn<typeof fetch>();
let mock: ReturnType<typeof createChromeMock>;

const scanMessage = (xdr: string) => ({ type: "astraguard:scan", payload: { xdr } });
const ok = (body: ScanResponse) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });

beforeEach(async () => {
  mock = createChromeMock();
  vi.stubGlobal("chrome", mock.chrome);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.resetModules();
  await import("./index");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("background scan handler", () => {
  it("ignores messages that aren't scan requests", () => {
    const { keptOpen } = mock.dispatch({ type: "something-else" });
    expect(keptOpen).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns the backend verdict, keeps the channel open, and caches it", async () => {
    const verdict: ScanResponse = { verdict: "safe", score: 90, reasons: [] };
    fetchMock.mockResolvedValue(ok(verdict));

    const { keptOpen, response } = mock.dispatch(scanMessage("AAAA"));

    expect(keptOpen).toBe(true);
    await expect(response).resolves.toEqual(verdict);
    expect(fetchMock.mock.calls[0]![0]).toBe("https://api.test/v1/scan");
    expect([...mock.areas.session.values()]).toEqual([{ verdict, cachedAt: expect.any(Number) }]);
  });

  it("answers a repeat scan of the same XDR from the cache", async () => {
    fetchMock.mockResolvedValue(ok({ verdict: "danger", score: 3, reasons: ["scam"] }));

    await mock.dispatch(scanMessage("SAME")).response;
    const second = await mock.dispatch(scanMessage("SAME")).response;

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second).toEqual({ verdict: "danger", score: 3, reasons: ["scam"] });
  });

  it("re-scans once the cached verdict is older than 60s", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    fetchMock.mockImplementation(async () => ok({ verdict: "safe", score: 90, reasons: [] }));

    await mock.dispatch(scanMessage("AGED")).response;
    vi.setSystemTime(Date.now() + 60_001);
    await mock.dispatch(scanMessage("AGED")).response;

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails toward caution (never safe) when the backend errors", async () => {
    fetchMock.mockResolvedValue(new Response("down", { status: 503 }));

    await expect(mock.dispatch(scanMessage("ERR")).response).resolves.toEqual({
      verdict: "caution",
      score: 0,
      reasons: ["Astraguard scan failed (503)"]
    });
    expect(mock.areas.session.size).toBe(0);
  });

  it("fails toward caution when the backend is unreachable", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(mock.dispatch(scanMessage("NET")).response).resolves.toMatchObject({
      verdict: "caution",
      reasons: ["Astraguard scan unreachable"]
    });
  });

  it("fails toward caution when the scan exceeds its latency budget", async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError"))
          )
        )
    );

    await expect(mock.dispatch(scanMessage("SLOW")).response).resolves.toMatchObject({
      verdict: "caution",
      reasons: ["Astraguard scan timed out"]
    });
  });
});
