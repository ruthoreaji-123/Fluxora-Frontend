/**
 * In-memory session recovery snapshots.
 *
 * Recovery state can include wallet-linked or otherwise sensitive page state,
 * and browser storage is readable by every script on this origin, so sessions
 * are kept in memory for the current page lifetime only. Legacy localStorage
 * copies from older builds are purged defensively whenever they are touched.
 */

const PREFIX = "fluxora:session-recovery:v1:";
// The unscoped key older builds used, so stale data is purged too.
const LEGACY_KEYS = ["fluxora:session-recovery"];

export interface RecoverableSession<T = unknown> {
  accountId: string;
  savedAt: number;
  state: T;
}

const keyFor = (accountId: string) => `${PREFIX}${encodeURIComponent(accountId)}`;

// Page-lifetime recovery cache. Nothing here survives a reload.
const sessions = new Map<string, RecoverableSession<unknown>>();

function safeRemove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* silent by design */
  }
}

/** Removes any copy an older build persisted for this account. */
function purgeLegacyStorage(accountId: string) {
  safeRemove(keyFor(accountId));
  LEGACY_KEYS.forEach(safeRemove);
}

export function saveSession<T>(accountId: string | null | undefined, state: T): void {
  if (!accountId) return;
  sessions.set(keyFor(accountId), { accountId, savedAt: Date.now(), state });
  purgeLegacyStorage(accountId);
}

export function clearSession(accountId: string | null | undefined): void {
  if (!accountId) return;
  sessions.delete(keyFor(accountId));
  purgeLegacyStorage(accountId);
}

/** Returns the snapshot only if it was created by `accountId`; otherwise discards it silently. */
export function loadSession<T = unknown>(
  accountId: string | null | undefined,
): RecoverableSession<T> | null {
  if (!accountId) return null;
  const key = keyFor(accountId);

  // Never read recovery state back from browser storage; drop stale copies.
  purgeLegacyStorage(accountId);

  const parsed = sessions.get(key);
  if (!parsed || parsed.accountId !== accountId) {
    sessions.delete(key);
    return null;
  }
  return parsed as RecoverableSession<T>;
}

/** Removes every snapshot not owned by `accountId`, plus legacy persisted ones. */
export function purgeForeignSessions(accountId: string | null | undefined): void {
  const own = accountId ? keyFor(accountId) : null;
  for (const key of [...sessions.keys()]) {
    if (key !== own) sessions.delete(key);
  }

  try {
    const doomed: string[] = [...LEGACY_KEYS];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX) && k !== own) doomed.push(k);
    }
    doomed.forEach(safeRemove);
  } catch {
    /* silent */
  }
}
