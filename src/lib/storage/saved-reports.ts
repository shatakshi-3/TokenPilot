import {
  savedReportIndexSchema,
  type SavedReportIndexEntry,
} from "@/lib/validation/report";

/**
 * Non-secret browser index of saved reports.
 *
 * SECURITY RULE:
 * Stores ONLY { publicId, title, isPublic, createdAt }.
 * NEVER stores manage_token, manage_token_hash, email, company, or privateNotes.
 * Server-side HttpOnly cookies remain the sole authorization authority.
 */
export const SAVED_REPORTS_INDEX_KEY = "tokenpilot:saved-reports:v1";

const listeners = new Set<() => void>();
const EMPTY_LIST: SavedReportIndexEntry[] = [];
const THROW_SENTINEL = "__tp_saved_throw__";

let cachedRaw: string | null | typeof THROW_SENTINEL = null;
let cachedList: SavedReportIndexEntry[] = EMPTY_LIST;
let inMemoryOverride: SavedReportIndexEntry[] | null = null;

export function getServerSavedReportsSnapshot(): SavedReportIndexEntry[] {
  return EMPTY_LIST;
}

export function readSavedReportsIndex(): SavedReportIndexEntry[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  if (inMemoryOverride) return inMemoryOverride;

  let raw: string | null;
  try {
    raw = window.localStorage.getItem(SAVED_REPORTS_INDEX_KEY);
  } catch {
    if (cachedRaw !== THROW_SENTINEL) {
      cachedRaw = THROW_SENTINEL;
      cachedList = EMPTY_LIST;
    }
    return cachedList;
  }

  if (raw === cachedRaw) return cachedList;
  cachedRaw = raw;

  if (!raw || raw.length > 50_000) {
    cachedList = EMPTY_LIST;
    return cachedList;
  }

  try {
    const parsed = savedReportIndexSchema.safeParse(JSON.parse(raw));
    cachedList = parsed.success ? parsed.data : EMPTY_LIST;
  } catch {
    cachedList = EMPTY_LIST;
  }
  return cachedList;
}

export function writeSavedReportsIndex(next: SavedReportIndexEntry[]): void {
  const sanitized = next.slice(0, 50).map((entry) => ({
    publicId: entry.publicId,
    title: entry.title,
    isPublic: entry.isPublic,
    createdAt: entry.createdAt,
  }));

  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(sanitized);
    window.localStorage.setItem(SAVED_REPORTS_INDEX_KEY, serialized);
    cachedRaw = serialized;
    inMemoryOverride = null;
    cachedList = sanitized;
  } catch {
    inMemoryOverride = sanitized;
    cachedList = sanitized;
  }
  for (const listener of listeners) listener();
}

export function upsertSavedReportEntry(entry: SavedReportIndexEntry): void {
  const current = readSavedReportsIndex();
  const filtered = current.filter((item) => item.publicId !== entry.publicId);
  writeSavedReportsIndex([entry, ...filtered]);
}

export function removeSavedReportEntry(publicId: string): void {
  const current = readSavedReportsIndex();
  writeSavedReportsIndex(current.filter((item) => item.publicId !== publicId));
}

export function subscribeSavedReports(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === SAVED_REPORTS_INDEX_KEY) {
      cachedRaw = null;
      inMemoryOverride = null;
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

export function resetSavedReportsCacheForTests(): void {
  cachedRaw = null;
  inMemoryOverride = null;
  cachedList = EMPTY_LIST;
}
