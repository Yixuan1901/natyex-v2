
export type FinanceDevice = "Laptop" | "iPhone";

export const FINANCE_STORAGE_KEYS = [
  "natyex-finance-transactions",
  "natyex-finance-fixed-expenses",
  "natyex-finance-monthly-budgets",
  "natyex-finance-account-balances",
  "natyex-finance-savings",
  "natyex-finance-savings-goals",
  "natyex-finance-fixed-deposits",
  "natyex-finance-epf",
  "natyex-finance-epf-opening-balances",
  "natyex-finance-home-loan",
  "natyex-finance-home-loan-repayments",
  "natyex-finance-manual-assets-liabilities",
] as const;

export type FinanceStorageKey = (typeof FINANCE_STORAGE_KEYS)[number];

export type FinanceWorkspaceData = Record<string, string | null>;

export type FinanceBackupSnapshot = {
  app: "NATYEX";
  module: "Finance";
  version: 1;
  device: FinanceDevice;
  createdAt: string;
  data: FinanceWorkspaceData;
};

export type FinanceMergeConflict = {
  path: string;
  laptopValue: unknown;
  iphoneValue: unknown;
  proposedValue: unknown;
  reason: string;
};

export type FinanceMergePreview = {
  data: FinanceWorkspaceData;
  conflicts: FinanceMergeConflict[];
  summary: {
    keysCompared: number;
    keysWithData: number;
    conflictCount: number;
    unresolvedCount: number;
  };
};

type FinanceLegacyBackup = {
  format: "NATYEX_FINANCE_BACKUP";
  version: number;
  exportedAt?: string;
  data: Record<string, unknown>;
};

type MergeResult = {
  value: unknown;
  conflicts: FinanceMergeConflict[];
};

const isBrowser = () => typeof window !== "undefined";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }

  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();

    return `{${keys
      .map(
        (key) =>
          `${JSON.stringify(key)}:${stableStringify(value[key])}`,
      )
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

function valuesEqual(a: unknown, b: unknown): boolean {
  return stableStringify(a) === stableStringify(b);
}

/**
 * Values considered empty/default during merging.
 *
 * This allows populated values from one device to be retained
 * when the other device still contains an untouched default.
 */
function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;

  if (typeof value === "string") {
    return value.trim() === "";
  }

  if (typeof value === "number") {
    return value === 0;
  }

  if (typeof value === "boolean") {
    return value === false;
  }

  if (Array.isArray(value)) {
    return value.length === 0;
  }

  if (isPlainObject(value)) {
    return Object.keys(value).length === 0;
  }

  return false;
}

function parseStoredValue(value: string | null): unknown {
  if (value === null || value === "") return null;

  return safeJsonParse(value);
}

function serializeStoredValue(value: unknown): string {
  return JSON.stringify(value);
}

/**
 * A storage key is considered populated when it contains
 * a non-empty array or an object with stored properties.
 *
 * Objects containing zero values are still counted because
 * account balances and EPF opening balances may legitimately be zero.
 */
function hasStoredData(value: string | null): boolean {
  if (value === null || value.trim() === "") return false;

  const parsed = safeJsonParse(value);

  if (parsed === null || parsed === undefined) return false;

  if (Array.isArray(parsed)) {
    return parsed.length > 0;
  }

  if (isPlainObject(parsed)) {
    return Object.keys(parsed).length > 0;
  }

  if (typeof parsed === "string") {
    return parsed.trim() !== "";
  }

  return true;
}

function normalizeBackupData(
  rawData: Record<string, unknown>,
): FinanceWorkspaceData {
  const normalized: FinanceWorkspaceData = {};

  for (const key of FINANCE_STORAGE_KEYS) {
    if (!(key in rawData)) {
      normalized[key] = null;
      continue;
    }

    const rawValue = rawData[key];

    if (rawValue === null || rawValue === undefined) {
      normalized[key] = null;
      continue;
    }

    if (typeof rawValue === "string") {
      try {
        // The original NATYEX backup stores each localStorage
        // value as a JSON string. Validate and normalize it.
        const parsed = JSON.parse(rawValue);
        normalized[key] = JSON.stringify(parsed);
      } catch {
        throw new Error(
          `Invalid stored JSON for Finance key: ${key}`,
        );
      }

      continue;
    }

    // Also support snapshots where values are already objects
    // or arrays instead of JSON strings.
    normalized[key] = JSON.stringify(rawValue);
  }

  return normalized;
}

/**
 * Reads the current browser's Finance localStorage.
 * This function does not write or modify any data.
 */
export function readFinanceLocalData(): FinanceWorkspaceData {
  const result: FinanceWorkspaceData = {};

  for (const key of FINANCE_STORAGE_KEYS) {
    result[key] = null;
  }

  if (!isBrowser()) return result;

  for (const key of FINANCE_STORAGE_KEYS) {
    try {
      result[key] = window.localStorage.getItem(key);
    } catch {
      result[key] = null;
    }
  }

  return result;
}

export function createFinanceBackupSnapshot(
  device: FinanceDevice,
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
 * Downloads a backup of the current device's Finance data.
 * No data is changed.
 */
export function downloadFinanceBackup(
  device: FinanceDevice,
): void {
  if (!isBrowser()) {
    throw new Error("Backup download is only available in a browser.");
  }

  const snapshot = createFinanceBackupSnapshot(device);

  const blob = new Blob(
    [JSON.stringify(snapshot, null, 2)],
    { type: "application/json" },
  );

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = `NATYEX-Finance-${device}-Backup-${new Date()
    .toISOString()
    .replace(/[:.]/g, "-")}.json`;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

/**
 * Accepts:
 * 1. New NATYEX Finance snapshots.
 * 2. Original NATYEX_FINANCE_BACKUP version 1 files.
 * 3. Legacy raw Finance data objects.
 *
 * Original backups do not contain a device field.
 * The import panel therefore supplies expectedDevice.
 */
export function parseFinanceBackup(
  input: string | unknown,
  expectedDevice?: FinanceDevice,
): FinanceBackupSnapshot {
  let parsed: unknown;

  try {
    parsed = typeof input === "string" ? JSON.parse(input) : input;
  } catch {
    throw new Error("The selected backup is not valid JSON.");
  }

  if (!isPlainObject(parsed)) {
    throw new Error("The selected file is not a valid Finance backup.");
  }

  let device: FinanceDevice;
  let createdAt = new Date().toISOString();
  let rawData: Record<string, unknown>;

  // New snapshot format.
  if (
    parsed.app === "NATYEX" &&
    parsed.module === "Finance" &&
    parsed.version === 1
  ) {
    if (parsed.device !== "Laptop" && parsed.device !== "iPhone") {
      throw new Error("The backup has an invalid device label.");
    }

    device = parsed.device;

    if (
      expectedDevice &&
      expectedDevice !== device
    ) {
      throw new Error(
        `This backup is labelled ${device}, but it was imported into the ${expectedDevice} section.`,
      );
    }

    if (!isPlainObject(parsed.data)) {
      throw new Error("The backup does not contain valid Finance data.");
    }

    rawData = parsed.data;

    if (typeof parsed.createdAt === "string") {
      createdAt = parsed.createdAt;
    }
  }
  // Original NATYEX backup format.
  else if (
    parsed.format === "NATYEX_FINANCE_BACKUP" &&
    typeof parsed.version === "number"
  ) {
    if (!expectedDevice) {
      throw new Error(
        "Please import this original backup into the correct device section: Laptop or iPhone.",
      );
    }

    if (!isPlainObject(parsed.data)) {
      throw new Error("The backup does not contain valid Finance data.");
    }

    device = expectedDevice;
    rawData = parsed.data;

    if (typeof parsed.exportedAt === "string") {
      createdAt = parsed.exportedAt;
    }
  }
  // Legacy raw data object.
  else if (
    FINANCE_STORAGE_KEYS.some((key) => key in parsed)
  ) {
    if (!expectedDevice) {
      throw new Error(
        "Please select the device this backup belongs to.",
      );
    }

    device = expectedDevice;
    rawData = parsed;
  } else {
    throw new Error(
      "Unrecognized Finance backup format. Please select a NATYEX Finance backup JSON file.",
    );
  }

  const data = normalizeBackupData(rawData);

  return {
    app: "NATYEX",
    module: "Finance",
    version: 1,
    device,
    createdAt,
    data,
  };
}

function getRecordId(value: unknown): string | null {
  if (!isPlainObject(value)) return null;

  const id = value.id;

  if (typeof id === "string" || typeof id === "number") {
    return String(id);
  }

  return null;
}

function mergeArray(
  laptopValue: unknown[],
  iphoneValue: unknown[],
  path: string,
): MergeResult {
  const conflicts: FinanceMergeConflict[] = [];

  const laptopHasIds = laptopValue.every(
    (item) => getRecordId(item) !== null,
  );

  const iphoneHasIds = iphoneValue.every(
    (item) => getRecordId(item) !== null,
  );

  if (
    laptopValue.length > 0 &&
    iphoneValue.length > 0 &&
    laptopHasIds &&
    iphoneHasIds
  ) {
    const merged = laptopValue.map((item) => ({ ...item }));
    const laptopIndex = new Map<string, number>();

    merged.forEach((item, index) => {
      const id = getRecordId(item);

      if (id !== null) {
        laptopIndex.set(id, index);
      }
    });

    for (const iphoneItem of iphoneValue) {
      const id = getRecordId(iphoneItem);

      if (id === null) {
        merged.push(iphoneItem);
        continue;
      }

      const existingIndex = laptopIndex.get(id);

      if (existingIndex === undefined) {
        laptopIndex.set(id, merged.length);
        merged.push(iphoneItem);
        continue;
      }

      const result = mergeNode(
        merged[existingIndex],
        iphoneItem,
        `${path}[id=${id}]`,
      );

      merged[existingIndex] = result.value;
      conflicts.push(...result.conflicts);
    }

    return {
      value: merged,
      conflicts,
    };
  }

  // For arrays without IDs, preserve both sides and remove
  // exact duplicates. No record is discarded merely because
  // it lacks an ID.
  const merged = [...laptopValue];

  for (const item of iphoneValue) {
    const exists = merged.some((existing) =>
      valuesEqual(existing, item),
    );

    if (!exists) {
      merged.push(item);
    }
  }

  return {
    value: merged,
    conflicts,
  };
}

function mergeNode(
  laptopValue: unknown,
  iphoneValue: unknown,
  path: string,
): MergeResult {
  if (valuesEqual(laptopValue, iphoneValue)) {
    return {
      value: laptopValue,
      conflicts: [],
    };
  }

  // If one side is empty/default, keep the populated value.
  if (isEmptyValue(laptopValue)) {
    return {
      value: iphoneValue,
      conflicts: [],
    };
  }

  if (isEmptyValue(iphoneValue)) {
    return {
      value: laptopValue,
      conflicts: [],
    };
  }

  if (
    Array.isArray(laptopValue) &&
    Array.isArray(iphoneValue)
  ) {
    return mergeArray(laptopValue, iphoneValue, path);
  }

  if (
    isPlainObject(laptopValue) &&
    isPlainObject(iphoneValue)
  ) {
    const merged: Record<string, unknown> = {};
    const conflicts: FinanceMergeConflict[] = [];

    const allKeys = new Set([
      ...Object.keys(laptopValue),
      ...Object.keys(iphoneValue),
    ]);

    for (const key of allKeys) {
      const hasLaptop = Object.prototype.hasOwnProperty.call(
        laptopValue,
        key,
      );

      const hasIphone = Object.prototype.hasOwnProperty.call(
        iphoneValue,
        key,
      );

      const childPath = path ? `${path}.${key}` : key;

      if (!hasLaptop) {
        merged[key] = iphoneValue[key];
        continue;
      }

      if (!hasIphone) {
        merged[key] = laptopValue[key];
        continue;
      }

      const result = mergeNode(
        laptopValue[key],
        iphoneValue[key],
        childPath,
      );

      merged[key] = result.value;
      conflicts.push(...result.conflicts);
    }

    return {
      value: merged,
      conflicts,
    };
  }

  // Both sides contain different populated values.
  // Keep Laptop as the provisional value and require review.
  return {
    value: laptopValue,
    conflicts: [
      {
        path,
        laptopValue,
        iphoneValue,
        proposedValue: laptopValue,
        reason:
          "Both devices contain different populated values. Laptop is kept as the provisional value pending review.",
      },
    ],
  };
}

/**
 * Creates a merge preview only.
 *
 * This function does not write to localStorage or Supabase.
 */
export function mergeFinanceSnapshots(
  laptopSnapshot: FinanceBackupSnapshot,
  iphoneSnapshot: FinanceBackupSnapshot,
): FinanceMergePreview {
  if (laptopSnapshot.device !== "Laptop") {
    throw new Error(
      "The first backup must be labelled Laptop.",
    );
  }

  if (iphoneSnapshot.device !== "iPhone") {
    throw new Error(
      "The second backup must be labelled iPhone.",
    );
  }

  const mergedData: FinanceWorkspaceData = {};
  const conflicts: FinanceMergeConflict[] = [];

  let keysWithData = 0;

  for (const key of FINANCE_STORAGE_KEYS) {
    const laptopRaw = laptopSnapshot.data[key] ?? null;
    const iphoneRaw = iphoneSnapshot.data[key] ?? null;

    if (
      hasStoredData(laptopRaw) ||
      hasStoredData(iphoneRaw)
    ) {
      keysWithData += 1;
    }

    const laptopValue = parseStoredValue(laptopRaw);
    const iphoneValue = parseStoredValue(iphoneRaw);

    const result = mergeNode(
      laptopValue,
      iphoneValue,
      key,
    );

    mergedData[key] =
      result.value === null || result.value === undefined
        ? null
        : serializeStoredValue(result.value);

    conflicts.push(...result.conflicts);
  }

  return {
    data: mergedData,
    conflicts,
    summary: {
      keysCompared: FINANCE_STORAGE_KEYS.length,
      keysWithData,
      conflictCount: conflicts.length,
      unresolvedCount: conflicts.length,
    },
  };
}

/**
 * Returns the current browser Finance data for backup.
 */
export function getFinanceDataForBackup(): FinanceWorkspaceData {
  return readFinanceLocalData();
}

export type FinanceWriteOptions = {
  /**
   * Default false.
   * Missing/null keys are left untouched unless explicitly enabled.
   */
  removeMissing?: boolean;
};

/**
 * Explicit localStorage writer.
 *
 * This function is NOT called by backup import or merge preview.
 */
export function writeFinanceLocalData(
  data: FinanceWorkspaceData,
  options: FinanceWriteOptions = {},
): void {
  if (!isBrowser()) {
    throw new Error("Finance data can only be written in a browser.");
  }

  for (const key of FINANCE_STORAGE_KEYS) {
    const value = data[key];

    if (value === null || value === undefined) {
      if (options.removeMissing === true) {
        window.localStorage.removeItem(key);
      }

      continue;
    }

    window.localStorage.setItem(key, value);
  }
}

/**
 * Explicitly restores a supplied backup into the current browser.
 * This function writes localStorage and must only be used after
 * the user has intentionally chosen to restore.
 */
export function restoreFinanceBackup(
  backup:
    | FinanceBackupSnapshot
    | FinanceWorkspaceData,
): void {
  const data =
    "data" in backup
      ? backup.data
      : backup;

  writeFinanceLocalData(data);
}

export type FinanceMergeConfirmation = {
  backupsPreserved: boolean;
  conflictsReviewed: boolean;
};

/**
 * Applies a reviewed merge to localStorage only when:
 * - both original backups have been preserved;
 * - conflicts have been reviewed;
 * - no unresolved conflicts remain.
 *
 * This function does not write to Supabase.
 */
export function applyReviewedFinanceMerge(
  preview: FinanceMergePreview,
  confirmation: FinanceMergeConfirmation,
): boolean {
  if (!confirmation.backupsPreserved) {
    throw new Error(
      "Please preserve both original device backups before applying the merge.",
    );
  }

  if (!confirmation.conflictsReviewed) {
    throw new Error(
      "Please review the merge conflicts before applying the merge.",
    );
  }

  if (preview.summary.unresolvedCount > 0) {
    throw new Error(
      `There are still ${preview.summary.unresolvedCount} unresolved conflicts. The merge cannot be applied.`,
    );
  }

  writeFinanceLocalData(preview.data);

  return true;
}
