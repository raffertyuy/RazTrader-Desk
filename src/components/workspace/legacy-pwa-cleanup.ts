export interface LegacyWorkerLike {
  readonly scriptURL: string;
}

export interface LegacyRegistrationLike {
  readonly scope: string;
  readonly installing: LegacyWorkerLike | null;
  readonly waiting: LegacyWorkerLike | null;
  readonly active: LegacyWorkerLike | null;
  unregister(): Promise<boolean>;
}

export interface LegacyServiceWorkerContainerLike {
  readonly controller: LegacyWorkerLike | null;
  getRegistrations(): Promise<readonly LegacyRegistrationLike[]>;
}

export interface LegacyCacheStorageLike {
  keys(): Promise<readonly string[]>;
  delete(name: string): Promise<boolean>;
}

export interface LegacySessionStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LegacyPwaCleanupEnvironment {
  readonly serviceWorker?: LegacyServiceWorkerContainerLike;
  readonly cacheStorage?: LegacyCacheStorageLike;
  readonly sessionStorage?: LegacySessionStorageLike;
  readonly location: {
    readonly origin: string;
    readonly href: string;
    replace(url: string): void;
  };
}

export type LegacyPwaCleanupResult =
  | { readonly kind: "notSupported" }
  | { readonly kind: "nothingToDo" }
  | { readonly kind: "cleaned"; readonly registrations: number; readonly caches: number }
  | { readonly kind: "reloadRequired" }
  | { readonly kind: "failed"; readonly retryable: true; readonly message: string };

const LEGACY_CACHE_PREFIX = "raz-public-";
const RELOAD_GUARD_KEY = "raz:legacy-pwa-cleanup-reload-v1";
const FAILURE_MESSAGE =
  "Old offline browser state could not be removed completely. Retry, then reload this tab manually.";

function presentWorkers(registration: LegacyRegistrationLike): readonly LegacyWorkerLike[] {
  return [registration.installing, registration.waiting, registration.active].filter(
    (candidate): candidate is LegacyWorkerLike => candidate !== null,
  );
}

function isEligibleRegistration(
  registration: LegacyRegistrationLike,
  rootScope: string,
  legacyScriptUrl: string,
): boolean {
  const workers = presentWorkers(registration);
  return (
    registration.scope === rootScope &&
    workers.length > 0 &&
    workers.every((candidate) => candidate.scriptURL === legacyScriptUrl)
  );
}

function failed(): LegacyPwaCleanupResult {
  return { kind: "failed", retryable: true, message: FAILURE_MESSAGE };
}

/**
 * Conservatively removes only this application's retired root worker and public-shell caches.
 * It never enumerates or mutates application databases, Cache entries, or unrelated storage.
 */
export async function cleanupLegacyPwa(
  environment: LegacyPwaCleanupEnvironment,
): Promise<LegacyPwaCleanupResult> {
  const { serviceWorker, cacheStorage, sessionStorage, location } = environment;
  if (serviceWorker === undefined && cacheStorage === undefined) return { kind: "notSupported" };

  const rootScope = new URL("/", location.origin).href;
  const legacyScriptUrl = new URL("/sw.js", location.origin).href;
  let registrations = 0;
  let caches = 0;
  let cleanupFailed = false;

  if (serviceWorker !== undefined) {
    try {
      const candidates = await serviceWorker.getRegistrations();
      for (const registration of candidates) {
        if (!isEligibleRegistration(registration, rootScope, legacyScriptUrl)) continue;
        try {
          if (await registration.unregister()) registrations += 1;
          else cleanupFailed = true;
        } catch {
          cleanupFailed = true;
        }
      }
    } catch {
      cleanupFailed = true;
    }
  }

  if (cacheStorage !== undefined) {
    try {
      const names = await cacheStorage.keys();
      for (const name of names) {
        if (!name.startsWith(LEGACY_CACHE_PREFIX)) continue;
        try {
          if (await cacheStorage.delete(name)) caches += 1;
          else cleanupFailed = true;
        } catch {
          cleanupFailed = true;
        }
      }
    } catch {
      cleanupFailed = true;
    }
  }

  if (cleanupFailed) return failed();

  const legacyStillControls = serviceWorker?.controller?.scriptURL === legacyScriptUrl;
  if (legacyStillControls) {
    if (sessionStorage === undefined) return failed();
    try {
      if (sessionStorage.getItem(RELOAD_GUARD_KEY) === null) {
        sessionStorage.setItem(RELOAD_GUARD_KEY, "attempted");
        location.replace(location.href);
      }
      return { kind: "reloadRequired" };
    } catch {
      return failed();
    }
  }

  if (sessionStorage !== undefined) {
    try {
      sessionStorage.removeItem(RELOAD_GUARD_KEY);
    } catch {
      // The cleanup target is already gone; a storage-policy failure must not broaden the scope.
    }
  }

  return registrations > 0 || caches > 0
    ? { kind: "cleaned", registrations, caches }
    : { kind: "nothingToDo" };
}
