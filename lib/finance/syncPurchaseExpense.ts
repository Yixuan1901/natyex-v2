import type { SupabaseClient } from "@supabase/supabase-js";

export const FINANCE_ACCOUNTS = [
  "PBB (Fer)", "CIMB (Fer)", "PBB (YX)", "HLB (YX)", "Maybank (YX)",
  "RHB (YX)", "HLB (Dad)", "TNG Wallet (Fer)", "TNG Wallet (YX)",
  "BigPay", "Versa", "Cash",
] as const;

type PurchaseExpenseInput = {
  householdId: string;
  amount: number;
  category: string;
  account: string;
  date: string;
  remark: string;
};

export async function syncPurchaseExpense(
  supabase: SupabaseClient,
  input: PurchaseExpenseInput,
): Promise<void> {
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) return;
  if (!FINANCE_ACCOUNTS.includes(input.account as (typeof FINANCE_ACCOUNTS)[number])) {
    throw new Error("Please select a valid Finance account for this purchase.");
  }

  const { data: workspace, error: readError } = await supabase
    .from("finance_workspace_data")
    .select("data")
    .eq("household_id", input.householdId)
    .maybeSingle();

  if (readError) throw readError;
  if (!workspace?.data || typeof workspace.data !== "object") {
    throw new Error("Finance shared data is not set up yet. Open Finance and complete its shared-data setup before syncing purchases.");
  }

  const data = { ...(workspace.data as Record<string, string | null>) };
  const transactionKey = "natyex-finance-transactions";
  const balanceKey = "natyex-finance-account-balances";
  const transactions = data[transactionKey] ? JSON.parse(data[transactionKey] as string) : [];
  const balances = data[balanceKey] ? JSON.parse(data[balanceKey] as string) : {};
  const paidBy = input.account.includes("(Fer)") ? "Fer" : input.account.includes("(YX)") ? "Yi Xuan" : "Yi Xuan";
  const transactionId = Math.max(Date.now(), ...transactions.map((item: { id?: number }) => Number(item.id) || 0)) + 1;

  transactions.unshift({
    id: transactionId,
    date: input.date,
    type: "Expense",
    amount,
    category: input.category,
    paidBy,
    belongsTo: "NATYEX",
    account: input.account,
    remark: input.remark,
    source: "purchase-sync",
  });
  balances[input.account] = (Number(balances[input.account]) || 0) - amount;
  data[transactionKey] = JSON.stringify(transactions);
  data[balanceKey] = JSON.stringify(balances);

  const { error: updateError } = await supabase
    .from("finance_workspace_data")
    .update({ data, updated_at: new Date().toISOString() })
    .eq("household_id", input.householdId);
  if (updateError) throw updateError;
}

type ResaleIncomeInput = {
  householdId: string;
  itemId: string;
  modelName: string;
  amount: number | null;
  account: string;
  date: string | null;
  sold: boolean;
};

export async function syncHotWheelsResaleIncome(
  supabase: SupabaseClient,
  input: ResaleIncomeInput,
): Promise<void> {
  const source = `hot-wheels-resale:${input.itemId}`;
  const { data: workspace, error: readError } = await supabase
    .from("finance_workspace_data")
    .select("data")
    .eq("household_id", input.householdId)
    .maybeSingle();

  if (readError) throw readError;
  if (!workspace?.data || typeof workspace.data !== "object") {
    throw new Error("Finance shared data is not set up yet. Open Finance once before syncing Hot Wheels sales.");
  }

  const data = { ...(workspace.data as Record<string, unknown>) };
  const transactionKey = "natyex-finance-transactions";
  const balanceKey = "natyex-finance-account-balances";
  const transactions = data[transactionKey] ? JSON.parse(String(data[transactionKey])) : [];
  const balances = data[balanceKey] ? JSON.parse(String(data[balanceKey])) : {};
  const existingIndex = transactions.findIndex((item: { source?: string }) => item.source === source);
  const existing = existingIndex >= 0 ? transactions[existingIndex] : null;

  if (existing) {
    balances[existing.account] = (Number(balances[existing.account]) || 0) - Number(existing.amount || 0);
    transactions.splice(existingIndex, 1);
  }

  if (input.sold) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Please enter a valid Hot Wheels selling price.");
    }
    if (!FINANCE_ACCOUNTS.includes(input.account as (typeof FINANCE_ACCOUNTS)[number])) {
      throw new Error("Please choose the Finance account that received this Hot Wheels sale.");
    }

    const paidBy = input.account.includes("(Fer)") ? "Fer" : input.account.includes("(YX)") ? "Yi Xuan" : "Yi Xuan";
    const transactionId = Math.max(Date.now(), ...transactions.map((item: { id?: number }) => Number(item.id) || 0)) + 1;
    transactions.unshift({
      id: transactionId,
      date: input.date || new Date().toISOString().slice(0, 10),
      type: "Income",
      amount,
      category: "Hot Wheels Resale",
      paidBy,
      belongsTo: "NATYEX",
      account: input.account,
      remark: `Hot Wheels sold: ${input.modelName}`,
      source,
    });
    balances[input.account] = (Number(balances[input.account]) || 0) + amount;
  }

  data[transactionKey] = JSON.stringify(transactions);
  data[balanceKey] = JSON.stringify(balances);
  const { error: updateError } = await supabase
    .from("finance_workspace_data")
    .update({ data, updated_at: new Date().toISOString() })
    .eq("household_id", input.householdId);
  if (updateError) throw updateError;
}
