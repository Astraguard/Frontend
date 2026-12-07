import { vi } from "vitest";

type Listener = (message: unknown, sender: unknown, sendResponse: (r: unknown) => void) => unknown;

/** In-memory stand-in for the parts of `chrome.*` the extension uses. */
export function createChromeMock() {
  const areas = { session: new Map<string, unknown>(), sync: new Map<string, unknown>() };
  const listeners: Listener[] = [];

  const area = (store: Map<string, unknown>) => ({
    get: vi.fn(async (key: string) => (store.has(key) ? { [key]: store.get(key) } : {})),
    set: vi.fn(async (items: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(items)) store.set(k, v);
    })
  });

  const chrome = {
    storage: { session: area(areas.session), sync: area(areas.sync) },
    runtime: {
      onMessage: { addListener: vi.fn((fn: Listener) => listeners.push(fn)) },
      sendMessage: vi.fn()
    }
  };

  /** Dispatches a runtime message and resolves with whatever the listener sends back. */
  function dispatch(message: unknown): { keptOpen: unknown; response: Promise<unknown> } {
    let keptOpen: unknown;
    const response = new Promise<unknown>((resolve) => {
      for (const listener of listeners) keptOpen = listener(message, {}, resolve);
    });
    return { keptOpen, response };
  }

  return { chrome, areas, dispatch };
}
