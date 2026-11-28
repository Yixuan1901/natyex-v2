
import { createClient } from "../../utils/supabase/client";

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

export type FinanceWorkspaceData = Record<string, string | null>;

export function readFinanceLocalData(): FinanceWorkspaceData {
  const result: FinanceWorkspaceData = {};

  for (const key of Object.values(FINANCE_STORAGE_KEYS)) {
    result[key] = localStorage.getItem(key);
  }

  return result;
}

export function writeFinanceLocalData(
  data: FinanceWorkspaceData
): void {
  for (const key of Object.values(FINANCE_STORAGE_KEYS)) {
    const value = data[key];

    if (value !== null && value !== undefined) {
      localStorage.setItem(key, value);
    }
  }
}

export function getFinanceDataForBackup(): FinanceWorkspaceData {
  return readFinanceLocalData();
}

export function restoreFinanceBackup(
  data: FinanceWorkspaceData
): void {
  writeFinanceLocalData(data);
}

export function getSupabaseClient() {
  return createClient();
}
