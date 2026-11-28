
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
  if (typeof window === "undefined") return {};

  const data: FinanceWorkspaceData = {};

  Object.values(FINANCE_STORAGE_KEYS).forEach((key) => {
    data[key] = window.localStorage.getItem(key);
  });

  return data;
}

export function writeFinanceLocalData(
  data: FinanceWorkspaceData
): void {
  if (typeof window === "undefined") return;

  Object.values(FINANCE_STORAGE_KEYS).forEach((key) => {
    const value = data[key];

    if (value !== null && value !== undefined) {
      window.localStorage.setItem(key, value);
    }
  });
}

export function getFinanceDataForBackup(): FinanceWorkspaceData {
  return readFinanceLocalData();
}

export function restoreFinanceBackup(
  data: FinanceWorkspaceData
): void {
  writeFinanceLocalData(data);
}
