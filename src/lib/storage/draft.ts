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

let cachedRaw: string | null = null;
let cachedSnapshot: DraftSnapshot = EMPTY_SNAPSHOT;

export function getServerDraftSnapshot(): DraftSnapshot {
  return EMPTY_SNAPSHOT;
}

export function readDraftSnapshot(): DraftSnapshot {
  if (typeof window === "undefined") return EMPTY_SNAPSHOT;
  try {
    const raw = window.localStorage.getItem(WORKLOAD_DRAFT_STORAGE_KEY);
    if (raw === cachedRaw) return cachedSnapshot;
    cachedRaw = raw;

    if (!raw) {
      cachedSnapshot = EMPTY_SNAPSHOT;
      return cachedSnapshot;
    }

    if (raw.length > 250_000) {
      cachedSnapshot = {
        workloads: EMPTY_DRAFT,
        error:
          "Saved browser draft exceeded the safe size limit and could not be loaded. Please reset or re-enter your workloads.",
      };
      return cachedSnapshot;
    }

    const parsedJson: unknown = JSON.parse(raw);
    if (Array.isArray(parsedJson) && parsedJson.length === 0) {
      cachedSnapshot = EMPTY_SNAPSHOT;
      return cachedSnapshot;
    }

    const validated = workloadListSchema.safeParse(parsedJson);
    if (!validated.success) {
      cachedSnapshot = {
        workloads: EMPTY_DRAFT,
        error:
          "Saved browser draft contained invalid entries and was skipped safely. Return to the Workload Analyzer to update your lines.",
      };
      return cachedSnapshot;
    }

    cachedSnapshot = { workloads: validated.data, error: null };
    return cachedSnapshot;
  } catch {
    // Keep cachedRaw aligned with the failing raw value so useSyncExternalStore returns a stable snapshot.
    cachedSnapshot = {
      workloads: EMPTY_DRAFT,
      error:
        "Saved browser draft could not be parsed (corrupted JSON). Return to the Workload Analyzer to start fresh.",
    };
    return cachedSnapshot;
  }
}

export function writeDraftWorkloads(next: WorkloadLineInput[]): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(WORKLOAD_DRAFT_STORAGE_KEY, serialized);
    cachedRaw = serialized;
  } catch {
    cachedRaw = null;
  }
  cachedSnapshot = { workloads: next, error: null };
  for (const listener of listeners) listener();
}

export function subscribeDraft(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === WORKLOAD_DRAFT_STORAGE_KEY) {
      cachedRaw = null;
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
