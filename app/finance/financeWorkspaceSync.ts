
export const FINANCE_STORAGE_KEYS = {
  transactions: "natyex-finance-transactions",
  fixedExpenses: "natyex-finance-fixed-expenses",
  budgets: "natyex-finance-monthly-budgets",
  balances: "natyex-finance-account-balances",
  savings: "natyex-finance-savings",
  goals: "natyex-finance-savings-goals",
  fixedDeposits: "natyex-finance-fixed-deposits",
  epf: "natyex-finance-epf",
  epfOpeningBalances: "natyex-finance-epf-opening-balances",
  homeLoan: "natyex-finance-home-loan",
  repayments: "natyex-finance-home-loan-repayments",
  manualPositions: "natyex-finance-manual-assets-liabilities",
} as const;

export type FinanceStorageKey =
  (typeof FINANCE_STORAGE_KEYS)[keyof typeof FINANCE_STORAGE_KEYS];

export type FinanceWorkspaceData = Record<string, string | null>;

export type FinanceDevice = "Laptop" | "iPhone";

export interface FinanceBackupSnapshot {
  app: "NATYEX";
  module: "Finance";
  version: 1;
  device: FinanceDevice;
  createdAt: string;
  data: FinanceWorkspaceData;
}

export interface FinanceMergeConflict {
  path: string;
  laptopValue: unknown;
  iphoneValue: unknown;
  proposedValue: unknown;
  reason: string;
}

export interface FinanceMergePreview {
  data: FinanceWorkspaceData;
  conflicts: FinanceMergeConflict[];
  summary: {
    keysCompared: number;
    keysWithData: number;
    conflictCount: number;
    unresolvedCount: number;
  };
}

const STORAGE_KEY_LIST = Object.values(FINANCE_STORAGE_KEYS);

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/**
 * Reads the 12 Finance localStorage values.
 * This function never changes localStorage.
 */
export function readFinanceLocalData(): FinanceWorkspaceData {
  if (!isBrowser()) return {};

  const data: FinanceWorkspaceData = {};

  STORAGE_KEY_LIST.forEach((key) => {
    data[key] = window.localStorage.getItem(key);
  });

  return data;
}

/**
 * Creates a device-labelled backup snapshot.
 */
export function createFinanceBackupSnapshot(
  device: FinanceDevice
): FinanceBackupSnapshot {
  return {
    app: "NATYEX",
    module: "Finance",
    version: 1,
    device,
    createdAt: new Date().toISOString(),
    data: readFinanceLocalData(),
  };
}

/**
 * Downloads the current device's Finance backup as JSON.
 */
export function downloadFinanceBackup(device: FinanceDevice): void {
  if (!isBrowser()) {
    throw new Error("Finance backup can only be downloaded in a browser.");
  }

  const snapshot = createFinanceBackupSnapshot(device);
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: "application/json",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `NATYEX-Finance-${device}-Backup-${snapshot.createdAt
    .replace(/[:.]/g, "-")}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

/**
 * Accepts either:
 * 1. A new FinanceBackupSnapshot.
 * 2. An older raw backup containing the 12 storage keys.
 */
export function parseFinanceBackup(
  input: string | unknown,
  expectedDevice?: FinanceDevice
): FinanceBackupSnapshot {
  let parsed: unknown;

  try {
    parsed = typeof input === "string" ? JSON.parse(input) : input;
  } catch {
    throw new Error("The selected backup is not valid JSON.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid Finance backup format.");
  }

  const candidate = parsed as Record<string, unknown>;

  const isSnapshot =
    candidate.app === "NATYEX" &&
    candidate.module === "Finance" &&
    candidate.version === 1 &&
    candidate.data !== null &&
    typeof candidate.data === "object" &&
    !Array.isArray(candidate.data);

  let device: FinanceDevice;
  let data: Record<string, unknown>;
  let createdAt: string;

  if (isSnapshot) {
    if (
      candidate.device !== "Laptop" &&
      candidate.device !== "iPhone"
    ) {
      throw new Error("Backup is missing a valid device label.");
    }

    device = candidate.device;
    data = candidate.data as Record<string, unknown>;
    createdAt =
      typeof candidate.createdAt === "string"
        ? candidate.createdAt
        : new Date().toISOString();
  } else {
    // Backward compatibility with the older raw JSON backup format.
    if (!expectedDevice) {
      throw new Error(
        "This is an older backup. Please specify whether it came from Laptop or iPhone."
      );
    }

    device = expectedDevice;
    data = candidate;
    createdAt = new Date().toISOString();
  }

  if (expectedDevice && device !== expectedDevice) {
    throw new Error(
      `This backup is labelled ${device}, but ${expectedDevice} was expected.`
    );
  }

  const normalizedData: FinanceWorkspaceData = {};

  for (const key of STORAGE_KEY_LIST) {
    const value = data[key];

    if (value === null || value === undefined) {
      normalizedData[key] = null;
    } else if (typeof value === "string") {
      normalizedData[key] = value;
    } else {
      // Older exports may contain JSON values rather than JSON strings.
      normalizedData[key] = JSON.stringify(value);
    }
  }

  return {
    app: "NATYEX",
    module: "Finance",
    version: 1,
    device,
    createdAt,
    data: normalizedData,
  };
}

function isPlainObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function hasRecordId(
  value: unknown
): value is Record<string, unknown> & { id: string | number } {
  return (
    isPlainObject(value) &&
    (typeof value.id === "string" || typeof value.id === "number")
  );
}

function valuesEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function addConflict(
  conflicts: FinanceMergeConflict[],
  path: string,
  laptopValue: unknown,
  iphoneValue: unknown,
  reason: string
): unknown {
  // Laptop is only the provisional value.
  // The conflict remains visible and must be reviewed before syncing.
  const proposedValue = laptopValue;

  conflicts.push({
    path,
    laptopValue,
    iphoneValue,
    proposedValue,
    reason,
  });

  return proposedValue;
}

/**
 * Merges two parsed values without silently discarding either device's
 * unique records.
 *
 * Arrays with record IDs are merged by ID.
 * Objects are merged field by field.
 * Different values at the same field are recorded as conflicts.
 *
 * Laptop is used as a provisional value for conflicting fields only.
 * It is NOT treated as an automatically approved final value.
 */
function mergeValues(
  laptopValue: unknown,
  iphoneValue: unknown,
  path: string,
  conflicts: FinanceMergeConflict[]
): unknown {
  if (valuesEqual(laptopValue, iphoneValue)) {
    return laptopValue;
  }

  if (laptopValue === undefined) return iphoneValue;
  if (iphoneValue === undefined) return laptopValue;

  if (Array.isArray(laptopValue) && Array.isArray(iphoneValue)) {
    const laptopHasIds = laptopValue.every(hasRecordId);
    const iphoneHasIds = iphoneValue.every(hasRecordId);

    if (laptopHasIds && iphoneHasIds) {
      const result: unknown[] = [];
      const iphoneById = new Map<string, unknown>();

      iphoneValue.forEach((item) => {
        const id = String((item as { id: string | number }).id);
        iphoneById.set(id, item);
      });

      const laptopIds = new Set<string>();

      laptopValue.forEach((laptopItem) => {
        const id = String(
          (laptopItem as { id: string | number }).id
        );

        laptopIds.add(id);

        if (iphoneById.has(id)) {
          result.push(
            mergeValues(
              laptopItem,
              iphoneById.get(id),
              `${path}[id=${id}]`,
              conflicts
            )
          );
        } else {
          result.push(laptopItem);
        }
      });

      iphoneValue.forEach((iphoneItem) => {
        const id = String(
          (iphoneItem as { id: string | number }).id
        );

        if (!laptopIds.has(id)) {
          result.push(iphoneItem);
        }
      });

      return result;
    }

    // For arrays without IDs, retain unique values from both devices.
    // Deletions cannot be inferred safely from these arrays.
    const result = [...laptopValue];

    iphoneValue.forEach((item) => {
      if (!result.some((existing) => valuesEqual(existing, item))) {
        result.push(item);
      }
    });

    return result;
  }

  if (isPlainObject(laptopValue) && isPlainObject(iphoneValue)) {
    const result: Record<string, unknown> = {};
    const allKeys = new Set([
      ...Object.keys(laptopValue),
      ...Object.keys(iphoneValue),
    ]);

    allKeys.forEach((key) => {
      result[key] = mergeValues(
        laptopValue[key],
        iphoneValue[key],
        path ? `${path}.${key}` : key,
        conflicts
      );
    });

    return result;
  }

  return addConflict(
    conflicts,
    path,
    laptopValue,
    iphoneValue,
    "The same field has different values on Laptop and iPhone."
  );
}

/**
 * Produces a dry-run merge preview.
 *
 * No localStorage or Supabase data is changed.
 */
export function mergeFinanceSnapshots(
  laptopSnapshot: FinanceBackupSnapshot,
  iphoneSnapshot: FinanceBackupSnapshot
): FinanceMergePreview {
  if (laptopSnapshot.device !== "Laptop") {
    throw new Error("The first backup must be the Laptop backup.");
  }

  if (iphoneSnapshot.device !== "iPhone") {
    throw new Error("The second backup must be the iPhone backup.");
  }

  const conflicts: FinanceMergeConflict[] = [];
  const mergedData: FinanceWorkspaceData = {};

  STORAGE_KEY_LIST.forEach((key) => {
    const laptopRaw = laptopSnapshot.data[key] ?? null;
    const iphoneRaw = iphoneSnapshot.data[key] ?? null;

    if (laptopRaw === null && iphoneRaw === null) {
      mergedData[key] = null;
      return;
    }

    if (laptopRaw === null) {
      mergedData[key] = iphoneRaw;
      return;
    }

    if (iphoneRaw === null) {
      mergedData[key] = laptopRaw;
      return;
    }

    let laptopParsed: unknown;
    let iphoneParsed: unknown;

    try {
      laptopParsed = JSON.parse(laptopRaw);
    } catch {
      conflicts.push({
        path: key,
        laptopValue: laptopRaw,
        iphoneValue: iphoneRaw,
        proposedValue: laptopRaw,
        reason: "Laptop data is not valid JSON.",
      });

      mergedData[key] = laptopRaw;
      return;
    }

    try {
      iphoneParsed = JSON.parse(iphoneRaw);
    } catch {
      conflicts.push({
        path: key,
        laptopValue: laptopRaw,
        iphoneValue: iphoneRaw,
        proposedValue: laptopRaw,
        reason: "iPhone data is not valid JSON.",
      });

      mergedData[key] = laptopRaw;
      return;
    }

    const merged = mergeValues(
      laptopParsed,
      iphoneParsed,
      key,
      conflicts
    );

    mergedData[key] = JSON.stringify(merged);
  });

  const keysWithData = STORAGE_KEY_LIST.filter(
    (key) => mergedData[key] !== null
  ).length;

  return {
    data: mergedData,
    conflicts,
    summary: {
      keysCompared: STORAGE_KEY_LIST.length,
      keysWithData,
      conflictCount: conflicts.length,
      unresolvedCount: conflicts.length,
    },
  };
}

/**
 * Returns a backup object for exporting or storing elsewhere.
 */
export function getFinanceDataForBackup(): FinanceWorkspaceData {
  return readFinanceLocalData();
}

/**
 * Writes non-null values only.
 *
 * By default, missing/null values do NOT delete existing local data.
 * This is intentionally conservative.
 */
export function writeFinanceLocalData(
  data: FinanceWorkspaceData,
  options?: {
    removeNullValues?: boolean;
  }
): void {
  if (!isBrowser()) return;

  STORAGE_KEY_LIST.forEach((key) => {
    const value = data[key];

    if (value === null || value === undefined) {
      if (options?.removeNullValues === true) {
        window.localStorage.removeItem(key);
      }

      return;
    }

    window.localStorage.setItem(key, value);
  });
}

/**
 * Restores a backup without deleting keys absent from that backup.
 */
export function restoreFinanceBackup(
  data: FinanceWorkspaceData
): void {
  writeFinanceLocalData(data);
}

/**
 * Applies a reviewed merge to localStorage.
 *
 * This is deliberately a separate explicit function.
 * Do not call it before both device backups have been preserved
 * and the merge preview has been reviewed.
 */
export function applyReviewedFinanceMerge(
  preview: FinanceMergePreview,
  confirmation: {
    backupsPreserved: boolean;
    conflictsReviewed: boolean;
  }
): void {
  if (!confirmation.backupsPreserved) {
    throw new Error(
      "Both original device backups must be preserved before applying a merge."
    );
  }

  if (!confirmation.conflictsReviewed) {
    throw new Error(
      "Please review all merge conflicts before applying the merge."
    );
  }

  if (preview.summary.unresolvedCount > 0) {
    throw new Error(
      "There are unresolved conflicts. Resolve them before applying the merge."
    );
  }

  writeFinanceLocalData(preview.data);
}
