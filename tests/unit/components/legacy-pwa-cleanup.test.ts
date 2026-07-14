import { describe, expect, it, vi } from "vitest";

const ORIGIN = "http://127.0.0.1:3000";
const ROOT_SCOPE = `${ORIGIN}/`;
const LEGACY_SCRIPT_URL = `${ORIGIN}/sw.js`;
const CURRENT_URL = `${ORIGIN}/portfolio/22222222-2222-4222-8222-222222222222`;

interface WorkerLike {
  readonly scriptURL: string;
}

interface RegistrationLike {
  readonly scope: string;
  readonly installing: WorkerLike | null;
  readonly waiting: WorkerLike | null;
  readonly active: WorkerLike | null;
  unregister(): Promise<boolean>;
}

interface ServiceWorkerContainerLike {
  readonly controller: WorkerLike | null;
  getRegistrations(): Promise<readonly RegistrationLike[]>;
}

interface CacheStorageLike {
  keys(): Promise<readonly string[]>;
  delete(name: string): Promise<boolean>;
}

interface SessionStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface CleanupEnvironment {
  readonly serviceWorker?: ServiceWorkerContainerLike;
  readonly cacheStorage?: CacheStorageLike;
  readonly sessionStorage?: SessionStorageLike;
  readonly location: {
    readonly origin: string;
    readonly href: string;
    replace(url: string): void;
  };
}

type CleanupResult =
  | { readonly kind: "notSupported" }
  | { readonly kind: "nothingToDo" }
  | { readonly kind: "cleaned"; readonly registrations: number; readonly caches: number }
  | { readonly kind: "reloadRequired" }
  | { readonly kind: "failed"; readonly retryable: true; readonly message: string };

interface LegacyPwaCleanupModule {
  cleanupLegacyPwa(environment: CleanupEnvironment): Promise<CleanupResult>;
}

async function loadCleanup() {
  const cleanupModule = await vi.importActual<LegacyPwaCleanupModule>(
    "@/components/workspace/legacy-pwa-cleanup",
  );
  return cleanupModule.cleanupLegacyPwa;
}

function worker(scriptURL = LEGACY_SCRIPT_URL): WorkerLike {
  return { scriptURL };
}

function registration(overrides: Partial<RegistrationLike> = {}): RegistrationLike {
  return {
    scope: ROOT_SCOPE,
    installing: null,
    waiting: null,
    active: worker(),
    unregister: async () => true,
    ...overrides,
  };
}

function memorySessionStorage() {
  const values = new Map<string, string>();
  const storage: SessionStorageLike = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  return { storage, values };
}

function environment(
  serviceWorker: ServiceWorkerContainerLike | null | undefined = {
    controller: null,
    getRegistrations: async () => [],
  },
  cacheStorage: CacheStorageLike | null | undefined = {
    keys: async () => [],
    delete: async () => true,
  },
  sessionStorage: SessionStorageLike | null | undefined = memorySessionStorage().storage,
) {
  const replace = vi.fn<(url: string) => void>();
  return {
    value: {
      serviceWorker: serviceWorker ?? undefined,
      cacheStorage: cacheStorage ?? undefined,
      sessionStorage: sessionStorage ?? undefined,
      location: { origin: ORIGIN, href: CURRENT_URL, replace },
    } satisfies CleanupEnvironment,
    replace,
  };
}

describe("legacy PWA cleanup", () => {
  it("unregisters the exact root legacy worker", async () => {
    const cleanupLegacyPwa = await loadCleanup();
    const unregister = vi.fn(async () => true);
    const { value } = environment({
      controller: null,
      getRegistrations: async () => [registration({ unregister })],
    });

    await expect(cleanupLegacyPwa(value)).resolves.toEqual({
      kind: "cleaned",
      registrations: 1,
      caches: 0,
    });
    expect(unregister).toHaveBeenCalledOnce();
  });

  it("preserves a registration when its scope or any worker identity is unrelated", async () => {
    const cleanupLegacyPwa = await loadCleanup();
    const wrongScope = registration({ scope: `${ORIGIN}/legacy/` });
    const mixedWorkers = registration({
      waiting: worker(`${ORIGIN}/another-worker.js`),
    });
    const wrongScopeUnregister = vi.spyOn(wrongScope, "unregister");
    const mixedUnregister = vi.spyOn(mixedWorkers, "unregister");
    const { value } = environment({
      controller: null,
      getRegistrations: async () => [wrongScope, mixedWorkers],
    });

    await expect(cleanupLegacyPwa(value)).resolves.toEqual({ kind: "nothingToDo" });
    expect(wrongScopeUnregister).not.toHaveBeenCalled();
    expect(mixedUnregister).not.toHaveBeenCalled();
  });

  it("deletes only cache names with the exact raz-public- prefix", async () => {
    const cleanupLegacyPwa = await loadCleanup();
    const deleteCache = vi.fn(async (name: string) => name.length > 0);
    const { value } = environment(undefined, {
      keys: async () => ["raz-public-shell-v3", "raz-public-", "raz-publicity", "unrelated-cache"],
      delete: deleteCache,
    });

    await expect(cleanupLegacyPwa(value)).resolves.toEqual({
      kind: "cleaned",
      registrations: 0,
      caches: 2,
    });
    expect(deleteCache.mock.calls.map(([name]) => name)).toEqual([
      "raz-public-shell-v3",
      "raz-public-",
    ]);
  });

  it("treats empty and unsupported browser APIs as safe no-ops", async () => {
    const cleanupLegacyPwa = await loadCleanup();
    const supported = environment();
    const unsupported = environment(null, null, null);

    await expect(cleanupLegacyPwa(supported.value)).resolves.toEqual({ kind: "nothingToDo" });
    await expect(cleanupLegacyPwa(unsupported.value)).resolves.toEqual({ kind: "notSupported" });
    expect(supported.replace).not.toHaveBeenCalled();
    expect(unsupported.replace).not.toHaveBeenCalled();
  });

  it("contains failures, continues independent cleanup, and reports a bounded issue", async () => {
    const cleanupLegacyPwa = await loadCleanup();
    const failedUnregister = vi.fn(async () => {
      throw new Error("private C:\\portfolio\\state.db stack secret");
    });
    const successfulUnregister = vi.fn(async () => true);
    const deleteCache = vi.fn(async (name: string) => {
      if (name.endsWith("fails")) throw new Error("private cache stack secret");
      return true;
    });
    const { value, replace } = environment(
      {
        controller: worker(),
        getRegistrations: async () => [
          registration({ unregister: failedUnregister }),
          registration({ unregister: successfulUnregister }),
        ],
      },
      {
        keys: async () => ["raz-public-fails", "raz-public-succeeds", "unrelated-cache"],
        delete: deleteCache,
      },
    );

    const result = await cleanupLegacyPwa(value);

    expect(failedUnregister).toHaveBeenCalledOnce();
    expect(successfulUnregister).toHaveBeenCalledOnce();
    expect(deleteCache).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ kind: "failed", retryable: true });
    if (result.kind !== "failed") throw new Error("Expected a bounded cleanup failure");
    expect(result.message).not.toMatch(/C:\\|state\.db|stack|secret/i);
    expect(result.message.length).toBeLessThanOrEqual(160);
    expect(replace).not.toHaveBeenCalled();
  });

  it("is idempotent after the eligible registration and cache are removed", async () => {
    const cleanupLegacyPwa = await loadCleanup();
    const registrations: RegistrationLike[] = [];
    const cacheNames = new Set(["raz-public-shell-v3", "unrelated-cache"]);
    const unregister = vi.fn(async () => {
      registrations.length = 0;
      return true;
    });
    registrations.push(registration({ unregister }));
    const deleteCache = vi.fn(async (name: string) => cacheNames.delete(name));
    const { value } = environment(
      { controller: null, getRegistrations: async () => registrations },
      { keys: async () => [...cacheNames], delete: deleteCache },
    );

    await expect(cleanupLegacyPwa(value)).resolves.toEqual({
      kind: "cleaned",
      registrations: 1,
      caches: 1,
    });
    await expect(cleanupLegacyPwa(value)).resolves.toEqual({ kind: "nothingToDo" });
    expect(cacheNames).toEqual(new Set(["unrelated-cache"]));
  });

  it("performs at most one guarded same-URL reload while the exact worker controls", async () => {
    const cleanupLegacyPwa = await loadCleanup();
    const { storage, values } = memorySessionStorage();
    storage.setItem("unrelated-session-setting", "preserved");
    const registrations: RegistrationLike[] = [];
    const unregister = vi.fn(async () => {
      registrations.length = 0;
      return true;
    });
    registrations.push(registration({ unregister }));
    const controlled = environment(
      { controller: worker(), getRegistrations: async () => registrations },
      { keys: async () => [], delete: async () => true },
      storage,
    );

    await expect(cleanupLegacyPwa(controlled.value)).resolves.toEqual({ kind: "reloadRequired" });
    await expect(cleanupLegacyPwa(controlled.value)).resolves.toEqual({ kind: "reloadRequired" });
    expect(controlled.replace).toHaveBeenCalledOnce();
    expect(controlled.replace).toHaveBeenCalledWith(CURRENT_URL);
    expect(values.get("unrelated-session-setting")).toBe("preserved");
    expect(unregister).toHaveBeenCalledOnce();
  });
});
