import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AstraguardApiError, AstraguardTimeoutError, createAstraguardClient } from "./client";
import type { ScanResponse, TrustScore } from "./types";

const BASE_URL = "https://api.test";

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init
  });
}

/** A fetch that never resolves on its own but rejects like the real one when aborted. */
function hangingFetch(_url: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("The operation was aborted.", "AbortError"));
    });
  });
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("createAstraguardClient", () => {
  it("GETs a URL-encoded score path and returns the parsed body", async () => {
    const score: TrustScore = {
      assetOrContract: "USDC:GA5Z",
      score: 82,
      verdict: "safe",
      updatedAt: "2026-01-01T00:00:00Z"
    };
    fetchMock.mockResolvedValue(jsonResponse(score));

    const client = createAstraguardClient({ baseUrl: BASE_URL });
    await expect(client.getScore("USDC:GA5Z/x")).resolves.toEqual(score);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${BASE_URL}/v1/scores/USDC%3AGA5Z%2Fx`);
    expect(init?.method).toBeUndefined();
  });

  it("sends a Bearer token only when an apiKey is configured", async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}));

    await createAstraguardClient({ baseUrl: BASE_URL }).getProject("p1");
    await createAstraguardClient({ baseUrl: BASE_URL, apiKey: "k123" }).getProject("p1");

    const withoutKey = fetchMock.mock.calls[0]![1]?.headers as Record<string, string>;
    const withKey = fetchMock.mock.calls[1]![1]?.headers as Record<string, string>;
    expect(withoutKey.Authorization).toBeUndefined();
    expect(withoutKey["Content-Type"]).toBe("application/json");
    expect(withKey.Authorization).toBe("Bearer k123");
  });

  it("throws AstraguardApiError with the HTTP status for non-2xx responses", async () => {
    fetchMock.mockResolvedValue(new Response("not found", { status: 404 }));

    const error = await createAstraguardClient({ baseUrl: BASE_URL })
      .getClaim("c1")
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AstraguardApiError);
    expect(error).not.toBeInstanceOf(AstraguardTimeoutError);
    expect((error as AstraguardApiError).status).toBe(404);
    expect((error as AstraguardApiError).message).toBe("not found");
  });

  it("POSTs community reports with the given category and evidence", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "r1" }));

    await createAstraguardClient({ baseUrl: BASE_URL }).reportAddress({
      address: "CABC",
      category: "phishing",
      evidence: "tx 123"
    });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${BASE_URL}/v1/registry`);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      address: "CABC",
      category: "phishing",
      evidence: "tx 123"
    });
  });

  describe("scan()", () => {
    it("POSTs the payload and returns the verdict", async () => {
      const verdict: ScanResponse = { verdict: "caution", score: 40, reasons: ["new contract"] };
      fetchMock.mockResolvedValue(jsonResponse(verdict));

      const result = await createAstraguardClient({ baseUrl: BASE_URL }).scan({ xdr: "AAAA" });

      expect(result).toEqual(verdict);
      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe(`${BASE_URL}/v1/scan`);
      expect(init?.method).toBe("POST");
      expect(JSON.parse(init?.body as string)).toEqual({ xdr: "AAAA" });
    });

    it("aborts with AstraguardTimeoutError after the 150ms default budget", async () => {
      vi.useFakeTimers();
      fetchMock.mockImplementation(hangingFetch);

      const pending = createAstraguardClient({ baseUrl: BASE_URL })
        .scan({ xdr: "AAAA" })
        .catch((e: unknown) => e);

      await vi.advanceTimersByTimeAsync(149);
      expect(fetchMock.mock.calls[0]![1]?.signal?.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      const error = await pending;
      expect(error).toBeInstanceOf(AstraguardTimeoutError);
      expect((error as AstraguardTimeoutError).status).toBe(0);
      expect((error as AstraguardTimeoutError).message).toBe("Request timed out after 150ms");
    });

    it("honours a caller-supplied timeoutMs", async () => {
      vi.useFakeTimers();
      fetchMock.mockImplementation(hangingFetch);

      const pending = createAstraguardClient({ baseUrl: BASE_URL })
        .scan({ xdr: "AAAA" }, { timeoutMs: 1000 })
        .catch((e: unknown) => e);

      await vi.advanceTimersByTimeAsync(999);
      expect(fetchMock.mock.calls[0]![1]?.signal?.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      expect(await pending).toBeInstanceOf(AstraguardTimeoutError);
    });
  });

  it("does not set a timeout on requests that don't ask for one", async () => {
    vi.useFakeTimers();
    let resolveFetch: (res: Response) => void = () => {};
    fetchMock.mockImplementation(
      () => new Promise<Response>((resolve) => (resolveFetch = resolve))
    );

    const pending = createAstraguardClient({ baseUrl: BASE_URL }).getScore("x");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock.mock.calls[0]![1]?.signal?.aborted).toBe(false);

    resolveFetch(jsonResponse({ score: 1 }));
    await expect(pending).resolves.toEqual({ score: 1 });
  });
});
