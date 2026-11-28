
import { createClient } from "../../lib/supabase/client";

export const FINANCE_KEYS = [
  "transactions",
  "fixed-expenses",
  "monthly-budgets",
  "account-balances",
  "savings",
  "savings-goals",
  "fixed-deposits",
  "epf",
  "epf-opening-balances",
  "home-loan",
  "home-loan-repayments",
  "manual-assets-liabilities",
] as const;

export type FinanceData = Record<string, unknown>;

const supabase = createClient();

function readLocalFinanceData(): FinanceData {
  const data: FinanceData = {};

  for (const key of FINANCE_KEYS) {
    const raw = localStorage.getItem(key);

    if (raw !== null) {
      try {
        data[key] = JSON.parse(raw);
      } catch {
        console.error(`Unable to parse Finance data: ${key}`);
      }
    }
  }

  return data;
}

function writeLocalFinanceData(data: FinanceData) {
  for (const key of FINANCE_KEYS) {
    if (data[key] !== undefined) {
      localStorage.setItem(key, JSON.stringify(data[key]));
    }
  }
}

function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    return Object.keys(value as object).length === 0;
  }
  return false;
}

function mergeFinanceData(
  remote: FinanceData,
  local: FinanceData
): FinanceData {
  const merged: FinanceData = { ...remote };

  for (const key of FINANCE_KEYS) {
    const remoteValue = remote[key];
    const localValue = local[key];

    if (isEmpty(remoteValue)) {
      if (!isEmpty(localValue)) merged[key] = localValue;
      continue;
    }

    if (key === "account-balances") {
      const remoteBalances = (remoteValue || {}) as Record<string, number>;
      const localBalances = (localValue || {}) as Record<string, number>;

      const balances = { ...remoteBalances };

      for (const [account, amount] of Object.entries(localBalances)) {
        if (!balances[account] || balances[account] === 0) {
          balances[account] = amount;
        }
      }

      merged[key] = balances;
      continue;
    }

    if (Array.isArray(remoteValue) && Array.isArray(localValue)) {
      const combined = [...remoteValue];
      const seen = new Set(
        combined.map(item => JSON.stringify(item))
      );

      for (const item of localValue) {
        const signature = JSON.stringify(item);

        if (!seen.has(signature)) {
          combined.push(item);
          seen.add(signature);
        }
      }

      merged[key] = combined;
    }
  }

  return merged;
}

export async function loadFinanceWorkspaceData(): Promise<FinanceData> {
  const localData = readLocalFinanceData();

  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error("Please sign in before syncing Finance.");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", authData.user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (membershipError || !membership?.household_id) {
    throw new Error("Active household not found.");
  }

  const householdId = membership.household_id;

  const { data: existing, error: readError } = await supabase
    .from("finance_workspace_data")
    .select("data")
    .eq("household_id", householdId)
    .maybeSingle();

  if (readError) throw readError;

  // First device: initialise the shared workspace.
  if (!existing) {
    const { error: insertError } = await supabase
      .from("finance_workspace_data")
      .insert({
        household_id: householdId,
        data: localData,
        updated_by: authData.user.id,
      });

    if (insertError) throw insertError;

    writeLocalFinanceData(localData);
    return localData;
  }

  // Existing workspace: merge local records without replacing
  // non-empty remote values.
  const remoteData = (existing.data || {}) as FinanceData;
  const mergedData = mergeFinanceData(remoteData, localData);

  const { error: updateError } = await supabase
    .from("finance_workspace_data")
    .update({
      data: mergedData,
      updated_at: new Date().toISOString(),
      updated_by: authData.user.id,
    })
    .eq("household_id", householdId);

  if (updateError) throw updateError;

  writeLocalFinanceData(mergedData);

  return mergedData;
}

export async function saveFinanceWorkspaceData(
  data: FinanceData
): Promise<void> {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error("Please sign in before saving Finance.");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", authData.user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (membershipError || !membership?.household_id) {
    throw new Error("Active household not found.");
  }

  const { error } = await supabase
    .from("finance_workspace_data")
    .upsert(
      {
        household_id: membership.household_id,
        data,
        updated_at: new Date().toISOString(),
        updated_by: authData.user.id,
      },
      { onConflict: "household_id" }
    );

  if (error) throw error;

  writeLocalFinanceData(data);
}
