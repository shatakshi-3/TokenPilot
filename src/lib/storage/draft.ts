import {
  workloadListSchema,
  type WorkloadLineInput,
} from "@/lib/validation/workload";

export const WORKLOAD_DRAFT_STORAGE_KEY = "tokenpilot:draft:v1";

const listeners = new Set<() => void>();
const EMPTY_DRAFT: WorkloadLineInput[] = [];

export interface DraftSnapshot {
  workloads: WorkloadLineInput[];
  error: string | null;
}

const EMPTY_SNAPSHOT: DraftSnapshot = {
  workloads: EMPTY_DRAFT,
  error: null,
};

const STORAGE_UNAVAILABLE_SNAPSHOT: DraftSnapshot = {
  workloads: EMPTY_DRAFT,
  error:
    "Browser localStorage is unavailable or blocked in this session. Return to the Workload Analyzer to continue with temporary in-memory edits.",
};

const CORRUPTED_JSON_SNAPSHOT: DraftSnapshot = {
  workloads: EMPTY_DRAFT,
  error:
    "Saved browser draft could not be parsed (corrupted JSON). Return to the Workload Analyzer to start fresh.",
};

const OVERSIZED_DRAFT_SNAPSHOT: DraftSnapshot = {
  workloads: EMPTY_DRAFT,
  error:
    "Saved browser draft exceeded the safe size limit and could not be loaded. Please reset or re-enter your workloads.",
};

const INVALID_DRAFT_SNAPSHOT: DraftSnapshot = {
  workloads: EMPTY_DRAFT,
  error:
    "Saved browser draft contained invalid entries and was skipped safely. Return to the Workload Analyzer to update your lines.",
};

// Sentinel guarantees stable reference for useSyncExternalStore when localStorage throws
const THROW_SENTINEL = "__tp_storage_throw__";

let cachedRaw: string | null | typeof THROW_SENTINEL = null;
let cachedSnapshot: DraftSnapshot = EMPTY_SNAPSHOT;
let inMemoryOverride: DraftSnapshot | null = null;

export function getServerDraftSnapshot(): DraftSnapshot {
  return EMPTY_SNAPSHOT;
}

export function readDraftSnapshot(): DraftSnapshot {
  if (typeof window === "undefined") return EMPTY_SNAPSHOT;
  if (inMemoryOverride) return inMemoryOverride;

  let raw: string | null;
  try {
    raw = window.localStorage.getItem(WORKLOAD_DRAFT_STORAGE_KEY);
  } catch {
    if (cachedRaw !== THROW_SENTINEL) {
      cachedRaw = THROW_SENTINEL;
      cachedSnapshot = STORAGE_UNAVAILABLE_SNAPSHOT;
    }
    return cachedSnapshot;
  }

  if (raw === cachedRaw) return cachedSnapshot;
  cachedRaw = raw;

  if (!raw) {
    cachedSnapshot = EMPTY_SNAPSHOT;
    return cachedSnapshot;
  }

  if (raw.length > 250_000) {
    cachedSnapshot = OVERSIZED_DRAFT_SNAPSHOT;
    return cachedSnapshot;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    cachedSnapshot = CORRUPTED_JSON_SNAPSHOT;
    return cachedSnapshot;
  }

  if (Array.isArray(parsedJson) && parsedJson.length === 0) {
    cachedSnapshot = EMPTY_SNAPSHOT;
    return cachedSnapshot;
  }

  const validated = workloadListSchema.safeParse(parsedJson);
  if (!validated.success) {
    cachedSnapshot = INVALID_DRAFT_SNAPSHOT;
    return cachedSnapshot;
  }

  cachedSnapshot = { workloads: validated.data, error: null };
  return cachedSnapshot;
}

export function writeDraftWorkloads(next: WorkloadLineInput[]): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(WORKLOAD_DRAFT_STORAGE_KEY, serialized);
    cachedRaw = serialized;
    inMemoryOverride = null;
    cachedSnapshot = { workloads: next, error: null };
  } catch {
    // Keep user's edits alive in memory even when browser storage quota fails or is blocked.
    inMemoryOverride = { workloads: next, error: null };
    cachedSnapshot = inMemoryOverride;
  }
  for (const listener of listeners) listener();
}

export function resetDraftCacheForTests(): void {
  cachedRaw = null;
  inMemoryOverride = null;
  cachedSnapshot = EMPTY_SNAPSHOT;
}

export function subscribeDraft(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === WORKLOAD_DRAFT_STORAGE_KEY) {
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
