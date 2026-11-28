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
