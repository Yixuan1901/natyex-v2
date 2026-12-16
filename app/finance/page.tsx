"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createClient } from "../../lib/supabase/client";

type FinanceView = "Yi Xuan" | "Fer" | "NATYEX";
type TransactionType = "Income" | "Expense" | "Transfer";
type MainTab = "Overview" | "Transactions" | "Monthly Budget & Reports" | "Savings" | "EPF Savings" | "Home Loan" | "Assets & Liabilities";
type BudgetTab = "Monthly Budget" | "Monthly Expenses" | "Monthly Reports";
type TransactionTab = "Transaction History" | "Monthly Fixed Expenses";
type AccountTab = "Savings" | "Savings Goals" | "Fixed Deposit";
type EditModal = "balance" | "budget" | "savings" | "goal" | "fd" | "epf" | "loan" | "repayment" | "asset" | null;
type ManualPosition = { id: number; type: "Asset" | "Liability"; name: string; category: string; value: number; owner: FinanceView; remark: string };
type Receivable = { id: number; person: string; date: string; amount: number; received: number; owner: FinanceView; remark: string };

type Transaction = {
  id: number; date: string; type: TransactionType; amount: number; category: string;
  paidBy: string; belongsTo: FinanceView; account: string; fromAccount?: string;
  toAccount?: string; remark: string; fixedItemId?: string; mbtsPaymentId?: string;
};
type FixedExpense = { id: string; name: string; category: string; amount: string; account: string };
type BudgetEntry = { id: number; month: string; category: string; amount: number };
type SavingsEntry = { id: number; date: string; owner: FinanceView; account: string; amount: number; remark: string };
type SavingsGoal = { id: number; name: string; target: number; saved: number; deadline: string; remark: string };
type FixedDeposit = { id: number; bank: string; principal: number; startDate: string; maturityDate: string; rate: number; remark: string };
type EPFEntry = {
  id: number;
  date: string;
  member: "Yi Xuan" | "Fer";
  totalContribution: number;
  adjustmentMode: "rate" | "amount";
  adjustmentValue: number;
  adjustmentAmount: number;
  balanceAfterRecord: number;
  legacySnapshot?: boolean;
  remark: string;
};
type HomeLoan = {
  bank: string;
  loanStartDate: string;
  originalAmount: number;
  interestRate: number;
  monthlyRepayment: number;
  currentBalance: number;
  balanceDate: string;
  extraMonthlyPayment: number;
  remark: string;
};
type Repayment = {
  id: number;
  date: string;
  amount: number;
  extraPayment: number;
  balanceAfterPayment: number | null;
  principal: number;
  interest: number;
  remark: string;
};

const STORAGE = {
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
  receivables: "natyex-finance-money-owed-to-us",
};

const mainTabs: MainTab[] = ["Overview", "Transactions", "Monthly Budget & Reports", "Savings", "EPF Savings", "Home Loan", "Assets & Liabilities"];
const budgetTabs: BudgetTab[] = ["Monthly Budget", "Monthly Expenses", "Monthly Reports"];
const transactionTabs: TransactionTab[] = ["Transaction History", "Monthly Fixed Expenses"];
const accountTabs: AccountTab[] = ["Savings", "Savings Goals", "Fixed Deposit"];

const accounts = [
  "PBB (Fer)", "CIMB (Fer)", "PBB (YX)", "HLB (YX)", "Maybank (YX)",
  "RHB (YX)", "HLB (Dad)", "TNG Wallet (Fer)", "TNG Wallet (YX)",
  "BigPay", "Versa", "Shopee (YX)", "Cash",
];
const bankAccounts = ["PBB (YX)", "HLB (YX)", "Maybank (YX)", "RHB (YX)", "HLB (Dad)", "PBB (Fer)", "CIMB (Fer)"];
const walletAccounts = accounts.filter((name) => !bankAccounts.includes(name));
const expenseCategories = ["Electricity", "Water", "Indahwater", "Food", "Groceries", "Transport", "Entertainment", "Education", "Offering", "To Claim", "Others"];

const defaultFixedExpenses: FixedExpense[] = [
  { id: "house-loan", name: "House Loan", category: "Others", amount: "", account: "" },
  { id: "management-fee", name: "Management Fee", category: "Others", amount: "", account: "" },
  { id: "wifi", name: "Wifi", category: "Others", amount: "", account: "" },
  { id: "coway", name: "Coway", category: "Others", amount: "", account: "" },
  { id: "phone", name: "Phone (018*2)", category: "Others", amount: "", account: "" },
  { id: "phone-4486", name: "Phone (4486)", category: "Others", amount: "", account: "" },
  { id: "parent-fer", name: "Parent (Fer)", category: "Others", amount: "", account: "" },
  { id: "car-pqa", name: "Car (PQA 7749)", category: "Others", amount: "", account: "" },
  { id: "car-prr", name: "Car (PRR 7749)", category: "Others", amount: "", account: "" },
  { id: "ptptn-fer", name: "PTPTN (Fer)", category: "Others", amount: "", account: "" },
  { id: "ptptn-yx", name: "PTPTN (YX)", category: "Others", amount: "", account: "" },
  { id: "insurance-fer", name: "Insurance (Fer)", category: "Others", amount: "", account: "" },
  { id: "insurance-yx", name: "Insurance (YX)", category: "Others", amount: "", account: "" },
  { id: "dad", name: "Dad", category: "Others", amount: "", account: "" },
];

const overviewItems = [
  { label: "Available to Spend", note: "Current available funds" },
  { label: "Income", note: "This month" },
  { label: "Expenses", note: "This month" },
];

const sectionDetails = {
  "Assets & Liabilities": { description: "Keep track of assets, liabilities and the overall financial position.", details: ["Assets", "Liabilities", "Overall Financial Position", "Net Worth"] },
};

const today = () => new Date().toISOString().slice(0, 10);
function evaluateCalculatorExpression(expression: string): number | null {
  const normalized = expression.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\s/g, "");
  if (!normalized) return null;
  const tokens = normalized.match(/(?:\d+\.?\d*|\.\d+)|[+\-*/]/g);
  if (!tokens || tokens.join("") !== normalized) return null;
  let index = 0;
  const parseNumber = (): number | null => {
    let sign = 1;
    if (tokens[index] === "+" || tokens[index] === "-") {
      if (tokens[index] === "-") sign = -1;
      index += 1;
    }
    const token = tokens[index];
    if (!token || !/^(?:\d+\.?\d*|\.\d+)$/.test(token)) return null;
    index += 1;
    const value = Number(token) * sign;
    return Number.isFinite(value) ? value : null;
  };
  const parseTerm = (): number | null => {
    let value = parseNumber();
    if (value === null) return null;
    while (tokens[index] === "*" || tokens[index] === "/") {
      const operator = tokens[index++];
      const next = parseNumber();
      if (next === null || (operator === "/" && next === 0)) return null;
      value = operator === "*" ? value * next : value / next;
    }
    return value;
  };
  let value = parseTerm();
  if (value === null) return null;
  while (tokens[index] === "+" || tokens[index] === "-") {
    const operator = tokens[index++];
    const next = parseTerm();
    if (next === null) return null;
    value = operator === "+" ? value + next : value - next;
  }
  return index === tokens.length && Number.isFinite(value) ? value : null;
}

const localToday = () => {
  const current = new Date();
  const year = current.getFullYear();
  const month = String(current.getMonth() + 1).padStart(2, "0");
  const day = String(current.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const daysRemainingInCurrentMonth = () => {
  const current = new Date();
  return new Date(current.getFullYear(), current.getMonth() + 1, 0).getDate() - current.getDate() + 1;
};

function defaultFixedPaymentDate(
  fixedItemId: string,
  selectedMonth: string,
  transactions: Transaction[]
) {
  const [year, month] = selectedMonth.split("-").map(Number);
  const previousMonthDate = new Date(year, month - 2, 1);
  const previousMonth =
    String(previousMonthDate.getFullYear()) + "-" +
    String(previousMonthDate.getMonth() + 1).padStart(2, "0");
  const previousPayment = transactions
    .filter((transaction) =>
      transaction.fixedItemId === fixedItemId &&
      transaction.date.startsWith(previousMonth)
    )
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  if (previousPayment) {
    const previousDay = Number(previousPayment.date.slice(8, 10));
    const lastDay = new Date(year, month, 0).getDate();
    return selectedMonth + "-" + String(Math.min(previousDay, lastDay)).padStart(2, "0");
  }

  if (selectedMonth === localToday().slice(0, 7)) return localToday();
  return selectedMonth + "-01";
}
const emptyBalances = () => Object.fromEntries(accounts.map((name) => [name, 0])) as Record<string, number>;
const defaultLoan: HomeLoan = {
  bank: "",
  loanStartDate: "",
  originalAmount: 0,
  interestRate: 0,
  monthlyRepayment: 0,
  currentBalance: 0,
  balanceDate: "",
  extraMonthlyPayment: 0,
  remark: "",
};

const styles: Record<string, CSSProperties> = {
  page: { width: "min(1100px, 92%)", margin: "0 auto", padding: "32px 0 60px", color: "#34433e" },
  eyebrow: { color: "#718b83", fontSize: 11, fontWeight: 700, letterSpacing: 2, marginBottom: 8 },
  title: { fontSize: "clamp(30px, 5vw, 42px)", fontWeight: 700, letterSpacing: -1, margin: "8px 0" },
  intro: { color: "#78847e", fontSize: 14, lineHeight: 1.7, margin: 0 },
  section: { marginTop: 26 },
  heading: { fontSize: 18, fontWeight: 600, margin: "0 0 14px" },
  panel: { background: "#fff", border: "1px solid #e6e7df", borderRadius: 16, padding: 20 },
  muted: { color: "#78847e", fontSize: 12 },
  mainTabs: { display: "flex", gap: 7, overflowX: "auto", padding: "5px 2px 12px", borderBottom: "1px solid #e6e7df", scrollbarWidth: "thin" },
  tab: { flexShrink: 0, border: "1px solid #e6e7df", borderRadius: 9, padding: "10px 14px", background: "#fff", color: "#68776f", fontSize: 12, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap" },
  activeTab: { background: "#718b83", color: "#fff", borderColor: "#718b83" },
  subTabs: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  subTab: { border: "1px solid #e6e7df", borderRadius: 8, padding: "9px 13px", background: "#fff", color: "#68776f", fontSize: 11, cursor: "pointer" },
  activeSubTab: { background: "#eaf0eb", borderColor: "#a9b9ad", color: "#526d61", fontWeight: 600 },
  metricGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 13 },
  metricCard: { background: "#fff", border: "1px solid #e6e7df", borderRadius: 13, padding: 17, minWidth: 0 },
  metricLabel: { color: "#78847e", fontSize: 12 },
  metricValue: { fontSize: 24, fontWeight: 700, color: "#526d61", margin: "11px 0 5px", overflowWrap: "anywhere" },
  quickActions: { display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 9 },
  actionButton: { border: "none", padding: "11px 15px", borderRadius: 9, color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" },
  formGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  fieldLabel: { color: "#68776f", fontSize: 11, fontWeight: 600 },
  input: { width: "100%", boxSizing: "border-box", border: "1px solid #e6e7df", borderRadius: 9, padding: "10px 11px", background: "#fff", color: "#34433e", fontSize: 12, fontFamily: "inherit" },
  compactInput: { width: "100%", minWidth: 0, boxSizing: "border-box", border: "1px solid #e6e7df", borderRadius: 9, padding: "7px 8px", background: "#fff", color: "#34433e", fontSize: 11, fontFamily: "inherit" },
  submit: { border: "none", borderRadius: 9, padding: "11px 18px", background: "#718b83", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer" },
  cancel: { border: "1px solid #e6e7df", borderRadius: 9, padding: "11px 18px", background: "#fff", color: "#68776f", fontSize: 12, cursor: "pointer" },
  tableWrap: { overflowX: "auto", width: "100%" },
  table: { width: "100%", borderCollapse: "collapse", minWidth: 680, fontSize: 12 },
  th: { textAlign: "left", padding: "12px 10px", color: "#78847e", background: "#f7f8f5", fontWeight: 600, whiteSpace: "nowrap" },
  td: { padding: "12px 10px", borderTop: "1px solid #edf0eb", color: "#526159", whiteSpace: "nowrap" },
  modalOverlay: { position: "fixed", inset: 0, zIndex: 1000, background: "rgba(35, 47, 42, 0.48)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18, overflowY: "auto" },
  modal: { width: "min(680px, 100%)", maxHeight: "90vh", overflowY: "auto", background: "#fff", border: "1px solid #e6e7df", borderRadius: 18, padding: 24, boxShadow: "0 18px 60px rgba(35, 47, 42, 0.2)" },
  footer: { textAlign: "center", color: "#a0aaa3", fontSize: 11, marginTop: 38 },
};

export default function FinancePage() {
  const [activeView, setActiveView] = useState<FinanceView>("NATYEX");
  const [activeTab, setActiveTab] = useState<MainTab>("Overview");
  const [activeBudgetTab, setActiveBudgetTab] = useState<BudgetTab>("Monthly Budget");
  const [activeTransactionTab, setActiveTransactionTab] = useState<TransactionTab>("Transaction History");
  const [activeAccountTab, setActiveAccountTab] = useState<AccountTab>("Savings");

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [fixedExpenses, setFixedExpenses] = useState<FixedExpense[]>(defaultFixedExpenses);
  const [budgets, setBudgets] = useState<BudgetEntry[]>([]);
  const [balances, setBalances] = useState<Record<string, number>>(emptyBalances());
  const [savings, setSavings] = useState<SavingsEntry[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [fixedDeposits, setFixedDeposits] = useState<FixedDeposit[]>([]);
  const [epfRecords, setEpfRecords] = useState<EPFEntry[]>([]);
  const [homeLoan, setHomeLoan] = useState<HomeLoan>(defaultLoan);
  const [repayments, setRepayments] = useState<Repayment[]>([]);
  const [manualPositions, setManualPositions] = useState<ManualPosition[]>([]);
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [receivablePerson, setReceivablePerson] = useState("");
  const [receivableDate, setReceivableDate] = useState(today());
  const [receivableAmount, setReceivableAmount] = useState("");
  const [receivableReceived, setReceivableReceived] = useState("0");
  const [receivableOwner, setReceivableOwner] = useState<FinanceView>("NATYEX");
  const [receivableRemark, setReceivableRemark] = useState("");
  const [editingReceivableId, setEditingReceivableId] = useState<number | null>(null);
  const [receivableFormOpen, setReceivableFormOpen] = useState(false);
  const [positionType, setPositionType] = useState<"Asset" | "Liability">("Asset");
  const [positionName, setPositionName] = useState("");
  const [positionCategory, setPositionCategory] = useState("Other");
  const [positionValue, setPositionValue] = useState("");
  const [positionOwner, setPositionOwner] = useState<FinanceView>("NATYEX");
  const [positionRemark, setPositionRemark] = useState("");
  const [editingPositionId, setEditingPositionId] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"loading" | "connected" | "migration-needed" | "error">("loading");
  const [syncHouseholdId, setSyncHouseholdId] = useState<string | null>(null);
  const [syncUserId, setSyncUserId] = useState<string | null>(null);
  const skipNextSyncWrite = useRef(false);
  const [filterMonth, setFilterMonth] = useState(today().slice(0, 7));
  const [transactionAccountFilter, setTransactionAccountFilter] = useState("All Accounts");
  const [accountBalancesOpen, setAccountBalancesOpen] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);  const [transactionType, setTransactionType] = useState<TransactionType>("Expense");
  const [editingTransactionId, setEditingTransactionId] = useState<number | null>(null);
  const [date, setDate] = useState(today());
  const [amount, setAmount] = useState("");
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [calculatorExpression, setCalculatorExpression] = useState("0");
  const [calculatorTarget, setCalculatorTarget] = useState<"transaction" | "receivableOwed" | "receivableReceived">("transaction");
  const calculatorPreview = evaluateCalculatorExpression(calculatorExpression);
  const [category, setCategory] = useState("");
  const [paidBy, setPaidBy] = useState("Yi Xuan");
  const [belongsTo, setBelongsTo] = useState<FinanceView>("NATYEX");
  const [account, setAccount] = useState("");
  const [fromAccount, setFromAccount] = useState("");
  const [toAccount, setToAccount] = useState("");
  const [remark, setRemark] = useState("");

  const [fixedPaidBy, setFixedPaidBy] = useState("Yi Xuan");
  const [fixedPaymentDates, setFixedPaymentDates] = useState<Record<string, string>>({});

  const [budgetCategory, setBudgetCategory] = useState("");
  const [monthlyExpenseCategoryFilter, setMonthlyExpenseCategoryFilter] = useState("All Categories");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [editingBudgetId, setEditingBudgetId] = useState<number | null>(null);

  const [editingBalance, setEditingBalance] = useState<string | null>(null);
  const [balanceInput, setBalanceInput] = useState("");

  const [savingsDate, setSavingsDate] = useState(today());
  const [savingsOwner, setSavingsOwner] = useState<FinanceView>("NATYEX");
  const [savingsAccount, setSavingsAccount] = useState("");
  const [savingsAmount, setSavingsAmount] = useState("");
  const [savingsRemark, setSavingsRemark] = useState("");
  const [editingSavingsId, setEditingSavingsId] = useState<number | null>(null);

  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalSaved, setGoalSaved] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalRemark, setGoalRemark] = useState("");
  const [editingGoalId, setEditingGoalId] = useState<number | null>(null);

  const [fdBank, setFdBank] = useState("");
  const [fdPrincipal, setFdPrincipal] = useState("");
  const [fdStartDate, setFdStartDate] = useState(today());
  const [fdMaturityDate, setFdMaturityDate] = useState("");
  const [fdRate, setFdRate] = useState("");
  const [fdRemark, setFdRemark] = useState("");
  const [editingFdId, setEditingFdId] = useState<number | null>(null);

  // Simplified EPF form
  const [epfDate, setEpfDate] = useState(today());
  const [epfMember, setEpfMember] = useState<"Yi Xuan" | "Fer">("Yi Xuan");
  const [epfTotalContribution, setEpfTotalContribution] = useState("");
  const [epfAdjustmentMode, setEpfAdjustmentMode] = useState<"rate" | "amount">("amount");
  const [epfAdjustmentValue, setEpfAdjustmentValue] = useState("");
  const [epfOpeningBalances, setEpfOpeningBalances] = useState<{ "Yi Xuan": number; Fer: number }>({ "Yi Xuan": 0, Fer: 0 });
  const [epfOpeningInputs, setEpfOpeningInputs] = useState<{ "Yi Xuan": string; Fer: string }>({ "Yi Xuan": "", Fer: "" });
  const [epfRemark, setEpfRemark] = useState("");
  const [editingEpfId, setEditingEpfId] = useState<number | null>(null);

  // Home Loan forms
  const [loanBank, setLoanBank] = useState("");
  const [loanStartDate, setLoanStartDate] = useState("");
  const [loanOriginalAmount, setLoanOriginalAmount] = useState("");
  const [loanInterestRate, setLoanInterestRate] = useState("");
  const [loanMonthlyRepayment, setLoanMonthlyRepayment] = useState("");
  const [loanCurrentBalance, setLoanCurrentBalance] = useState("");
  const [loanBalanceDate, setLoanBalanceDate] = useState(today());
  const [loanExtraPayment, setLoanExtraPayment] = useState("");
  const [loanRemark, setLoanRemark] = useState("");

  const [repaymentDate, setRepaymentDate] = useState(today());
  const [repaymentAmount, setRepaymentAmount] = useState("");
  const [repaymentExtraPayment, setRepaymentExtraPayment] = useState("");
  const [repaymentBalanceAfter, setRepaymentBalanceAfter] = useState("");
  const [repaymentRemark, setRepaymentRemark] = useState("");
  const [editingRepaymentId, setEditingRepaymentId] = useState<number | null>(null);

  const [simExtraPayment, setSimExtraPayment] = useState("350");
  const [simStartDate, setSimStartDate] = useState(today());
  const [editModal, setEditModal] = useState<EditModal>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadFinance() {
    let mbtsLinkedTransactions: Transaction[] = [];
    try {
      try {
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        window.location.href = "/login";
        return;
      }
      const { data: membership, error: membershipError } = await supabase
        .from("household_members")
        .select("household_id")
        .eq("user_id", authData.user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      if (membershipError) throw membershipError;
      if (!membership?.household_id) throw new Error("No active household found for your account.");
      const householdId = membership.household_id as string;
      // MBTS payments are the source of truth; surface them as read-only Finance expenses.
      const { data: mbtsRows, error: mbtsRowsError } = await supabase
        .from("mbts_payments")
        .select("id, payment_date, amount, account, paid_by, remark, course:mbts_courses(course_name)")
        .eq("household_id", householdId);
      if (!mbtsRowsError && mbtsRows) {
        mbtsLinkedTransactions = mbtsRows.map((row: any) => {          const course = Array.isArray(row.course) ? row.course[0] : row.course;
          const courseName = course?.course_name || "Course";
          const shortId = Number.parseInt(String(row.id).replace(/-/g, "").slice(0, 8), 16) || 1;
          const owner = row.paid_by === "Yi Xuan" || row.paid_by === "Fer" ? row.paid_by : "NATYEX";
          return {
            id: -shortId, date: row.payment_date, type: "Expense", amount: Number(row.amount),
            category: "Education", paidBy: row.paid_by || "Fer", belongsTo: owner,
            account: row.account, remark: `MBTS · ${courseName}${row.remark ? " · " + row.remark : ""}`,
            mbtsPaymentId: row.id,
          } as Transaction;
        });
      }
      const { data: workspace, error: workspaceError } = await supabase
        .from("finance_workspace_data")
        .select("data")
        .eq("household_id", householdId)
        .maybeSingle();
      if (workspaceError) throw workspaceError;
      if (cancelled) return;
      setSyncHouseholdId(householdId);
      setSyncUserId(authData.user.id);
      if (workspace?.data && typeof workspace.data === "object") {
        const sharedData = workspace.data as Record<string, string | null>;
        Object.values(STORAGE).forEach((key) => {
          const value = sharedData[key];
          if (typeof value === "string") localStorage.setItem(key, value);
          else localStorage.removeItem(key);
        });
        skipNextSyncWrite.current = true;
        setSyncStatus("connected");
      } else {
        // No shared row yet: keep this device's local data visible, but never upload it automatically.
        setSyncStatus("migration-needed");
      }
      } catch (syncError) {
        console.error("Unable to connect to shared Finance data. Loading this device's local data instead.", syncError);
        if (!cancelled) setSyncStatus("error");
      }
      const read = (key: string) => localStorage.getItem(key);
      const savedTransactions = read(STORAGE.transactions);
      const savedFixedExpenses = read(STORAGE.fixedExpenses);
      const savedBudgets = read(STORAGE.budgets);
      const savedBalances = read(STORAGE.balances);
      const savedSavings = read(STORAGE.savings);
      const savedGoals = read(STORAGE.goals);
      const savedFDs = read(STORAGE.fixedDeposits);
      const savedEPF = read(STORAGE.epf);
      const savedLoan = read(STORAGE.homeLoan);
      const savedRepayments = read(STORAGE.repayments);
      const savedPositions = read(STORAGE.manualPositions);
      const savedReceivables = read(STORAGE.receivables);

      if (savedTransactions) {
        const fixedExpenseCategories = new Map(defaultFixedExpenses.map((item) => [item.id, item.category]));
        const localTransactions = (JSON.parse(savedTransactions) as Transaction[]).filter((item) => !item.mbtsPaymentId).map((item) => {
          const fixedCategory = item.fixedItemId ? fixedExpenseCategories.get(item.fixedItemId) : undefined;
          return fixedCategory ? { ...item, category: fixedCategory } : item;
        });
        setTransactions([...localTransactions, ...mbtsLinkedTransactions]);
      } else if (mbtsLinkedTransactions.length) {
        setTransactions(mbtsLinkedTransactions);
      }
      if (savedFixedExpenses) {
        const parsed = (JSON.parse(savedFixedExpenses) as FixedExpense[]).map((saved) =>
          saved.id === "phone" && saved.name === "Phone (018*3)"
            ? { ...saved, name: "Phone (018*2)" }
            : saved
        );
        setFixedExpenses([
          ...defaultFixedExpenses.map((item) => ({ ...item, ...parsed.find((saved) => saved.id === item.id), category: item.category })),
          ...parsed.filter((saved) => !defaultFixedExpenses.some((item) => item.id === saved.id)).map((item) => ({ ...item, category: item.category || "Others" })),
        ]);
      }
      if (savedBudgets) {
        const parsedBudgets = JSON.parse(savedBudgets) as BudgetEntry[];
        const latestByCategory = new Map<string, BudgetEntry>();
        parsedBudgets.forEach((item) => {
          const existing = latestByCategory.get(item.category);
          if (!existing || String(item.month || "").localeCompare(String(existing.month || "")) > 0 ||
            (item.month === existing.month && item.id > existing.id)) {
            latestByCategory.set(item.category, { ...item, month: "*" });
          }
        });
        setBudgets(Array.from(latestByCategory.values()));
      }
      if (savedBalances) setBalances({ ...emptyBalances(), ...JSON.parse(savedBalances) });
      if (savedSavings) setSavings(JSON.parse(savedSavings));
      if (savedGoals) setGoals(JSON.parse(savedGoals));
      if (savedFDs) setFixedDeposits(JSON.parse(savedFDs));

      const savedOpeningBalances = read(STORAGE.epfOpeningBalances);
      if (savedOpeningBalances) {
        const opening = JSON.parse(savedOpeningBalances);
        setEpfOpeningBalances({ "Yi Xuan": Number(opening["Yi Xuan"] ?? 0), Fer: Number(opening.Fer ?? 0) });
        setEpfOpeningInputs({ "Yi Xuan": String(opening["Yi Xuan"] ?? ""), Fer: String(opening.Fer ?? "") });
      }
      if (savedEPF) {
        const parsed = JSON.parse(savedEPF) as Array<Record<string, unknown>>;
        setEpfRecords(parsed.map((item) => {
          const contribution = Number(item.totalContribution ?? (Number(item.employeeContribution ?? 0) + Number(item.employerContribution ?? 0)));
          const oldBalance = Number(item.balanceAfterRecord ?? item.totalBalance ?? 0);
          return {
            id: Number(item.id), date: String(item.date ?? ""),
            member: item.member === "Fer" ? "Fer" : "Yi Xuan",
            totalContribution: contribution,
            adjustmentMode: item.adjustmentMode === "rate" ? "rate" : "amount",
            adjustmentValue: Number(item.adjustmentValue ?? 0),
            adjustmentAmount: Number(item.adjustmentAmount ?? 0),
            balanceAfterRecord: oldBalance,
            legacySnapshot: Boolean(item.legacySnapshot ?? (item.balanceAfterRecord === undefined)),
            remark: String(item.remark ?? ""),
          };
        }));
      }

      if (savedLoan) setHomeLoan({ ...defaultLoan, ...JSON.parse(savedLoan) });
      if (savedPositions) setManualPositions(JSON.parse(savedPositions));
      if (savedReceivables) setReceivables(JSON.parse(savedReceivables));
      if (savedRepayments) setRepayments((JSON.parse(savedRepayments) as Array<Record<string, unknown>>).map((item) => ({
        id: Number(item.id), date: String(item.date ?? ""), amount: Number(item.amount ?? 0),
        extraPayment: Number(item.extraPayment ?? 0),
        balanceAfterPayment: item.balanceAfterPayment === undefined || item.balanceAfterPayment === null ? null : Number(item.balanceAfterPayment),
        principal: Number(item.principal ?? 0), interest: Number(item.interest ?? 0), remark: String(item.remark ?? ""),
      })));
    } catch (error) {
      console.error("Unable to load Finance data.", error);
      if (!cancelled) setSyncStatus("error");
    }
    if (!cancelled) setLoaded(true);
    }
    void loadFinance();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE.transactions, JSON.stringify(transactions.filter((item) => !item.mbtsPaymentId)));
      localStorage.setItem(STORAGE.fixedExpenses, JSON.stringify(fixedExpenses));
      localStorage.setItem(STORAGE.budgets, JSON.stringify(budgets));
      localStorage.setItem(STORAGE.balances, JSON.stringify(balances));
      localStorage.setItem(STORAGE.savings, JSON.stringify(savings));
      localStorage.setItem(STORAGE.goals, JSON.stringify(goals));
      localStorage.setItem(STORAGE.fixedDeposits, JSON.stringify(fixedDeposits));      localStorage.setItem(STORAGE.epf, JSON.stringify(epfRecords));
      localStorage.setItem(STORAGE.epfOpeningBalances, JSON.stringify(epfOpeningBalances));
      localStorage.setItem(STORAGE.homeLoan, JSON.stringify(homeLoan));
      localStorage.setItem(STORAGE.repayments, JSON.stringify(repayments));
      localStorage.setItem(STORAGE.manualPositions, JSON.stringify(manualPositions));
      localStorage.setItem(STORAGE.receivables, JSON.stringify(receivables));
    } catch {
      console.error("Unable to save Finance data.");
    }
  }, [transactions, fixedExpenses, budgets, balances, savings, goals, fixedDeposits, epfRecords, epfOpeningBalances, homeLoan, repayments, manualPositions, receivables, loaded]);

  // Shared writes are enabled only when a shared row was already loaded from Supabase.
  // A missing row stays migration-pending; local data is never uploaded automatically.
  useEffect(() => {
    if (!loaded || syncStatus !== "connected" || !syncHouseholdId || !syncUserId) return;
    if (skipNextSyncWrite.current) {
      skipNextSyncWrite.current = false;
      return;
    }
    const timer = window.setTimeout(async () => {
      const data: Record<string, string | null> = {};
      Object.values(STORAGE).forEach((key) => { data[key] = localStorage.getItem(key); });
      const supabase = createClient();
      const { error } = await supabase.from("finance_workspace_data").upsert({
        household_id: syncHouseholdId,
        data,
        updated_at: new Date().toISOString(),
        updated_by: syncUserId,
      }, { onConflict: "household_id" });
      if (error) console.error("Unable to sync Finance data.", error);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [transactions, fixedExpenses, budgets, balances, savings, goals, fixedDeposits, epfRecords, epfOpeningBalances, homeLoan, repayments, manualPositions, receivables, loaded, syncStatus, syncHouseholdId, syncUserId]);

  const visibleTransactions = useMemo(
    () => transactions.filter((item) => item.date.startsWith(filterMonth))
      .filter((item) => activeView === "NATYEX" || item.belongsTo === activeView)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    [transactions, filterMonth, activeView],
  );

  const accountFilteredTransactions = useMemo(() => transactionAccountFilter === "All Accounts"
    ? visibleTransactions
    : visibleTransactions.filter((item) => item.type === "Transfer"
      ? item.fromAccount === transactionAccountFilter || item.toAccount === transactionAccountFilter
      : item.account === transactionAccountFilter),
    [visibleTransactions, transactionAccountFilter],
  );

  const totals = useMemo(() => visibleTransactions.reduce((result, item) => {
    if (item.type === "Income") result.income += item.amount;
    if (item.type === "Expense") result.expenses += item.amount;
    return result;
  }, { income: 0, expenses: 0 }), [visibleTransactions]);

  const overviewIncome = useMemo(() => visibleTransactions
    .filter((item) => item.type === "Income" && item.category.trim().toLowerCase() === "salary")
    .reduce((sum, item) => sum + item.amount, 0), [visibleTransactions]);

  const overviewExpenses = useMemo(() => visibleTransactions
    .filter((item) => item.type === "Expense" && item.category.trim().toLowerCase() !== "to claim")
    .reduce((sum, item) => sum + item.amount, 0), [visibleTransactions]);

  const monthlyBudgets = budgets;
  const expenseBreakdown = useMemo(() => {
    const result: Record<string, number> = {};
    visibleTransactions.filter((item) => item.type === "Expense").forEach((item) => {
      const name = item.category || "Uncategorised";
      result[name] = (result[name] || 0) + item.amount;
    });
    return Object.entries(result).map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);
  }, [visibleTransactions]);

  const nonClaimExpenseBreakdown = useMemo(
    () => expenseBreakdown.filter((item) => item.name.trim().toLowerCase() !== "to claim"),
    [expenseBreakdown],
  );
  const actualHouseholdExpenses = useMemo(
    () => visibleTransactions
      .filter((item) => item.type === "Expense" && item.category.trim().toLowerCase() !== "to claim")
      .reduce((sum, item) => sum + item.amount, 0),
    [visibleTransactions],
  );
  const totalBudget = monthlyBudgets.reduce((sum, item) => sum + item.amount, 0);
  const budgetRemaining = totalBudget - actualHouseholdExpenses;
  const budgetUsage = totalBudget > 0 ? actualHouseholdExpenses / totalBudget * 100 : 0;
  const totalSavings = savings.reduce((sum, item) => sum + item.amount, 0);
  const totalFDPrincipal = fixedDeposits.reduce((sum, item) => sum + item.principal, 0);
  const money = (value: number) => value.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const latestEpfByMember = useMemo(() => {
    const sorted = epfRecords.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    return {
      "Yi Xuan": sorted.find((item) => item.member === "Yi Xuan"),
      Fer: sorted.find((item) => item.member === "Fer"),
    };
  }, [epfRecords]);

  const combinedEpfBalance = (latestEpfByMember["Yi Xuan"]?.balanceAfterRecord ?? epfOpeningBalances["Yi Xuan"]) + (latestEpfByMember.Fer?.balanceAfterRecord ?? epfOpeningBalances.Fer);
  const totalEpfContributions = epfRecords.reduce((sum, item) => sum + item.totalContribution, 0);
  const homeLoanBalance = homeLoan.currentBalance;
  const linkedAccountAssets = Object.values(balances).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const linkedFixedDepositAssets = fixedDeposits.reduce((sum, item) => sum + (Number(item.principal) || 0), 0);
  const manualAssetTotal = manualPositions.filter((item) => item.type === "Asset").reduce((sum, item) => sum + item.value, 0);
  const manualLiabilityTotal = manualPositions.filter((item) => item.type === "Liability").reduce((sum, item) => sum + item.value, 0);
  const netWorth = linkedAccountAssets + linkedFixedDepositAssets + combinedEpfBalance + manualAssetTotal - homeLoanBalance - manualLiabilityTotal;

  function applyTransactionBalance(
    current: Record<string, number>,
    item: Transaction,
    multiplier: number,
  ): Record<string, number> {
    const next = { ...current };
    const amount = Number(item.amount) * multiplier;

    if (item.type === "Income" && item.account) {
      next[item.account] = (Number(next[item.account]) || 0) + amount;
    } else if (item.type === "Expense" && item.account) {
      next[item.account] = (Number(next[item.account]) || 0) - amount;
    } else if (item.type === "Transfer") {
      if (item.fromAccount) {
        next[item.fromAccount] = (Number(next[item.fromAccount]) || 0) - amount;
      }
      if (item.toAccount) {
        next[item.toAccount] = (Number(next[item.toAccount]) || 0) + amount;
      }
    }

    return next;
  }

  function resetTransactionForm() {
    setEditingTransactionId(null); setTransactionType("Expense"); setDate(today());
    setAmount(""); setCategory(""); setPaidBy("Yi Xuan"); setBelongsTo("NATYEX");
    setAccount(""); setFromAccount(""); setToAccount(""); setRemark("");
  }
  function closeTransactionForm() { setIsFormOpen(false); resetTransactionForm(); }
  function startQuickAction(type: TransactionType) { resetTransactionForm(); setTransactionType(type); setIsFormOpen(true); }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("create") === "1") {
      const requestedType = params.get("type");
      const type: TransactionType = requestedType === "Income" || requestedType === "Transfer" ? requestedType : "Expense";
      startQuickAction(type);
    }
  }, []);

  function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!date || !Number.isFinite(numericAmount) || numericAmount <= 0) return;
    if (transactionType === "Transfer") {
      if (!fromAccount || !toAccount || fromAccount === toAccount) return;
    } else if (!account) return;
    if (transactionType === "Expense" && !category) return;

    const existing = transactions.find((item) => item.id === editingTransactionId);
    const updated: Transaction = {
      id: editingTransactionId ?? Date.now(), date, type: transactionType, amount: numericAmount,
      category: transactionType === "Expense" ? category : transactionType === "Income" ? category.trim() || "Income" : "Transfer",
      paidBy, belongsTo, account: transactionType === "Transfer" ? "" : account,
      fromAccount: transactionType === "Transfer" ? fromAccount : undefined,
      toAccount: transactionType === "Transfer" ? toAccount : undefined,
      remark: remark.trim(), fixedItemId: existing?.fixedItemId,
    };

    if (existing) {
      setBalances((current) => {
        const restored = applyTransactionBalance(current, existing, -1);
        return applyTransactionBalance(restored, updated, 1);
      });
      setTransactions((current) => current.map((item) => item.id === editingTransactionId ? updated : item));
    } else {
      setBalances((current) => applyTransactionBalance(current, updated, 1));
      setTransactions((current) => [updated, ...current]);
    }

    closeTransactionForm();
  }

  function editTransaction(item: Transaction) {
    setEditingTransactionId(item.id); setTransactionType(item.type); setDate(item.date);
    setAmount(String(item.amount)); setCategory(item.category === "Transfer" ? "" : item.category);
    setPaidBy(item.paidBy); setBelongsTo(item.belongsTo); setAccount(item.account || "");
    setFromAccount(item.fromAccount || ""); setToAccount(item.toAccount || "");
    setRemark(item.remark || ""); setIsFormOpen(true);
  }
  function deleteTransaction(id: number) {
    if (!window.confirm("Delete this transaction?")) return;
    const existing = transactions.find((item) => item.id === id);
    if (existing) {
      setBalances((current) => applyTransactionBalance(current, existing, -1));
    }
    setTransactions((current) => current.filter((item) => item.id !== id));
    if (editingTransactionId === id) closeTransactionForm();
  }

  function updateFixedExpense(id: string, field: "amount" | "account", value: string) {
    setFixedExpenses((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item));
  }
  function markFixedExpensePaid(fixedItemId: string) {
    const paymentDate = fixedPaymentDates[fixedItemId] || localToday();
    const paymentMonth = paymentDate.slice(0, 7);
    if (paymentMonth !== filterMonth) {
      alert("The payment date must be within the selected month.");
      return;
    }
    const item = fixedExpenses.find((expense) => expense.id === fixedItemId);
    if (!item) return;
    if (!item.amount || !Number.isFinite(Number(item.amount)) || Number(item.amount) <= 0 || !item.account) {
      alert("Please enter the amount and account for " + item.name + " first.");
      return;
    }
    const alreadyPaid = transactions.some((transaction) =>
      transaction.date.startsWith(paymentMonth) && transaction.fixedItemId === fixedItemId
    );
    if (alreadyPaid) return;

    const newTransaction: Transaction = {
      id: Date.now(),
      date: paymentDate,
      type: "Expense",
      amount: Number(item.amount),
      category: item.category || "Others",
      paidBy: fixedPaidBy,
      belongsTo: "NATYEX",
      account: item.account,
      remark: "Monthly fixed expense",
      fixedItemId: item.id,
    };
    setBalances((current) => applyTransactionBalance(current, newTransaction, 1));
    setTransactions((current) => [newTransaction, ...current]);
  }

  function undoFixedExpensePayment(fixedItemId: string, paymentId: number) {
    const payment = transactions.find((transaction) =>
      transaction.id === paymentId && transaction.fixedItemId === fixedItemId
    );
    if (!payment) return;
    if (!window.confirm("Undo this fixed expense payment? The transaction will be removed and the account balance restored.")) return;
    setBalances((current) => applyTransactionBalance(current, payment, -1));
    setTransactions((current) => current.filter((transaction) => transaction.id !== paymentId));
  }

  function saveBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numericAmount = Number(budgetAmount);
    if (!budgetCategory || !Number.isFinite(numericAmount) || numericAmount <= 0) return;
    const duplicate = budgets.find((item) => item.category === budgetCategory && item.id !== editingBudgetId);
    if (duplicate) { alert("A budget for this category already exists."); return; }
    if (editingBudgetId !== null) {
      setBudgets((current) => current.map((item) => item.id === editingBudgetId
        ? { ...item, month: "*", category: budgetCategory, amount: numericAmount } : item));
    } else setBudgets((current) => [...current, { id: Date.now(), month: "*", category: budgetCategory, amount: numericAmount }]);
    cancelBudgetEdit();
  }
  function editBudget(item: BudgetEntry) {
    setEditingBudgetId(item.id); setBudgetCategory(item.category); setBudgetAmount(String(item.amount));
    setEditModal("budget");
  }
  function cancelBudgetEdit() {
    setEditingBudgetId(null); setBudgetCategory(""); setBudgetAmount("");
    if (editModal === "budget") setEditModal(null);
  }
  function deleteBudget(id: number) {
    const budget = budgets.find((item) => item.id === id);
    if (!budget) return;
    const linkedTransactions = transactions.filter((item) =>
      item.type === "Expense" && item.category === budget.category
    );
    const linkedTotal = linkedTransactions.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const message = linkedTransactions.length > 0
      ? `Delete the "${budget.category}" budget and all ${linkedTransactions.length} matching expense transaction(s) across all months (RM ${money(linkedTotal)})? Account balances will be restored.`
      : `Delete the "${budget.category}" budget? No matching expense transactions were found.`;
    if (!window.confirm(message)) return;

    if (linkedTransactions.length > 0) {
      setBalances((current) => linkedTransactions.reduce(
        (next, transaction) => applyTransactionBalance(next, transaction, -1),
        current
      ));
      const linkedIds = new Set(linkedTransactions.map((item) => item.id));
      setTransactions((current) => current.filter((item) => !linkedIds.has(item.id)));
    }
    setBudgets((current) => current.filter((item) => item.id !== id));
    if (editingBudgetId === id) cancelBudgetEdit();
  }
  function saveBalance(name: string) {
    const value = Number(balanceInput);
    if (!Number.isFinite(value) || value < 0) { alert("Please enter a valid balance."); return; }
    setBalances((current) => ({ ...current, [name]: value }));
    setEditingBalance(null); setBalanceInput(""); setEditModal(null);
  }

  function resetSavingsForm() {
    setEditingSavingsId(null); setSavingsDate(today()); setSavingsOwner("NATYEX");
    setSavingsAccount(""); setSavingsAmount(""); setSavingsRemark("");
  }
  function saveSavings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(savingsAmount);
    if (!savingsDate || !savingsAccount || !Number.isFinite(value) || value <= 0) return;
    const entry: SavingsEntry = {
      id: editingSavingsId ?? Date.now(), date: savingsDate, owner: savingsOwner,
      account: savingsAccount, amount: value, remark: savingsRemark.trim(),
    };
    setSavings((current) => editingSavingsId === null ? [entry, ...current] : current.map((item) => item.id === editingSavingsId ? entry : item));
    resetSavingsForm();
    setEditModal(null);
  }
  function editSavings(item: SavingsEntry) {
    setEditingSavingsId(item.id); setSavingsDate(item.date); setSavingsOwner(item.owner);
    setSavingsAccount(item.account); setSavingsAmount(String(item.amount)); setSavingsRemark(item.remark);
    setEditModal("savings");
  }
  function deleteSavings(id: number) {
    if (!window.confirm("Delete this savings record?")) return;
    setSavings((current) => current.filter((item) => item.id !== id));
    if (editingSavingsId === id) { resetSavingsForm(); setEditModal(null); }
  }

  function resetGoalForm() {
    setEditingGoalId(null); setGoalName(""); setGoalTarget(""); setGoalSaved(""); setGoalDeadline(""); setGoalRemark("");
  }
  function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = Number(goalTarget);
    const saved = Number(goalSaved || 0);
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0 || !Number.isFinite(saved) || saved < 0) return;
    const item: SavingsGoal = {
      id: editingGoalId ?? Date.now(), name: goalName.trim(), target, saved,
      deadline: goalDeadline, remark: goalRemark.trim(),
    };
    setGoals((current) => editingGoalId === null ? [...current, item] : current.map((goal) => goal.id === editingGoalId ? item : goal));
    resetGoalForm();
    setEditModal(null);
  }
  function editGoal(item: SavingsGoal) {
    setEditingGoalId(item.id); setGoalName(item.name); setGoalTarget(String(item.target));
    setGoalSaved(String(item.saved)); setGoalDeadline(item.deadline); setGoalRemark(item.remark);
    setEditModal("goal");
  }
  function deleteGoal(id: number) {
    if (!window.confirm("Delete this savings goal?")) return;
    setGoals((current) => current.filter((item) => item.id !== id));
    if (editingGoalId === id) { resetGoalForm(); setEditModal(null); }
  }

  function resetFDForm() {
    setEditingFdId(null); setFdBank(""); setFdPrincipal(""); setFdStartDate(today());
    setFdMaturityDate(""); setFdRate(""); setFdRemark("");
  }
  function saveFD(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const principal = Number(fdPrincipal);
    const rate = Number(fdRate);
    if (!fdBank || !fdStartDate || !fdMaturityDate || fdMaturityDate < fdStartDate ||
      !Number.isFinite(principal) || principal <= 0 || !Number.isFinite(rate) || rate < 0) return;
    const item: FixedDeposit = {
      id: editingFdId ?? Date.now(), bank: fdBank, principal, startDate: fdStartDate,
      maturityDate: fdMaturityDate, rate, remark: fdRemark.trim(),
    };
    setFixedDeposits((current) => editingFdId === null ? [...current, item] : current.map((fd) => fd.id === editingFdId ? item : fd));
    resetFDForm();
    setEditModal(null);
  }
  function editFD(item: FixedDeposit) {
    setEditingFdId(item.id); setFdBank(item.bank); setFdPrincipal(String(item.principal));
    setFdStartDate(item.startDate); setFdMaturityDate(item.maturityDate);
    setFdRate(String(item.rate)); setFdRemark(item.remark);
    setEditModal("fd");
  }
  function deleteFD(id: number) {
    if (!window.confirm("Delete this fixed deposit record?")) return;
    setFixedDeposits((current) => current.filter((item) => item.id !== id));
    if (editingFdId === id) { resetFDForm(); setEditModal(null); }
  }

  // EPF balances are calculated from opening balance + contributions + adjustments.
  function resetEpfForm() {
    setEditingEpfId(null); setEpfDate(today()); setEpfMember("Yi Xuan");
    setEpfTotalContribution(""); setEpfAdjustmentMode("amount"); setEpfAdjustmentValue(""); setEpfRemark("");
  }

  function saveEpf(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const contribution = Number(epfTotalContribution || 0);
    const adjustmentValue = Number(epfAdjustmentValue || 0);
    if (!epfDate || !Number.isFinite(contribution) || contribution < 0 || !Number.isFinite(adjustmentValue)) return;
    const existing = epfRecords.find((item) => item.id === editingEpfId);
    const previousRecords = epfRecords.filter((item) => item.member === epfMember && item.id !== editingEpfId && (item.date < epfDate || (item.date === epfDate && item.id < (editingEpfId ?? Number.MAX_SAFE_INTEGER))));
    const previous = previousRecords.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)[0]?.balanceAfterRecord ?? epfOpeningBalances[epfMember];
    const adjustment = epfAdjustmentMode === "rate" ? (previous + contribution) * adjustmentValue / 100 : adjustmentValue;
    const balanceAfterRecord = previous + contribution + adjustment;
    if (balanceAfterRecord < 0) return;
    const entry: EPFEntry = { id: editingEpfId ?? Date.now(), date: epfDate, member: epfMember, totalContribution: contribution, adjustmentMode: epfAdjustmentMode, adjustmentValue, adjustmentAmount: adjustment, balanceAfterRecord, legacySnapshot: false, remark: epfRemark.trim() };
    setEpfRecords((current) => {
      const updated = editingEpfId === null ? [...current, entry] : current.map((item) => item.id === editingEpfId ? entry : item);
      return (["Yi Xuan", "Fer"] as const).flatMap((member) => {
        let runningBalance = epfOpeningBalances[member];
        return updated.filter((item) => item.member === member).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).map((item) => {
          if (item.legacySnapshot) {
            runningBalance = item.balanceAfterRecord;
            return item;
          }
          const adjustmentAmount = item.adjustmentMode === "rate"
            ? (runningBalance + item.totalContribution) * item.adjustmentValue / 100
            : item.adjustmentValue;
          runningBalance += item.totalContribution + adjustmentAmount;
          return { ...item, adjustmentAmount, balanceAfterRecord: runningBalance };
        });
      });
    });
    resetEpfForm(); setEditModal(null);
  }

  function saveEpfOpeningBalance(member: "Yi Xuan" | "Fer") {
    const value = Number(epfOpeningInputs[member]);
    if (!Number.isFinite(value) || value < 0) return;
    setEpfOpeningBalances((current) => ({ ...current, [member]: value }));
  }

  function editEpf(item: EPFEntry) {
    setEditingEpfId(item.id); setEpfDate(item.date); setEpfMember(item.member);
    setEpfTotalContribution(String(item.totalContribution));
    setEpfAdjustmentMode(item.adjustmentMode ?? "amount");
    setEpfAdjustmentValue(String(item.adjustmentValue ?? item.adjustmentAmount ?? 0));
    setEpfRemark(item.remark || ""); setEditModal("epf");
  }

  function deleteEpf(id: number) {
    if (!window.confirm("Delete this EPF record?")) return;
    setEpfRecords((current) => current.filter((item) => item.id !== id));
    if (editingEpfId === id) { resetEpfForm(); setEditModal(null); }
  }

  // Home Loan
  function resetLoanForm() {
    setLoanBank(homeLoan.bank);
    setLoanStartDate(homeLoan.loanStartDate);
    setLoanOriginalAmount(String(homeLoan.originalAmount || ""));
    setLoanInterestRate(String(homeLoan.interestRate || ""));
    setLoanMonthlyRepayment(String(homeLoan.monthlyRepayment || ""));
    setLoanCurrentBalance(String(homeLoan.currentBalance || ""));
    setLoanBalanceDate(homeLoan.balanceDate || today());
    setLoanExtraPayment(String(homeLoan.extraMonthlyPayment || ""));
    setLoanRemark(homeLoan.remark || "");
  }

  function saveLoan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const original = Number(loanOriginalAmount);
    const rate = Number(loanInterestRate);
    const monthly = Number(loanMonthlyRepayment);
    const balance = Number(loanCurrentBalance);
    const extra = Number(loanExtraPayment || 0);
    if (!loanBank.trim() || !loanBalanceDate || !Number.isFinite(original) || original < 0 ||
      !Number.isFinite(rate) || rate < 0 || !Number.isFinite(monthly) || monthly < 0 ||
      !Number.isFinite(balance) || balance < 0 || !Number.isFinite(extra) || extra < 0) return;

    setHomeLoan({
      bank: loanBank.trim(), loanStartDate: loanStartDate, originalAmount: original,
      interestRate: rate, monthlyRepayment: monthly, currentBalance: balance,
      balanceDate: loanBalanceDate, extraMonthlyPayment: extra, remark: loanRemark.trim(),
    });
    setEditModal(null);
  }

  function editLoan() {
    resetLoanForm();
    setEditModal("loan");
  }

  function resetRepaymentForm() {
    setEditingRepaymentId(null); setRepaymentDate(today()); setRepaymentAmount("");
    setRepaymentExtraPayment(""); setRepaymentBalanceAfter(""); setRepaymentRemark("");
  }

  function saveRepayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const monthly = Number(repaymentAmount);
    const extra = Number(repaymentExtraPayment || 0);
    const balance = repaymentBalanceAfter.trim() === "" ? null : Number(repaymentBalanceAfter);
    if (!repaymentDate || !Number.isFinite(monthly) || monthly <= 0 || !Number.isFinite(extra) || extra < 0 || (balance !== null && (!Number.isFinite(balance) || balance < 0))) return;
    const item: Repayment = { id: editingRepaymentId ?? Date.now(), date: repaymentDate, amount: monthly, extraPayment: extra, balanceAfterPayment: balance, principal: 0, interest: 0, remark: repaymentRemark.trim() };
    setRepayments((current) => editingRepaymentId === null ? [item, ...current] : current.map((record) => record.id === editingRepaymentId ? item : record));
    resetRepaymentForm(); setEditModal(null);
  }

  function editRepayment(item: Repayment) {
    setEditingRepaymentId(item.id); setRepaymentDate(item.date); setRepaymentAmount(String(item.amount));
    setRepaymentExtraPayment(String(item.extraPayment ?? 0)); setRepaymentBalanceAfter(item.balanceAfterPayment == null ? "" : String(item.balanceAfterPayment));
    setRepaymentRemark(item.remark || ""); setEditModal("repayment");
  }

  function deleteRepayment(id: number) {
    if (!window.confirm("Delete this repayment record?")) return;
    setRepayments((current) => current.filter((item) => item.id !== id));
    if (editingRepaymentId === id) { resetRepaymentForm(); setEditModal(null); }
  }

  function resetReceivableForm() {
    setEditingReceivableId(null); setReceivablePerson(""); setReceivableDate(today());
    setReceivableAmount(""); setReceivableReceived("0"); setReceivableOwner(activeView); setReceivableRemark("");
  }
  function saveReceivable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(receivableAmount);
    const received = Number(receivableReceived || 0);
    if (!receivablePerson.trim() || !receivableDate || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(received) || received < 0 || received > amount) {
      alert("Please enter a valid person, amount and received amount. Received amount cannot exceed the amount owed.");
      return;
    }
    const item: Receivable = { id: editingReceivableId ?? Date.now(), person: receivablePerson.trim(), date: receivableDate, amount, received, owner: receivableOwner, remark: receivableRemark.trim() };
    setReceivables((current) => editingReceivableId === null ? [item, ...current] : current.map((record) => record.id === editingReceivableId ? item : record));
    resetReceivableForm(); setReceivableFormOpen(false);
  }
  function editReceivable(item: Receivable) {
    setEditingReceivableId(item.id); setReceivablePerson(item.person); setReceivableDate(item.date);
    setReceivableAmount(String(item.amount)); setReceivableReceived(String(item.received));
    setReceivableOwner(item.owner); setReceivableRemark(item.remark); setReceivableFormOpen(true);
  }
  function deleteReceivable(id: number) {
    if (!window.confirm("Delete this money owed record?")) return;
    setReceivables((current) => current.filter((item) => item.id !== id));
    if (editingReceivableId === id) { resetReceivableForm(); setReceivableFormOpen(false); }
  }

  function resetPositionForm() { setEditingPositionId(null); setPositionType("Asset"); setPositionName(""); setPositionCategory("Other"); setPositionValue(""); setPositionOwner("NATYEX"); setPositionRemark(""); }
  function savePosition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entry: ManualPosition = { id: editingPositionId ?? Date.now(), type: positionType, name: positionName.trim(), category: positionCategory, value: Number(positionValue), owner: positionOwner, remark: positionRemark.trim() };
    if (!entry.name || !Number.isFinite(entry.value) || entry.value < 0) return;
    setManualPositions((current) => editingPositionId === null ? [entry, ...current] : current.map((item) => item.id === editingPositionId ? entry : item));
    resetPositionForm(); setEditModal(null);
  }  function editPosition(item: ManualPosition) { setEditingPositionId(item.id); setPositionType(item.type); setPositionName(item.name); setPositionCategory(item.category); setPositionValue(String(item.value)); setPositionOwner(item.owner); setPositionRemark(item.remark); setEditModal("asset"); }
  function deletePosition(id: number) { if (window.confirm("Delete this record?")) setManualPositions((current) => current.filter((item) => item.id !== id)); }

  function closeEditModal() {
    if (editModal === "budget") cancelBudgetEdit();
    if (editModal === "savings") resetSavingsForm();
    if (editModal === "goal") resetGoalForm();
    if (editModal === "fd") resetFDForm();
    if (editModal === "epf") resetEpfForm();
    if (editModal === "repayment") resetRepaymentForm();
    if (editModal === "balance") { setEditingBalance(null); setBalanceInput(""); }
    if (editModal === "asset") resetPositionForm();
    setEditModal(null);
  }

  const alreadyAddedFixedIds = new Set(transactions.filter((item) => item.date.startsWith(filterMonth) && item.fixedItemId).map((item) => item.fixedItemId));

  // Simulator is an estimate only; it never changes the saved loan balance.
  const simulation = useMemo(() => {
    const balance = homeLoan.currentBalance;
    const monthlyRate = homeLoan.interestRate / 100 / 12;
    const regularPayment = homeLoan.monthlyRepayment;
    const extra = Math.max(0, Number(simExtraPayment) || 0);
    const calculate = (additional: number) => {
      if (balance <= 0) return { months: 0, interest: 0, payoffDate: "Already paid", status: "paid" as const };
      if (regularPayment <= 0) return { months: 0, interest: 0, payoffDate: "Payment required", status: "invalid" as const };
      const payment = regularPayment + additional;
      let remaining = balance; let months = 0; let interestTotal = 0;
      while (remaining > 0.005 && months < 1200) {
        const interest = remaining * monthlyRate;
        if (payment <= interest + 0.000001) return { months: 0, interest: 0, payoffDate: "Payment too low", status: "too-low" as const };
        const paidToPrincipal = Math.min(remaining, payment - interest);
        interestTotal += interest; remaining = Math.max(0, remaining - paidToPrincipal); months += 1;
      }
      if (remaining > 0.005) return { months: 0, interest: interestTotal, payoffDate: "Over 100 years", status: "limit" as const };
      const date = new Date(`${simStartDate}T00:00:00`); date.setMonth(date.getMonth() + months);
      return { months, interest: interestTotal, payoffDate: date.toLocaleDateString("en-MY", { month: "short", year: "numeric" }), status: "ok" as const };
    };
    const standard = calculate(0); const withExtra = calculate(extra);
    const comparable = standard.status === "ok" && withExtra.status === "ok";
    return { standard, withExtra, monthsSaved: comparable ? Math.max(0, standard.months - withExtra.months) : 0, interestSaved: comparable ? Math.max(0, standard.interest - withExtra.interest) : 0 };
  }, [homeLoan.currentBalance, homeLoan.interestRate, homeLoan.monthlyRepayment, simExtraPayment, simStartDate]);

  function renderOverview() {
    const protectedSavingsGoals = goals.reduce((sum, goal) => sum + (Number(goal.saved) || 0), 0);
    const unpaidFixedExpenses = fixedExpenses
      .filter((item) => !transactions.some((transaction) =>
        transaction.type === "Expense" &&
        transaction.fixedItemId === item.id &&
        transaction.date.startsWith(filterMonth)
      ))
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const outstandingReceivables = receivables
      .filter((item) => activeView === "NATYEX" || item.owner === activeView)
      .reduce((sum, item) => sum + Math.max(0, Number(item.amount) - Number(item.received)), 0);
    const availableToSpend =
      Object.values(balances).reduce((sum, value) => sum + (Number(value) || 0), 0) +
      totalFDPrincipal +
      outstandingReceivables -
      protectedSavingsGoals -
      unpaidFixedExpenses;
    const values = [
      `RM ${money(availableToSpend)}`,
      `RM ${money(overviewIncome)}`,
      `RM ${money(overviewExpenses)}`,
    ];
    return <>
      <div style={styles.section}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <h2 style={styles.heading}>Combined Financial Overview</h2>
          <label style={styles.field}><span style={styles.fieldLabel}>Month</span><input style={styles.input} type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} /></label>
        </div>
        <div style={styles.metricGrid}>{overviewItems.map((item, index) => <article key={item.label} style={styles.metricCard}>
          {index === 0 ? <>
            <div style={styles.metricLabel}>Available to Spend</div>
            <div style={styles.metricValue}>{values[index]}</div>
            <div style={styles.muted}>{item.note}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, paddingTop: 9, marginTop: 9, borderTop: "1px solid #e6e7df", fontSize: 11, color: "#68776f" }}>
              <span style={{ fontWeight: 700, letterSpacing: 0.3 }}>PER DAY</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#526d61" }}>RM {money(availableToSpend / daysRemainingInCurrentMonth())}</span>
              <span style={{ opacity: 0.75 }}>· {daysRemainingInCurrentMonth()} days left</span>
            </div>
          </> : <><div style={styles.metricLabel}>{item.label}</div><div style={styles.metricValue}>{values[index]}</div><div style={styles.muted}>{item.note}</div></>}
        </article>)}</div>
      </div>
      <div style={{ ...styles.panel, marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Money Owed to Us</h3><p style={{ ...styles.muted, margin: 0 }}>Track money people owe and payments received. Outstanding balances from these records are included in Available to Spend.</p></div>
          <button type="button" style={styles.submit} onClick={() => { resetReceivableForm(); setReceivableFormOpen(true); }}>+ Add Record</button>
        </div>
        <div style={{ ...styles.metricGrid, marginTop: 14 }}><article style={styles.metricCard}><div style={styles.metricLabel}>Total Outstanding</div><div style={styles.metricValue}>RM {money(outstandingReceivables)}</div><div style={styles.muted}>Included in Available to Spend</div></article></div>
        {receivableFormOpen && <form onSubmit={saveReceivable} style={{ marginTop: 18, padding: 15, border: "1px solid #e6e7df", borderRadius: 12 }}>
          <h4 style={{ margin: "0 0 14px", fontSize: 13 }}>{editingReceivableId === null ? "Add Money Owed Record" : "Edit Money Owed Record"}</h4>
          <div style={styles.formGrid}>
            <label style={styles.field}><span style={styles.fieldLabel}>Who Owes Us?</span><input style={styles.input} value={receivablePerson} onChange={(e) => setReceivablePerson(e.target.value)} placeholder="Person name" required /></label>
            <label style={styles.field}><span style={styles.fieldLabel}>Date</span><input style={styles.input} type="date" value={receivableDate} onChange={(e) => setReceivableDate(e.target.value)} required /></label>
            <label style={styles.field}><span style={styles.fieldLabel}>Amount Owed (RM)</span><div style={{ display: "flex", gap: 7 }}><input style={{ ...styles.input, flex: 1, minWidth: 0 }} type="number" min="0.01" step="0.01" value={receivableAmount} onChange={(e) => setReceivableAmount(e.target.value)} required /><button type="button" onClick={() => { setCalculatorTarget("receivableOwed"); setCalculatorExpression("0"); setCalculatorOpen(true); }} style={{ ...styles.cancel, whiteSpace: "nowrap" }}>Calculator</button></div></label>
            <label style={styles.field}><span style={styles.fieldLabel}>Amount Received (RM)</span><div style={{ display: "flex", gap: 7 }}><input style={{ ...styles.input, flex: 1, minWidth: 0 }} type="number" min="0" step="0.01" value={receivableReceived} onChange={(e) => setReceivableReceived(e.target.value)} required /><button type="button" onClick={() => { setCalculatorTarget("receivableReceived"); setCalculatorExpression("0"); setCalculatorOpen(true); }} style={{ ...styles.cancel, whiteSpace: "nowrap" }}>Calculator</button></div></label>
            <label style={styles.field}><span style={styles.fieldLabel}>Belongs To</span><select style={styles.input} value={receivableOwner} onChange={(e) => setReceivableOwner(e.target.value as FinanceView)}><option value="NATYEX">NATYEX</option><option value="Yi Xuan">Yi Xuan</option><option value="Fer">Fer</option></select></label>
            <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={receivableRemark} onChange={(e) => setReceivableRemark(e.target.value)} placeholder="Optional notes" /></label>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}><button type="submit" style={styles.submit}>Save Record</button><button type="button" style={styles.cancel} onClick={() => { resetReceivableForm(); setReceivableFormOpen(false); }}>Cancel</button></div>
        </form>}
        <div style={{ ...styles.tableWrap, marginTop: 14 }}><table style={{ ...styles.table, minWidth: 820 }}><thead><tr>{["Person", "Date", "Amount Owed", "Received", "Outstanding", "Belongs To", "Remark", "Actions"].map((heading) => <th key={heading} style={styles.th}>{heading}</th>)}</tr></thead><tbody>
          {receivables.filter((item) => activeView === "NATYEX" || item.owner === activeView).sort((a, b) => b.date.localeCompare(a.date)).map((item) => <tr key={item.id}><td style={styles.td}>{item.person}</td><td style={styles.td}>{item.date}</td><td style={styles.td}>{money(item.amount)}</td><td style={styles.td}>{money(item.received)}</td><td style={styles.td}>{money(Math.max(0, item.amount - item.received))}</td><td style={styles.td}>{item.owner}</td><td style={styles.td}>{item.remark || "—"}</td><td style={styles.td}><div style={{ display: "flex", gap: 10 }}><button type="button" onClick={() => editReceivable(item)} style={{ border: 0, background: "transparent", color: "#526d61", cursor: "pointer" }}>Edit</button><button type="button" onClick={() => deleteReceivable(item.id)} style={{ border: 0, background: "transparent", color: "#a56c62", cursor: "pointer" }}>Delete</button></div></td></tr>)}
          {receivables.filter((item) => activeView === "NATYEX" || item.owner === activeView).length === 0 && <tr><td colSpan={8} style={{ ...styles.td, textAlign: "center", padding: 24 }}>No money owed records yet.</td></tr>}
        </tbody></table></div>
        <p style={{ ...styles.muted, marginTop: 10 }}>Recording money owed does not change bank balances or create an income transaction. Update Amount Received when someone pays you.</p>
      </div>
    </>;
  }

  function renderTransactions() {
    const shownBankAccounts = transactionAccountFilter === "All Accounts" ? bankAccounts : bankAccounts.filter((name) => name === transactionAccountFilter);
    const shownWalletAccounts = transactionAccountFilter === "All Accounts" ? walletAccounts : walletAccounts.filter((name) => name === transactionAccountFilter);
    return <>
      <div style={{ ...styles.panel, marginBottom: 16 }}>
        <button type="button" aria-expanded={accountBalancesOpen} onClick={() => setAccountBalancesOpen((open) => !open)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, border: 0, padding: 0, background: "transparent", cursor: "pointer", textAlign: "left" }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: "#526d61" }}>Account Balances</span>
          <span aria-hidden="true" style={{ color: "#718b83", fontSize: 18 }}>{accountBalancesOpen ? "⌄" : "›"}</span>
        </button>
        {accountBalancesOpen && <div style={{ borderTop: "1px solid #edf0eb", paddingTop: 12, marginTop: 12 }}>
          <div style={{ marginTop: 2 }}>
            {shownBankAccounts.length > 0 && <div style={{ marginBottom: shownWalletAccounts.length > 0 ? 18 : 0 }}>
              {transactionAccountFilter === "All Accounts" && <div style={{ fontSize: 11, color: "#718b83", fontWeight: 700, marginBottom: 8 }}>BANK ACCOUNTS</div>}
              {renderBalanceCards(shownBankAccounts)}
              {transactionAccountFilter === "All Accounts" && <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 10 }}><span style={styles.muted}>Combined bank balances</span><strong style={{ color: "#526d61" }}>RM {money(bankAccounts.reduce((sum, name) => sum + (balances[name] || 0), 0))}</strong></div>}
            </div>}
            {shownWalletAccounts.length > 0 && <div>
              {transactionAccountFilter === "All Accounts" && <div style={{ fontSize: 11, color: "#718b83", fontWeight: 700, marginBottom: 8 }}>CASH / E-WALLET</div>}
              {renderBalanceCards(shownWalletAccounts)}
              {transactionAccountFilter === "All Accounts" && <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 10 }}><span style={styles.muted}>Combined cash & e-wallet balances</span><strong style={{ color: "#526d61" }}>RM {money(walletAccounts.reduce((sum, name) => sum + (balances[name] || 0), 0))}</strong></div>}
            </div>}
          </div>
        </div>}
      </div>
      <div style={styles.subTabs}>{transactionTabs.map((tab) => <button key={tab} type="button" onClick={() => setActiveTransactionTab(tab)} style={{ ...styles.subTab, ...(activeTransactionTab === tab ? styles.activeSubTab : {}) }}>{tab}</button>)}</div>
      {activeTransactionTab === "Transaction History" && <>
      <div style={styles.panel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
          <div><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Transaction History</h3><p style={{ ...styles.muted, margin: 0 }}>{activeView} · {accountFilteredTransactions.length} records</p></div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "end" }}>
            <label style={styles.field}><span style={styles.fieldLabel}>Account Filter</span><select style={styles.input} value={transactionAccountFilter} onChange={(e) => setTransactionAccountFilter(e.target.value)}><option value="All Accounts">All Accounts</option>{accounts.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
            <label style={styles.field}><span style={styles.fieldLabel}>Month</span><input style={styles.input} type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} /></label>
          </div>
        </div>
        <div style={{ ...styles.tableWrap, marginTop: 18 }}>
          <table style={{ ...styles.table, minWidth: 680 }}>
            <thead><tr>{["Date", "Type", "Amount (RM)", "Category", "Account / Transfer", "Actions", "Remark"].map((heading) => <th key={heading} style={styles.th}>{heading}</th>)}</tr></thead>            <tbody>{accountFilteredTransactions.length === 0 ? <tr><td colSpan={7} style={{ ...styles.td, textAlign: "center", padding: 28 }}>No transactions found for this account and month.</td></tr> :
              accountFilteredTransactions.map((item) => <tr key={item.id}>
                <td style={styles.td}>{item.date}</td><td style={styles.td}>{item.type}</td><td style={styles.td}>{money(item.amount)}</td>
                <td style={styles.td}>{item.category}</td>
                <td style={styles.td}>{item.type === "Transfer" ? `${item.fromAccount} → ${item.toAccount}` : item.account || "—"}</td>
                <td style={styles.td}><div style={{ display: "flex", gap: 10, whiteSpace: "nowrap" }}>
                  {item.mbtsPaymentId ? <span style={{ color: "#8a938d", fontSize: 11 }}>Managed in MBTS</span> : <><button type="button" onClick={() => editTransaction(item)} style={{ border: 0, background: "transparent", color: "#526d61", cursor: "pointer" }}>Edit</button>
                  <button type="button" onClick={() => deleteTransaction(item.id)} style={{ border: 0, background: "transparent", color: "#a56c62", cursor: "pointer" }}>Delete</button></>}
                </div></td>
                <td style={styles.td}>{item.remark || "—"}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </div>
      </>}
      {activeTransactionTab === "Monthly Fixed Expenses" && <>
      <div style={{ ...styles.panel, marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Monthly Fixed Expenses</h3><p style={{ ...styles.muted, margin: 0 }}>Update the preset amounts and accounts. Select the payment date, then mark each item as paid.</p></div>
          <label style={styles.field}><span style={styles.fieldLabel}>Month</span><input style={styles.input} type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} /></label>
        </div>
        <div style={styles.tableWrap}><table style={{ ...styles.table, minWidth: 900 }}>
          <thead><tr><th style={styles.th}>Fixed Expense</th><th style={styles.th}>Amount (RM)</th><th style={styles.th}>Account</th><th style={styles.th}>Payment Date</th><th style={styles.th}>Payment Status</th><th style={styles.th}>Action</th></tr></thead>
          <tbody>{fixedExpenses.map((item) => {
            const paid = alreadyAddedFixedIds.has(item.id);
            const paymentDate = fixedPaymentDates[item.id] || defaultFixedPaymentDate(item.id, filterMonth, transactions);
            const canMarkPaid = !paid && filterMonth === localToday().slice(0, 7) && paymentDate.startsWith(filterMonth);
            const paidTransaction = transactions.find((transaction) => transaction.fixedItemId === item.id && transaction.date.startsWith(filterMonth));
            return <tr key={item.id}>
              <td style={{ ...styles.td, minWidth: 170, fontWeight: 600 }}>{item.name}</td>
              <td style={{ ...styles.td, minWidth: 110 }}><input aria-label={item.name + " amount"} style={styles.compactInput} type="number" min="0" step="0.01" placeholder="0.00" value={item.amount} onChange={(e) => updateFixedExpense(item.id, "amount", e.target.value)} /></td>
              <td style={{ ...styles.td, minWidth: 150 }}><select aria-label={item.name + " account"} style={styles.compactInput} value={item.account} onChange={(e) => updateFixedExpense(item.id, "account", e.target.value)}><option value="">Choose account</option>{accounts.map((name) => <option key={name} value={name}>{name}</option>)}</select></td>
              <td style={{ ...styles.td, minWidth: 140 }}><input aria-label={item.name + " payment date"} style={styles.compactInput} type="date" value={paymentDate} disabled={paid || filterMonth !== localToday().slice(0, 7)} onChange={(e) => setFixedPaymentDates((current) => ({ ...current, [item.id]: e.target.value }))} /></td>
              <td style={styles.td}><span style={{ color: paid ? "#718b83" : "#a0aaa3", fontWeight: 600 }}>{paid ? `Paid · ${paidTransaction?.date || "Recorded"}` : "Unpaid"}</span></td>
              <td style={styles.td}><div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 7 }}>
                <button type="button" disabled={!canMarkPaid} style={{ ...styles.submit, opacity: canMarkPaid ? 1 : 0.45, cursor: canMarkPaid ? "pointer" : "not-allowed", whiteSpace: "nowrap" }} onClick={() => markFixedExpensePaid(item.id)}>{paid ? "Paid ✓" : "✓ Mark as Paid"}</button>
                {paidTransaction && <button type="button" onClick={() => undoFixedExpensePayment(item.id, paidTransaction.id)} style={{ border: "1px solid #e6e7df", borderRadius: 8, padding: "7px 10px", background: "#fff", color: "#a56c62", fontSize: 11, cursor: "pointer", whiteSpace: "nowrap" }}>↶ Undo Payment</button>}
              </div></td>
            </tr>;
          })}</tbody>
        </table></div>
        <div style={{ borderTop: "1px solid #edf0eb", marginTop: 22, paddingTop: 16, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <span style={styles.muted}>Combined monthly fixed expenses</span>
          <strong style={{ color: "#526d61" }}>RM {money(fixedExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0))}</strong>
        </div>
        {filterMonth !== localToday().slice(0, 7) && <p style={{ ...styles.muted, marginTop: 12 }}>You can view previous months here. Mark as Paid is available for the current month only.</p>}
      </div>
      </>}
    </>;
  }

  function budgetForm(isModal = false) {
    return <form onSubmit={saveBudget}>
      <div style={styles.formGrid}>
        <label style={styles.field}><span style={styles.fieldLabel}>Expense Category</span><select style={styles.input} value={budgetCategory} onChange={(e) => setBudgetCategory(e.target.value)} required>
          <option value="">Choose category</option>
          {expenseCategories.filter((name) => !monthlyBudgets.some((item) => item.category === name && item.id !== editingBudgetId)).map((name) => <option key={name} value={name}>{name}</option>)}
          {editingBudgetId !== null && budgetCategory && <option value={budgetCategory}>{budgetCategory}</option>}
        </select></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Monthly Budget (RM)</span><input style={styles.input} type="number" min="0.01" step="0.01" placeholder="0.00" value={budgetAmount} onChange={(e) => setBudgetAmount(e.target.value)} required /></label>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 15 }}>
        <button type="submit" style={styles.submit}>Save Changes</button>
        <button type="button" style={styles.cancel} onClick={isModal ? closeEditModal : cancelBudgetEdit}>Cancel</button>
      </div>
    </form>;
  }

  function renderBudget() {
    return <>
      <div style={styles.subTabs}>{budgetTabs.map((tab) => <button key={tab} type="button" onClick={() => setActiveBudgetTab(tab)} style={{ ...styles.subTab, ...(activeBudgetTab === tab ? styles.activeSubTab : {}) }}>{tab}</button>)}</div>
      {activeBudgetTab === "Monthly Budget" && <div style={styles.panel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
          <div><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Monthly Budget</h3><p style={{ ...styles.muted, margin: 0 }}>Set your reusable household budget. The same limits apply every month.</p></div>
        </div>
        {editingBudgetId === null && <form onSubmit={saveBudget}>
          <div style={styles.formGrid}>
            <label style={styles.field}><span style={styles.fieldLabel}>Expense Category</span><select style={styles.input} value={budgetCategory} onChange={(e) => setBudgetCategory(e.target.value)} required><option value="">Choose category</option>{expenseCategories.filter((name) => !monthlyBudgets.some((item) => item.category === name)).map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
            <label style={styles.field}><span style={styles.fieldLabel}>Monthly Budget (RM)</span><input style={styles.input} type="number" min="0.01" step="0.01" placeholder="0.00" value={budgetAmount} onChange={(e) => setBudgetAmount(e.target.value)} required /></label>
          </div>
          <div style={{ marginTop: 15 }}><button type="submit" style={styles.submit}>Add Budget</button></div>
        </form>}
        <div style={{ marginTop: 24 }}><h4 style={{ fontSize: 13, margin: "0 0 12px" }}>Budget Overview</h4>
          <div style={styles.metricGrid}>
            <div style={styles.metricCard}><div style={styles.metricLabel}>Total Budget</div><div style={styles.metricValue}>RM {money(totalBudget)}</div></div>
            <div style={styles.metricCard}><div style={styles.metricLabel}>Actual Expenses</div><div style={styles.metricValue}>RM {money(actualHouseholdExpenses)}</div></div>
            <div style={styles.metricCard}><div style={styles.metricLabel}>Remaining Budget</div><div style={{ ...styles.metricValue, color: budgetRemaining < 0 ? "#b98273" : "#526d61" }}>RM {money(budgetRemaining)}</div></div>
          </div>
          {totalBudget > 0 && <div style={{ marginTop: 18 }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#78847e" }}><span>Budget used</span><strong>{budgetUsage.toFixed(1)}%</strong></div><div style={{ height: 8, borderRadius: 20, background: "#edf0eb", overflow: "hidden", marginTop: 8 }}><div style={{ width: `${Math.min(budgetUsage, 100)}%`, height: "100%", background: budgetUsage > 100 ? "#b98273" : "#718b83" }} /></div></div>}
        </div>
        <div style={{ marginTop: 22 }}><h4 style={{ fontSize: 13, margin: "0 0 12px" }}>Category Budgets</h4>
          {monthlyBudgets.length === 0 ? <p style={{ ...styles.muted, textAlign: "center", padding: 20 }}>No budgets set yet. Add your household budget categories here.</p> :
            <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{["Category", "Budget (RM)", "Actual (RM)", "Remaining (RM)", "Actions"].map((label) => <th key={label} style={styles.th}>{label}</th>)}</tr></thead><tbody>
              {monthlyBudgets.map((item) => {
                const actual = nonClaimExpenseBreakdown.find((entry) => entry.name === item.category)?.total || 0;
                const remaining = item.amount - actual;
                return <tr key={item.id}><td style={styles.td}>{item.category}</td><td style={styles.td}>{money(item.amount)}</td><td style={styles.td}>{money(actual)}</td><td style={{ ...styles.td, color: remaining < 0 ? "#b98273" : "#526d61" }}>{money(remaining)}</td>
                  <td style={styles.td}><div style={{ display: "flex", gap: 10 }}><button type="button" onClick={() => editBudget(item)} style={{ border: 0, background: "transparent", color: "#526d61", cursor: "pointer" }}>Edit</button><button type="button" onClick={() => deleteBudget(item.id)} style={{ border: 0, background: "transparent", color: "#a56c62", cursor: "pointer" }}>Delete</button></div></td></tr>;
              })}
            </tbody></table></div>}
        </div>
      </div>}
      {activeBudgetTab === "Monthly Expenses" && <div style={styles.panel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}><div><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Monthly Expenses</h3><p style={{ ...styles.muted, margin: 0 }}>Actual expenses grouped by category.</p></div><label style={styles.field}><span style={styles.fieldLabel}>Month</span><input style={styles.input} type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} /></label></div>
        {nonClaimExpenseBreakdown.length === 0 ? <p style={{ ...styles.muted, textAlign: "center", padding: 24 }}>No expenses recorded for this month.</p> : <div style={styles.tableWrap}><table style={styles.table}><thead><tr><th style={styles.th}>Expense Category</th><th style={styles.th}>Amount (RM)</th><th style={styles.th}>Share of Expenses</th></tr></thead><tbody>
            {nonClaimExpenseBreakdown.map((item) => <tr key={item.name}><td style={styles.td}>{item.name}</td><td style={styles.td}>{money(item.total)}</td><td style={styles.td}>{actualHouseholdExpenses > 0 ? `${(item.total / actualHouseholdExpenses * 100).toFixed(1)}%` : "—"}</td></tr>)}
            <tr><td style={{ ...styles.td, fontWeight: 700 }}>Total Expenses</td><td style={{ ...styles.td, fontWeight: 700 }}>RM {money(actualHouseholdExpenses)}</td><td style={{ ...styles.td, fontWeight: 700 }}>{actualHouseholdExpenses > 0 ? "100%" : "—"}</td></tr>
          </tbody></table></div>}
        <div style={{ borderTop: "1px solid #edf0eb", marginTop: 22, paddingTop: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
            <div><h4 style={{ fontSize: 14, margin: "0 0 5px" }}>Transactions by Category</h4><p style={{ ...styles.muted, margin: 0 }}>Choose a category to view every expense recorded under it.</p></div>
            <label style={styles.field}><span style={styles.fieldLabel}>Filter by Category</span><select style={styles.input} value={monthlyExpenseCategoryFilter} onChange={(e) => setMonthlyExpenseCategoryFilter(e.target.value)}><option value="All Categories">All Categories</option>{expenseBreakdown.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
          </div>
          {(() => {
            const categoryTransactions = visibleTransactions.filter((item) => item.type === "Expense" && (monthlyExpenseCategoryFilter === "All Categories" ? true : (item.category || "Uncategorised") === monthlyExpenseCategoryFilter));
            const categoryTotal = categoryTransactions.reduce((sum, item) => sum + item.amount, 0);
            return <>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
                <span style={styles.muted}>{monthlyExpenseCategoryFilter} · {categoryTransactions.length} transactions</span>
                <strong style={{ color: "#526d61" }}>Total: RM {money(categoryTotal)}</strong>
              </div>
              <div style={styles.tableWrap}><table style={{ ...styles.table, minWidth: 620 }}><thead><tr>{["Date", "Category", "Amount (RM)", "Account", "Remark"].map((heading) => <th key={heading} style={styles.th}>{heading}</th>)}</tr></thead>
                <tbody>{categoryTransactions.length === 0 ? <tr><td colSpan={5} style={{ ...styles.td, textAlign: "center", padding: 24 }}>No transactions found for this category and month.</td></tr> : categoryTransactions.map((item) => <tr key={item.id}><td style={styles.td}>{item.date}</td><td style={styles.td}>{item.category || "Uncategorised"}</td><td style={styles.td}>{money(item.amount)}</td><td style={styles.td}>{item.account || "—"}</td><td style={styles.td}>{item.remark || "—"}</td></tr>)}</tbody>
              </table></div>
            </>;
          })()}
        </div>
      </div>}
      {activeBudgetTab === "Monthly Reports" && <div style={styles.panel}>
        <div style={{ marginBottom: 16 }}><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Monthly Reports</h3><p style={{ ...styles.muted, margin: 0 }}>{activeView} · {filterMonth}</p></div>
        <div style={styles.metricGrid}><div style={styles.metricCard}><div style={styles.metricLabel}>Total Income</div><div style={styles.metricValue}>RM {money(totals.income)}</div></div><div style={styles.metricCard}><div style={styles.metricLabel}>Total Expenses</div><div style={styles.metricValue}>RM {money(totals.expenses)}</div></div><div style={styles.metricCard}><div style={styles.metricLabel}>Monthly Balance</div><div style={styles.metricValue}>RM {money(totals.income - totals.expenses)}</div></div></div>
        <div style={{ background: "#f7f8f5", borderRadius: 11, padding: 16, marginTop: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}><span style={styles.muted}>Transactions recorded</span><strong style={{ fontSize: 12 }}>{visibleTransactions.length}</strong></div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}><span style={styles.muted}>Budget categories set</span><strong style={{ fontSize: 12 }}>{monthlyBudgets.length}</strong></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span style={styles.muted}>Budget status</span><strong style={{ fontSize: 12, color: totalBudget === 0 ? "#78847e" : budgetRemaining < 0 ? "#b98273" : "#526d61" }}>{totalBudget === 0 ? "No budget set" : budgetRemaining < 0 ? "Over budget" : "Within budget"}</strong></div>
        </div>
      </div>}
    </>;
  }

  function renderBalanceCards(names: string[]) {
    return <div style={styles.metricGrid}>{names.map((name) => <article key={name} style={styles.metricCard}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
        <span style={styles.metricLabel}>{name}</span>
        <button type="button" onClick={() => { setEditingBalance(name); setBalanceInput(String(balances[name] ?? 0)); setEditModal("balance"); }} style={{ border: 0, background: "transparent", color: "#526d61", fontSize: 11, cursor: "pointer" }}>Edit</button>
      </div>
      <div style={styles.metricValue}>RM {money(balances[name] ?? 0)}</div>
    </article>)}</div>;
  }

  function savingsForm(isModal = false) {
    return <form onSubmit={saveSavings}>
      <div style={styles.formGrid}>
        <label style={styles.field}><span style={styles.fieldLabel}>Date</span><input style={styles.input} type="date" value={savingsDate} onChange={(e) => setSavingsDate(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Belongs To</span><select style={styles.input} value={savingsOwner} onChange={(e) => setSavingsOwner(e.target.value as FinanceView)}><option value="NATYEX">NATYEX</option><option value="Yi Xuan">Yi Xuan</option><option value="Fer">Fer</option></select></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Account</span><select style={styles.input} value={savingsAccount} onChange={(e) => setSavingsAccount(e.target.value)} required><option value="">Choose account</option>{accounts.map((name) => <option key={name}>{name}</option>)}</select></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Amount (RM)</span><input style={styles.input} type="number" min="0.01" step="0.01" value={savingsAmount} onChange={(e) => setSavingsAmount(e.target.value)} placeholder="0.00" required /></label>
        <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={savingsRemark} onChange={(e) => setSavingsRemark(e.target.value)} placeholder="Optional notes" /></label>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}><button type="submit" style={styles.submit}>Save Changes</button><button type="button" style={styles.cancel} onClick={isModal ? closeEditModal : resetSavingsForm}>Cancel</button></div>
    </form>;
  }

  function renderSavings() {
    const filteredSavings = savings.filter((item) => activeView === "NATYEX" || item.owner === activeView).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    return <div style={styles.panel}>
      <div style={{ marginBottom: 16 }}><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Savings Records</h3><p style={{ ...styles.muted, margin: 0 }}>Record your savings separately from daily expenses.</p></div>
      <div style={styles.metricGrid}><div style={styles.metricCard}><div style={styles.metricLabel}>Total Savings Records</div><div style={styles.metricValue}>RM {money(totalSavings)}</div></div><div style={styles.metricCard}><div style={styles.metricLabel}>Records</div><div style={styles.metricValue}>{savings.length}</div></div></div>
      {editingSavingsId === null && <form onSubmit={saveSavings} style={{ marginTop: 22 }}>
        <h4 style={{ fontSize: 13, margin: "0 0 12px" }}>Add Savings Record</h4>
        <div style={styles.formGrid}>
          <label style={styles.field}><span style={styles.fieldLabel}>Date</span><input style={styles.input} type="date" value={savingsDate} onChange={(e) => setSavingsDate(e.target.value)} required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Belongs To</span><select style={styles.input} value={savingsOwner} onChange={(e) => setSavingsOwner(e.target.value as FinanceView)}><option value="NATYEX">NATYEX</option><option value="Yi Xuan">Yi Xuan</option><option value="Fer">Fer</option></select></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Account</span><select style={styles.input} value={savingsAccount} onChange={(e) => setSavingsAccount(e.target.value)} required><option value="">Choose account</option>{accounts.map((name) => <option key={name}>{name}</option>)}</select></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Amount (RM)</span><input style={styles.input} type="number" min="0.01" step="0.01" value={savingsAmount} onChange={(e) => setSavingsAmount(e.target.value)} placeholder="0.00" required /></label>
          <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={savingsRemark} onChange={(e) => setSavingsRemark(e.target.value)} placeholder="Optional notes" /></label>
        </div>
        <div style={{ marginTop: 14 }}><button type="submit" style={styles.submit}>Add Savings</button></div>
      </form>}
      <div style={{ marginTop: 24 }}><h4 style={{ fontSize: 13, margin: "0 0 12px" }}>Savings History</h4>
        {filteredSavings.length === 0 ? <p style={{ ...styles.muted, textAlign: "center", padding: 20 }}>No savings records yet.</p> :
          <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{["Date", "Belongs To", "Account", "Amount (RM)", "Remark", "Actions"].map((x) => <th key={x} style={styles.th}>{x}</th>)}</tr></thead><tbody>
            {filteredSavings.map((item) => <tr key={item.id}><td style={styles.td}>{item.date}</td><td style={styles.td}>{item.owner}</td><td style={styles.td}>{item.account}</td><td style={styles.td}>{money(item.amount)}</td><td style={styles.td}>{item.remark || "—"}</td>
              <td style={styles.td}><div style={{ display: "flex", gap: 10 }}><button type="button" onClick={() => editSavings(item)} style={{ border: 0, background: "transparent", color: "#526d61", cursor: "pointer" }}>Edit</button><button type="button" onClick={() => deleteSavings(item.id)} style={{ border: 0, background: "transparent", color: "#a56c62", cursor: "pointer" }}>Delete</button></div></td></tr>)}
          </tbody></table></div>}
      </div>
    </div>;
  }

  function goalForm(isModal = false) {
    return <form onSubmit={saveGoal}>
      <div style={styles.formGrid}>
        <label style={styles.field}><span style={styles.fieldLabel}>Goal Name</span><input style={styles.input} value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="e.g. Emergency Fund" required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Target Amount (RM)</span><input style={styles.input} type="number" min="0.01" step="0.01" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Amount Saved (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={goalSaved} onChange={(e) => setGoalSaved(e.target.value)} placeholder="0.00" /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Target Date</span><input style={styles.input} type="date" value={goalDeadline} onChange={(e) => setGoalDeadline(e.target.value)} /></label>
        <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={goalRemark} onChange={(e) => setGoalRemark(e.target.value)} placeholder="Optional notes" /></label>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}><button type="submit" style={styles.submit}>Save Changes</button><button type="button" style={styles.cancel} onClick={isModal ? closeEditModal : resetGoalForm}>Cancel</button></div>
    </form>;
  }

  function renderGoals() {
    return <div style={styles.panel}>
      <div style={{ marginBottom: 16 }}><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Savings Goals</h3><p style={{ ...styles.muted, margin: 0 }}>Set targets and update how much you have saved towards each goal.</p></div>
      {editingGoalId === null && <form onSubmit={saveGoal}>
        <h4 style={{ fontSize: 13, margin: "0 0 12px" }}>Add Savings Goal</h4>
        <div style={styles.formGrid}>
          <label style={styles.field}><span style={styles.fieldLabel}>Goal Name</span><input style={styles.input} value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="e.g. Emergency Fund" required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Target Amount (RM)</span><input style={styles.input} type="number" min="0.01" step="0.01" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Amount Saved (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={goalSaved} onChange={(e) => setGoalSaved(e.target.value)} placeholder="0.00" /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Target Date</span><input style={styles.input} type="date" value={goalDeadline} onChange={(e) => setGoalDeadline(e.target.value)} /></label>
          <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={goalRemark} onChange={(e) => setGoalRemark(e.target.value)} placeholder="Optional notes" /></label>
        </div>
        <div style={{ marginTop: 14 }}><button type="submit" style={styles.submit}>Add Goal</button></div>
      </form>}
      <div style={{ marginTop: 24 }}><h4 style={{ fontSize: 13, margin: "0 0 12px" }}>Your Goals</h4>
        {goals.length === 0 ? <p style={{ ...styles.muted, textAlign: "center", padding: 20 }}>No savings goals added yet.</p> :
          <div style={styles.metricGrid}>{goals.map((item) => {
            const percentage = item.target > 0 ? item.saved / item.target * 100 : 0;
            return <article key={item.id} style={styles.metricCard}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ fontSize: 14 }}>{item.name}</strong><span style={{ color: "#78847e", fontSize: 10 }}>{percentage.toFixed(1)}%</span></div>
              <div style={{ fontSize: 19, fontWeight: 700, color: "#526d61", margin: "12px 0 4px" }}>RM {money(item.saved)}</div>
              <div style={styles.muted}>Target: RM {money(item.target)}</div>
              <div style={{ height: 7, background: "#edf0eb", borderRadius: 20, overflow: "hidden", marginTop: 12 }}><div style={{ height: "100%", width: `${Math.min(percentage, 100)}%`, background: percentage >= 100 ? "#718b83" : "#b69a62" }} /></div>
              <div style={{ ...styles.muted, marginTop: 9 }}>Target date: {item.deadline || "Not set"}</div>
              {item.remark && <p style={{ ...styles.muted, marginBottom: 0 }}>{item.remark}</p>}
              <div style={{ display: "flex", gap: 12, marginTop: 12 }}><button type="button" onClick={() => editGoal(item)} style={{ border: 0, background: "transparent", color: "#526d61", cursor: "pointer", padding: 0 }}>Edit</button><button type="button" onClick={() => deleteGoal(item.id)} style={{ border: 0, background: "transparent", color: "#a56c62", cursor: "pointer", padding: 0 }}>Delete</button></div>
            </article>;
          })}</div>}
      </div>
    </div>;
  }

  function fdForm(isModal = false) {
    return <form onSubmit={saveFD}>
      <div style={styles.formGrid}>
        <label style={styles.field}><span style={styles.fieldLabel}>Bank</span><input style={styles.input} value={fdBank} onChange={(e) => setFdBank(e.target.value)} placeholder="e.g. Maybank" required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Principal (RM)</span><input style={styles.input} type="number" min="0.01" step="0.01" value={fdPrincipal} onChange={(e) => setFdPrincipal(e.target.value)} placeholder="0.00" required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Start Date</span><input style={styles.input} type="date" value={fdStartDate} onChange={(e) => setFdStartDate(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Maturity Date</span><input style={styles.input} type="date" min={fdStartDate} value={fdMaturityDate} onChange={(e) => setFdMaturityDate(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Annual Interest Rate (%)</span><input style={styles.input} type="number" min="0" step="0.01" value={fdRate} onChange={(e) => setFdRate(e.target.value)} placeholder="e.g. 3.00" required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={fdRemark} onChange={(e) => setFdRemark(e.target.value)} placeholder="Optional notes" /></label>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}><button type="submit" style={styles.submit}>Save Changes</button><button type="button" style={styles.cancel} onClick={isModal ? closeEditModal : resetFDForm}>Cancel</button></div>
    </form>;
  }

  function renderFixedDeposits() {
    const activeFDs = fixedDeposits.filter((item) => item.maturityDate >= today());
    const maturedFDs = fixedDeposits.filter((item) => item.maturityDate < today());
    return <div style={styles.panel}>
      <div style={{ marginBottom: 16 }}><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Fixed Deposits</h3><p style={{ ...styles.muted, margin: 0 }}>Track each fixed deposit separately. Principal is not recorded as an expense.</p></div>
      <div style={styles.metricGrid}>
        <div style={styles.metricCard}><div style={styles.metricLabel}>Total FD Principal</div><div style={styles.metricValue}>RM {money(totalFDPrincipal)}</div></div>
        <div style={styles.metricCard}><div style={styles.metricLabel}>Active FDs</div><div style={styles.metricValue}>{activeFDs.length}</div></div>
        <div style={styles.metricCard}><div style={styles.metricLabel}>Matured FDs</div><div style={styles.metricValue}>{maturedFDs.length}</div></div>
      </div>
      {editingFdId === null && <form onSubmit={saveFD} style={{ marginTop: 22 }}>
        <h4 style={{ fontSize: 13, margin: "0 0 12px" }}>Add Fixed Deposit</h4>
        <div style={styles.formGrid}>
          <label style={styles.field}><span style={styles.fieldLabel}>Bank</span><input style={styles.input} value={fdBank} onChange={(e) => setFdBank(e.target.value)} placeholder="e.g. Maybank" required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Principal (RM)</span><input style={styles.input} type="number" min="0.01" step="0.01" value={fdPrincipal} onChange={(e) => setFdPrincipal(e.target.value)} placeholder="0.00" required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Start Date</span><input style={styles.input} type="date" value={fdStartDate} onChange={(e) => setFdStartDate(e.target.value)} required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Maturity Date</span><input style={styles.input} type="date" min={fdStartDate} value={fdMaturityDate} onChange={(e) => setFdMaturityDate(e.target.value)} required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Annual Interest Rate (%)</span><input style={styles.input} type="number" min="0" step="0.01" value={fdRate} onChange={(e) => setFdRate(e.target.value)} placeholder="e.g. 3.00" required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={fdRemark} onChange={(e) => setFdRemark(e.target.value)} placeholder="Optional notes" /></label>
        </div>
        <div style={{ marginTop: 14 }}><button type="submit" style={styles.submit}>Add Fixed Deposit</button></div>
      </form>}
      <div style={{ marginTop: 24 }}><h4 style={{ fontSize: 13, margin: "0 0 12px" }}>Fixed Deposit Records</h4>
        {fixedDeposits.length === 0 ? <p style={{ ...styles.muted, textAlign: "center", padding: 20 }}>No fixed deposits recorded yet.</p> :
          <div style={styles.tableWrap}><table style={{ ...styles.table, minWidth: 900 }}><thead><tr>{["Bank", "Principal (RM)", "Start Date", "Maturity Date", "Rate", "Est. Interest (RM)", "Status", "Actions"].map((x) => <th key={x} style={styles.th}>{x}</th>)}</tr></thead><tbody>
            {fixedDeposits.slice().sort((a, b) => a.maturityDate.localeCompare(b.maturityDate)).map((item) => {
              const days = Math.max(0, (new Date(`${item.maturityDate}T00:00:00`).getTime() - new Date(`${item.startDate}T00:00:00`).getTime()) / 86400000);
              const interest = item.principal * (item.rate / 100) * (days / 365);
              const matured = item.maturityDate < today();
              return <tr key={item.id}><td style={styles.td}>{item.bank}</td><td style={styles.td}>{money(item.principal)}</td><td style={styles.td}>{item.startDate}</td><td style={styles.td}>{item.maturityDate}</td><td style={styles.td}>{item.rate.toFixed(2)}%</td><td style={styles.td}>{money(interest)}</td><td style={styles.td}><span style={{ color: matured ? "#a56c62" : "#526d61" }}>{matured ? "Matured" : "Active"}</span></td>
                <td style={styles.td}><div style={{ display: "flex", gap: 10 }}><button type="button" onClick={() => editFD(item)} style={{ border: 0, background: "transparent", color: "#526d61", cursor: "pointer" }}>Edit</button><button type="button" onClick={() => deleteFD(item.id)} style={{ border: 0, background: "transparent", color: "#a56c62", cursor: "pointer" }}>Delete</button></div></td></tr>;
            })}
          </tbody></table></div>}
      </div>
      <p style={{ ...styles.muted, marginTop: 14 }}>Estimated interest uses simple interest based on the number of days. Actual bank interest may differ. Maturity does not automatically create a transfer or income transaction.</p>
    </div>;
  }

  function renderAccounts() {
    return <>
      <div style={styles.subTabs}>{accountTabs.map((tab) => <button key={tab} type="button" onClick={() => setActiveAccountTab(tab)} style={{ ...styles.subTab, ...(activeAccountTab === tab ? styles.activeSubTab : {}) }}>{tab}</button>)}</div>
      {activeAccountTab === "Savings" && renderSavings()}
      {activeAccountTab === "Savings Goals" && renderGoals()}
      {activeAccountTab === "Fixed Deposit" && renderFixedDeposits()}
    </>;
  }

  function epfForm(_isEdit = false) {
    return <form onSubmit={saveEpf}>
      <div style={styles.formGrid}>
        <label style={styles.field}><span style={styles.fieldLabel}>Record Date</span><input style={styles.input} type="date" value={epfDate} onChange={(e) => setEpfDate(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Member</span><select style={styles.input} value={epfMember} onChange={(e) => setEpfMember(e.target.value as "Yi Xuan" | "Fer")}><option value="Yi Xuan">Yi Xuan</option><option value="Fer">Fer</option></select></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Total Contribution (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={epfTotalContribution} onChange={(e) => setEpfTotalContribution(e.target.value)} placeholder="0.00" required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Adjustment Type</span><select style={styles.input} value={epfAdjustmentMode} onChange={(e) => setEpfAdjustmentMode(e.target.value as "rate" | "amount")}><option value="amount">Fixed Amount (RM)</option><option value="rate">Percentage (%)</option></select></label>
        <label style={styles.field}><span style={styles.fieldLabel}>{epfAdjustmentMode === "rate" ? "Adjustment (%)" : "Adjustment (RM)"}</span><input style={styles.input} type="number" step="0.01" value={epfAdjustmentValue} onChange={(e) => setEpfAdjustmentValue(e.target.value)} placeholder="0" /></label>
        <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={epfRemark} onChange={(e) => setEpfRemark(e.target.value)} placeholder="Optional notes" /></label>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 20 }}><button type="submit" style={styles.submit}>{editingEpfId === null ? "Save EPF Record" : "Save Changes"}</button><button type="button" style={styles.cancel} onClick={closeEditModal}>Cancel</button></div>
    </form>;
  }

  function renderEPF() {
    const sortedRecords = epfRecords.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    return <div style={styles.panel}>
      <div style={{ marginBottom: 16 }}><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>EPF Savings</h3><p style={{ ...styles.muted, margin: 0 }}>Balances are calculated automatically from each member's opening balance, contributions and adjustments.</p></div>
      <div style={styles.metricGrid}>
        {(["Yi Xuan", "Fer"] as const).map((member) => <article key={member} style={styles.metricCard}>
          <div style={styles.metricLabel}>{member} · Current EPF Balance</div><div style={styles.metricValue}>RM {money(latestEpfByMember[member]?.balanceAfterRecord ?? epfOpeningBalances[member])}</div>
          <div style={styles.muted}>{latestEpfByMember[member]?.date ?? "Opening balance"}</div>
          <label style={{ ...styles.field, marginTop: 12 }}><span style={styles.fieldLabel}>Opening Balance (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={epfOpeningInputs[member]} onChange={(e) => setEpfOpeningInputs((current) => ({ ...current, [member]: e.target.value }))} placeholder="Enter current balance once" /></label>
          <button type="button" style={{ ...styles.cancel, marginTop: 8 }} onClick={() => saveEpfOpeningBalance(member)}>Save Opening Balance</button>
        </article>)}
        <article style={styles.metricCard}><div style={styles.metricLabel}>Combined EPF Balance</div><div style={styles.metricValue}>RM {money(combinedEpfBalance)}</div><div style={styles.muted}>Yi Xuan + Fer</div></article>
      </div>
      <div style={{ marginTop: 20, padding: 15, background: "#f7f8f5", borderRadius: 11 }}><div style={styles.metricGrid}><div><div style={styles.metricLabel}>Total Contributions Recorded</div><strong style={{ display: "block", marginTop: 5, fontSize: 16 }}>RM {money(totalEpfContributions)}</strong></div><div><div style={styles.metricLabel}>Total Records</div><strong style={{ display: "block", marginTop: 5, fontSize: 16 }}>{epfRecords.length}</strong></div></div></div>
      {editingEpfId === null && <div style={{ marginTop: 22 }}><button type="button" style={styles.submit} onClick={() => { resetEpfForm(); setEditModal("epf"); }}>+ Add Monthly EPF Record</button></div>}
      <div style={{ marginTop: 26 }}><h4 style={{ fontSize: 13, margin: "0 0 12px" }}>EPF Records</h4>
        {sortedRecords.length === 0 ? <p style={{ ...styles.muted, textAlign: "center", padding: 24 }}>No EPF records yet. Set each opening balance, then add the first record.</p> :
          <div style={styles.tableWrap}><table style={{ ...styles.table, minWidth: 900 }}><thead><tr>{["Date", "Member", "Total Contribution (RM)", "Adjustment", "Balance After Record (RM)", "Remark", "Actions"].map((heading) => <th key={heading} style={styles.th}>{heading}</th>)}</tr></thead><tbody>
            {sortedRecords.map((item) => <tr key={item.id}><td style={styles.td}>{item.date}</td><td style={styles.td}>{item.member}</td><td style={styles.td}>{money(item.totalContribution)}</td><td style={styles.td}>{item.legacySnapshot ? "Legacy balance snapshot" : `${item.adjustmentMode === "rate" ? `${item.adjustmentValue}%` : `RM ${money(item.adjustmentValue)}`} (${item.adjustmentAmount < 0 ? "−" : "+"}RM ${money(Math.abs(item.adjustmentAmount))})`}</td><td style={{ ...styles.td, fontWeight: 700 }}>{money(item.balanceAfterRecord)}</td><td style={styles.td}>{item.remark || "—"}</td><td style={styles.td}><div style={{ display: "flex", gap: 10 }}><button type="button" onClick={() => editEpf(item)} style={{ border: 0, background: "transparent", color: "#526d61", cursor: "pointer" }}>Edit</button><button type="button" onClick={() => deleteEpf(item.id)} style={{ border: 0, background: "transparent", color: "#a56c62", cursor: "pointer" }}>Delete</button></div></td></tr>)}
          </tbody></table></div>}
      </div>
      <p style={{ ...styles.muted, marginTop: 16 }}>Older records imported from the previous version keep their saved balance snapshots so historical figures are not lost. New records use automatic calculations. EPF records do not change Finance transactions or bank account balances.</p>
    </div>;
  }

  function loanForm() {
    return <form onSubmit={saveLoan}>
      <div style={styles.formGrid}>
        <label style={styles.field}><span style={styles.fieldLabel}>Bank / Lender</span><input style={styles.input} value={loanBank} onChange={(e) => setLoanBank(e.target.value)} placeholder="e.g. Maybank" required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Loan Start Date</span><input style={styles.input} type="date" value={loanStartDate} onChange={(e) => setLoanStartDate(e.target.value)} /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Original Loan Amount (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={loanOriginalAmount} onChange={(e) => setLoanOriginalAmount(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Current Interest Rate (% p.a.)</span><input style={styles.input} type="number" min="0" step="0.01" value={loanInterestRate} onChange={(e) => setLoanInterestRate(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Monthly Repayment (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={loanMonthlyRepayment} onChange={(e) => setLoanMonthlyRepayment(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Current Outstanding Balance (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={loanCurrentBalance} onChange={(e) => setLoanCurrentBalance(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Last Updated</span><input style={styles.input} type="date" value={loanBalanceDate} onChange={(e) => setLoanBalanceDate(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Extra Monthly Payment (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={loanExtraPayment} onChange={(e) => setLoanExtraPayment(e.target.value)} placeholder="Optional" /></label>
        <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={loanRemark} onChange={(e) => setLoanRemark(e.target.value)} placeholder="Optional notes, e.g. Full flexi loan" /></label>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}><button type="submit" style={styles.submit}>Save Loan Details</button><button type="button" style={styles.cancel} onClick={closeEditModal}>Cancel</button></div>
    </form>;
  }

  function repaymentForm() {
    return <form onSubmit={saveRepayment}>
      <div style={styles.formGrid}>
        <label style={styles.field}><span style={styles.fieldLabel}>Payment Date</span><input style={styles.input} type="date" value={repaymentDate} onChange={(e) => setRepaymentDate(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Monthly Repayment (RM)</span><input style={styles.input} type="number" min="0.01" step="0.01" value={repaymentAmount} onChange={(e) => setRepaymentAmount(e.target.value)} required /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Extra Payment (RM · Optional)</span><input style={styles.input} type="number" min="0" step="0.01" value={repaymentExtraPayment} onChange={(e) => setRepaymentExtraPayment(e.target.value)} placeholder="0.00" /></label>
        <label style={styles.field}><span style={styles.fieldLabel}>Outstanding Balance After Payment (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={repaymentBalanceAfter} onChange={(e) => setRepaymentBalanceAfter(e.target.value)} placeholder="Optional" /></label>
        <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={repaymentRemark} onChange={(e) => setRepaymentRemark(e.target.value)} placeholder="Optional notes" /></label>
      </div>
      <p style={{ ...styles.muted, marginTop: 10 }}>The balance entered here is saved as a historical record only. Update the current balance separately under Loan Details.</p>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}><button type="submit" style={styles.submit}>{editingRepaymentId === null ? "Add Repayment" : "Save Changes"}</button><button type="button" style={styles.cancel} onClick={closeEditModal}>Cancel</button></div>
    </form>;
  }

  function renderHomeLoan() {
    const sortedRepayments = repayments.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    const repaymentTotal = repayments.reduce((sum, item) => sum + item.amount + (item.extraPayment || 0), 0);
    const extraTotal = repayments.reduce((sum, item) => sum + (item.extraPayment || 0), 0);

    return <>
      <div style={styles.panel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>          <div><h3 style={{ fontSize: 16, margin: "0 0 5px" }}>Home Loan Tracking</h3><p style={{ ...styles.muted, margin: 0 }}>Track your mortgage details, repayment history and current outstanding balance.</p></div>
          <button type="button" style={styles.submit} onClick={editLoan}>{homeLoan.bank ? "Edit Loan Details" : "Set Up Home Loan"}</button>
        </div>

        {!homeLoan.bank ? (
          <p style={{ ...styles.muted, textAlign: "center", padding: 24 }}>No home loan details added yet. Select “Set Up Home Loan” to begin.</p>
        ) : <>
          <div style={styles.metricGrid}>
            <article style={styles.metricCard}><div style={styles.metricLabel}>Current Outstanding Balance</div><div style={styles.metricValue}>RM {money(homeLoan.currentBalance)}</div><div style={styles.muted}>As at {homeLoan.balanceDate || "Not specified"}</div></article>
            <article style={styles.metricCard}><div style={styles.metricLabel}>Monthly Repayment</div><div style={styles.metricValue}>RM {money(homeLoan.monthlyRepayment)}</div><div style={styles.muted}>{homeLoan.bank}</div></article>
            <article style={styles.metricCard}><div style={styles.metricLabel}>Interest Rate</div><div style={styles.metricValue}>{homeLoan.interestRate.toFixed(2)}%</div><div style={styles.muted}>Per annum</div></article>
            <article style={styles.metricCard}><div style={styles.metricLabel}>Extra Monthly Payment</div><div style={styles.metricValue}>RM {money(homeLoan.extraMonthlyPayment)}</div><div style={styles.muted}>Additional payment setting</div></article>
          </div>
          <div style={{ marginTop: 18, padding: 15, background: "#f7f8f5", borderRadius: 11 }}>
            <div style={styles.metricGrid}>
              <div><div style={styles.metricLabel}>Original Loan Amount</div><strong style={{ display: "block", marginTop: 5, fontSize: 15 }}>RM {money(homeLoan.originalAmount)}</strong></div>
              <div><div style={styles.metricLabel}>Loan Start Date</div><strong style={{ display: "block", marginTop: 5, fontSize: 15 }}>{homeLoan.loanStartDate || "—"}</strong></div>
              <div><div style={styles.metricLabel}>Total Repayments Recorded</div><strong style={{ display: "block", marginTop: 5, fontSize: 15 }}>RM {money(repaymentTotal)}</strong></div>
            </div>
            {homeLoan.remark && <p style={{ ...styles.muted, marginBottom: 0, marginTop: 12 }}>Remark: {homeLoan.remark}</p>}
          </div>
        </>}
      </div>

      <div style={{ ...styles.panel, marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div><h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Repayment Records</h3><p style={{ ...styles.muted, margin: 0 }}>Record each monthly repayment separately from Finance transactions.</p></div>
          <button type="button" style={styles.submit} onClick={() => { resetRepaymentForm(); setEditModal("repayment"); }}>+ Add Repayment</button>
        </div>
        <div style={{ ...styles.metricGrid, marginTop: 16 }}>          <div style={styles.metricCard}><div style={styles.metricLabel}>Total Repayments</div><div style={styles.metricValue}>RM {money(repaymentTotal)}</div></div>
          <div style={styles.metricCard}><div style={styles.metricLabel}>Extra Payments Recorded</div><div style={styles.metricValue}>RM {money(extraTotal)}</div></div>
        </div>
        <div style={{ marginTop: 18 }}>
          {sortedRepayments.length === 0 ? <p style={{ ...styles.muted, textAlign: "center", padding: 22 }}>No repayment records yet.</p> :
            <div style={styles.tableWrap}><table style={{ ...styles.table, minWidth: 850 }}>
              <thead><tr>{["Payment Date", "Monthly Repayment (RM)", "Extra Payment (RM)", "Outstanding Balance After Payment (RM)", "Remark", "Actions"].map((heading) => <th key={heading} style={styles.th}>{heading}</th>)}</tr></thead>
              <tbody>{sortedRepayments.map((item) => <tr key={item.id}>
                <td style={styles.td}>{item.date}</td><td style={styles.td}>{money(item.amount)}</td><td style={styles.td}>{money(item.extraPayment || 0)}</td><td style={styles.td}>{item.balanceAfterPayment == null ? "—" : money(item.balanceAfterPayment)}</td><td style={styles.td}>{item.remark || "—"}</td>
                <td style={styles.td}><div style={{ display: "flex", gap: 10 }}><button type="button" onClick={() => editRepayment(item)} style={{ border: 0, background: "transparent", color: "#526d61", cursor: "pointer" }}>Edit</button><button type="button" onClick={() => deleteRepayment(item.id)} style={{ border: 0, background: "transparent", color: "#a56c62", cursor: "pointer" }}>Delete</button></div></td>
              </tr>)}</tbody>
            </table></div>}
        </div>
      </div>

      <div style={{ ...styles.panel, marginTop: 16 }}>
        <h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Home Loan Simulator</h3>
        <p style={{ ...styles.muted, margin: "0 0 18px" }}>Estimate how additional monthly payments may affect your repayment period and interest. This simulation does not change your actual loan records.</p>
        {!homeLoan.bank || homeLoan.currentBalance <= 0 || homeLoan.monthlyRepayment <= 0 ? (
          <p style={{ ...styles.muted, padding: 16, textAlign: "center" }}>Enter your loan details and current outstanding balance to use the simulator.</p>
        ) : <>
          <div style={styles.formGrid}>
            <label style={styles.field}><span style={styles.fieldLabel}>Additional Monthly Payment (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={simExtraPayment} onChange={(e) => setSimExtraPayment(e.target.value)} /></label>
            <label style={styles.field}><span style={styles.fieldLabel}>Simulation Start Date</span><input style={styles.input} type="date" value={simStartDate} onChange={(e) => setSimStartDate(e.target.value)} /></label>
          </div>
          <div style={{ ...styles.metricGrid, marginTop: 18 }}>
            <article style={styles.metricCard}><div style={styles.metricLabel}>Estimated Payoff · Current Payment</div><div style={styles.metricValue}>{simulation.standard.payoffDate}</div><div style={styles.muted}>{simulation.standard.months ? `${simulation.standard.months} months` : "Unable to calculate"}</div></article>
            <article style={styles.metricCard}><div style={styles.metricLabel}>Estimated Payoff · With Extra</div><div style={styles.metricValue}>{simulation.withExtra.payoffDate}</div><div style={styles.muted}>{simulation.withExtra.months ? `${simulation.withExtra.months} months` : "Unable to calculate"}</div></article>
            <article style={styles.metricCard}><div style={styles.metricLabel}>Estimated Time Saved</div><div style={styles.metricValue}>{simulation.monthsSaved} months</div><div style={styles.muted}>{simulation.standard.status === "ok" && simulation.withExtra.status === "ok" ? "Compared with regular repayment" : "Available when both scenarios can be calculated"}</div></article>
            <article style={styles.metricCard}><div style={styles.metricLabel}>Estimated Interest Saved</div><div style={styles.metricValue}>RM {money(simulation.interestSaved)}</div><div style={styles.muted}>Estimated difference</div></article>
          </div>
          <div style={{ marginTop: 14, padding: 13, background: "#f7f8f5", borderRadius: 10 }}>
            <p style={{ ...styles.muted, margin: 0 }}>Estimated interest with regular payment: RM {money(simulation.standard.interest)}. With extra payment: RM {money(simulation.withExtra.interest)}. The calculation assumes the current interest rate remains unchanged and does not model bank-specific flexi-loan rules, fees or rate changes.</p>
          </div>
        </>}
      </div>
    </>;
  }

  function renderAssetsLiabilities() {
    const accountTotal = Object.values(balances).reduce((sum, value) => sum + (Number(value) || 0), 0);
    const fdTotal = fixedDeposits.reduce((sum, item) => sum + (Number(item.principal) || 0), 0);
    const autoAssets = accountTotal + fdTotal + combinedEpfBalance;
    const manualAssets = manualPositions.filter((item) => item.type === "Asset").reduce((sum, item) => sum + item.value, 0);
    const manualLiabilities = manualPositions.filter((item) => item.type === "Liability").reduce((sum, item) => sum + item.value, 0);
    const totalAssets = autoAssets + manualAssets;
    const totalLiabilities = homeLoan.currentBalance + manualLiabilities;
    const records = [...manualPositions].sort((a, b) => b.id - a.id);
    return <div style={styles.panel}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}><div><h2 style={{ fontSize: 19, margin: "0 0 6px" }}>Assets & Liabilities</h2><p style={{ ...styles.muted, margin: 0 }}>Automatic totals from Finance records, plus manually tracked items.</p></div><button type="button" style={styles.submit} onClick={() => { resetPositionForm(); setEditModal("asset"); }}>+ Add Asset / Liability</button></div>
      <div style={{ ...styles.metricGrid, marginTop: 20 }}>
        <article style={styles.metricCard}><div style={styles.metricLabel}>Total Assets</div><div style={styles.metricValue}>RM {money(totalAssets)}</div><div style={styles.muted}>Accounts, fixed deposits, EPF and manual assets</div></article>
        <article style={styles.metricCard}><div style={styles.metricLabel}>Total Liabilities</div><div style={styles.metricValue}>RM {money(totalLiabilities)}</div><div style={styles.muted}>Home loan and manual liabilities</div></article>
        <article style={styles.metricCard}><div style={styles.metricLabel}>Net Worth</div><div style={styles.metricValue}>RM {money(totalAssets - totalLiabilities)}</div><div className="text-xs" style={styles.muted}>Assets − Liabilities</div></article>
      </div>
      <div style={{ marginTop: 24 }}><h3 style={{ fontSize: 14, margin: "0 0 12px" }}>Automatically Linked Assets</h3><div style={styles.tableWrap}><table style={styles.table}><thead><tr><th style={styles.th}>Source</th><th style={styles.th}>Amount (RM)</th><th style={styles.th}>How it is calculated</th></tr></thead><tbody>
        <tr><td style={styles.td}>Bank Accounts & Cash / E-wallet</td><td style={styles.td}>{money(accountTotal)}</td><td style={styles.td}>Current account balances</td></tr>
        <tr><td style={styles.td}>Fixed Deposits</td><td style={styles.td}>{money(fdTotal)}</td><td style={styles.td}>Total principal recorded</td></tr>
        <tr><td style={styles.td}>EPF Savings</td><td style={styles.td}>{money(combinedEpfBalance)}</td><td style={styles.td}>Yi Xuan + Fer current EPF balances</td></tr>
        <tr><td style={styles.td}>Home Loan</td><td style={styles.td}>{money(homeLoan.currentBalance)}</td><td style={styles.td}>Current outstanding loan balance (liability)</td></tr>
      </tbody></table></div></div>
      <div style={{ marginTop: 24 }}><h3 style={{ fontSize: 14, margin: "0 0 12px" }}>Manual Assets & Liabilities</h3>{records.length === 0 ? <p style={{ ...styles.muted, padding: 18, textAlign: "center" }}>No additional assets or liabilities recorded yet.</p> : <div style={styles.tableWrap}><table style={styles.table}><thead><tr><th style={styles.th}>Type</th><th style={styles.th}>Name</th><th style={styles.th}>Category</th><th style={styles.th}>Owner</th><th style={styles.th}>Value (RM)</th><th style={styles.th}>Remark</th><th style={styles.th}>Actions</th></tr></thead><tbody>{records.map((item) => <tr key={item.id}><td style={styles.td}>{item.type}</td><td style={styles.td}>{item.name}</td><td style={styles.td}>{item.category}</td><td style={styles.td}>{item.owner}</td><td style={styles.td}>{money(item.value)}</td><td style={styles.td}>{item.remark || "—"}</td><td style={styles.td}><button type="button" style={styles.cancel} onClick={() => editPosition(item)}>Edit</button> <button type="button" style={styles.cancel} onClick={() => deletePosition(item.id)}>Delete</button></td></tr>)}</tbody></table></div>}</div>
      <p style={{ ...styles.muted, marginTop: 16 }}>To avoid double counting, savings records and savings goals are not added separately. Fixed deposits are counted by principal. Property and vehicle values can be entered manually. Do not add bank or EPF balances again as manual assets.</p>
    </div>;
  }

  function modalHeader(title: string, subtitle: string) {
    return <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 18 }}>
      <div><h2 style={{ fontSize: 19, margin: "0 0 5px" }}>{title}</h2><p style={{ ...styles.muted, margin: 0 }}>{subtitle}</p></div>
      <button type="button" aria-label="Close" style={{ border: "1px solid #e6e7df", background: "#fff", color: "#68776f", borderRadius: 8, width: 34, height: 34, fontSize: 19, cursor: "pointer" }} onClick={closeEditModal}>×</button>
    </div>;
  }

  return <>
    <style jsx global>{`
      .finance-page input:focus-visible,
      .finance-page select:focus-visible,
      .finance-page textarea:focus-visible,
      .finance-page button:focus-visible {
        outline: 2px solid #a9b9ad;
        outline-offset: 2px;
      }
      .finance-page input,
      .finance-page select,
      .finance-page textarea {
        border-color: #e6e7df;
      }
    `}</style>
    <main className="finance-page" style={styles.page}>
    <a href="/" className="module-back-button">← Back to Dashboard</a>
    <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end" }}>
      <a href="/finance-backup" style={{ color: "#526d61", fontSize: 12, fontWeight: 600 }}>Finance Data Backup</a>
    </div>
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 20, marginTop: 22 }}>
      <div><p style={styles.eyebrow}>FINANCIAL MANAGEMENT</p><h1 style={styles.title}>Finance</h1><p style={styles.intro}>Shared finances and financial records.</p></div>
      <div style={styles.quickActions}>
        <button type="button" style={{ ...styles.actionButton, background: "#718b83" }} onClick={() => startQuickAction("Income")}>+ Add Income</button>
        <button type="button" style={{ ...styles.actionButton, background: "#b98273" }} onClick={() => startQuickAction("Expense")}>+ Add Expense</button>
        <button type="button" style={{ ...styles.actionButton, background: "#b69a62" }} onClick={() => startQuickAction("Transfer")}>↔ Transfer</button>
      </div>
    </header>

    <section style={styles.section}><div style={styles.panel}>
      <h2 style={{ fontSize: 14, margin: "0 0 12px" }}>Financial View</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{(["Yi Xuan", "Fer", "NATYEX"] as FinanceView[]).map((view) => <button key={view} type="button" onClick={() => setActiveView(view)} style={{ ...styles.tab, ...(activeView === view ? styles.activeTab : {}) }}>{view}</button>)}</div>
    </div></section>

    <section style={styles.section}><nav style={styles.mainTabs} aria-label="Finance sections">{mainTabs.map((tab) => <button key={tab} type="button" onClick={() => setActiveTab(tab)} style={{ ...styles.tab, ...(activeTab === tab ? styles.activeTab : {}) }}>{tab}</button>)}</nav></section>

    <section style={styles.section}>
      {activeTab === "Overview" && renderOverview()}
      {activeTab === "Transactions" && renderTransactions()}
      {activeTab === "Monthly Budget & Reports" && renderBudget()}
      {activeTab === "Savings" && renderAccounts()}
      {activeTab === "EPF Savings" && renderEPF()}
      {activeTab === "Home Loan" && renderHomeLoan()}
      {activeTab === "Assets & Liabilities" && renderAssetsLiabilities()}
    </section>

    <footer style={styles.footer}>NATYEX Finance · Shared Finances and Financial Records</footer>

    {/* Transaction Add / Edit popup */}
    {isFormOpen && <div style={styles.modalOverlay} onMouseDown={(event) => { if (event.target === event.currentTarget) closeTransactionForm(); }}>
      <div style={styles.modal} role="dialog" aria-modal="true" aria-labelledby="transaction-modal-title">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 18 }}>
          <div><h2 id="transaction-modal-title" style={{ fontSize: 19, margin: "0 0 5px" }}>{editingTransactionId !== null ? "Edit Transaction" : `Add ${transactionType}`}</h2><p style={{ ...styles.muted, margin: 0 }}>Enter your transaction details below.</p></div>
          <button type="button" aria-label="Close" style={{ border: "1px solid #e6e7df", background: "#fff", color: "#68776f", borderRadius: 8, width: 34, height: 34, fontSize: 19, cursor: "pointer" }} onClick={closeTransactionForm}>×</button>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>{(["Income", "Expense", "Transfer"] as TransactionType[]).map((type) => <button key={type} type="button" onClick={() => { setTransactionType(type); setCategory(""); setAccount(""); setFromAccount(""); setToAccount(""); }} style={{ ...styles.tab, ...(transactionType === type ? styles.activeTab : {}) }}>{type}</button>)}</div>
        <form onSubmit={saveTransaction}>
          <div style={styles.formGrid}>
            <label style={styles.field}><span style={styles.fieldLabel}>Date</span><input style={styles.input} type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
            <label style={styles.field}><span style={styles.fieldLabel}>Amount (RM)</span><div style={{ display: "flex", gap: 8, alignItems: "center" }}><input style={{ ...styles.input, flex: 1, minWidth: 0 }} type="number" min="0.01" step="0.01" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} required />{transactionType === "Expense" && <button type="button" aria-label="Open calculator" title="Calculator" onClick={() => { setCalculatorExpression(amount && Number.isFinite(Number(amount)) ? amount : "0"); setCalculatorOpen(true); }} style={{ flex: "0 0 46px", width: 46, height: 42, border: "1px solid #e6e7df", borderRadius: 9, background: "#f7f8f5", color: "#526d61", fontSize: 20, cursor: "pointer", display: "grid", placeItems: "center" }}>⌗</button>}</div></label>
            {transactionType === "Expense" && <label style={styles.field}><span style={styles.fieldLabel}>Expense Category</span><select style={styles.input} value={category} onChange={(e) => setCategory(e.target.value)} required><option value="">Choose category</option>{expenseCategories.map((item) => <option key={item} value={item}>{item}</option>)}{editingTransactionId !== null && category && !expenseCategories.includes(category) && <option value={category}>{category}</option>}</select></label>}
            {transactionType === "Income" && <label style={styles.field}><span style={styles.fieldLabel}>Income Category</span><input style={styles.input} list="finance-income-categories" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Salary or Reimbursement" /><datalist id="finance-income-categories"><option value="Salary" /><option value="Reimbursement" /><option value="Other Income" /></datalist></label>}
            {transactionType === "Transfer" ? <>
              <label style={styles.field}><span style={styles.fieldLabel}>From Account</span><select style={styles.input} value={fromAccount} onChange={(e) => setFromAccount(e.target.value)} required><option value="">Choose source account</option>{accounts.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
              <label style={styles.field}><span style={styles.fieldLabel}>To Account</span><select style={styles.input} value={toAccount} onChange={(e) => setToAccount(e.target.value)} required><option value="">Choose destination account</option>{accounts.filter((item) => item !== fromAccount).map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            </> : <label style={styles.field}><span style={styles.fieldLabel}>Account</span><select style={styles.input} value={account} onChange={(e) => setAccount(e.target.value)} required><option value="">Choose account</option>{accounts.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>}
            <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Optional notes" /></label>
          </div>
          {transactionType === "Transfer" && fromAccount && toAccount && fromAccount === toAccount && <p style={{ color: "#a56c62", fontSize: 12 }}>From Account and To Account must be different.</p>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 22 }}><button type="submit" style={styles.submit}>{editingTransactionId !== null ? "Save Changes" : "Save Transaction"}</button><button type="button" style={styles.cancel} onClick={closeTransactionForm}>Cancel</button></div>
        </form>
      </div>
    </div>}

    {calculatorOpen && <div onMouseDown={(event) => { if (event.target === event.currentTarget) setCalculatorOpen(false); }} style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(35, 47, 42, 0.48)", display: "flex", alignItems: "flex-end", justifyContent: "center", padding: 12, paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
      <div role="dialog" aria-modal="true" aria-label="Calculator" style={{ width: "min(420px, 100%)", maxHeight: "82vh", overflowY: "auto", background: "#fff", border: "1px solid #e6e7df", borderRadius: 20, padding: 18, boxShadow: "0 18px 60px rgba(35, 47, 42, 0.24)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div><h3 style={{ fontSize: 16, margin: 0, color: "#34433e" }}>Calculator</h3><p style={{ ...styles.muted, margin: "4px 0 0" }}>Calculate an amount, then send it to the selected field.</p></div>
          <button type="button" aria-label="Close calculator" onClick={() => setCalculatorOpen(false)} style={{ border: "1px solid #e6e7df", background: "#fff", color: "#68776f", borderRadius: 9, width: 38, height: 38, fontSize: 21, cursor: "pointer" }}>×</button>
        </div>
        <div style={{ background: "#f7f8f5", borderRadius: 12, padding: "14px 16px", marginBottom: 14, textAlign: "right", minHeight: 76, display: "flex", flexDirection: "column", justifyContent: "center", overflow: "hidden" }}>
          <div style={{ color: "#78847e", fontSize: 13, overflowWrap: "anywhere" }}>{calculatorExpression || "0"}</div>
          <div style={{ color: "#34433e", fontSize: 27, lineHeight: 1.25, fontWeight: 700, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>RM {calculatorPreview === null ? "—" : calculatorPreview.toFixed(2)}</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 9 }}>
          {(["7", "8", "9", "⌫", "4", "5", "6", "C", "1", "2", "3", "×", "0", ".", "−", "÷", "+", "="] as string[]).map((key) => <button key={key} type="button" onClick={() => {
            if (key === "C") { setCalculatorExpression("0"); return; }
            if (key === "⌫") { setCalculatorExpression((current) => current.length <= 1 ? "0" : current.slice(0, -1)); return; }
            if (key === "=") {
              if (calculatorPreview !== null) setCalculatorExpression(String(Number(calculatorPreview.toFixed(2))));
              return;
            }
            if (["+", "−", "×", "÷"].includes(key)) {
              setCalculatorExpression((current) => current === "0" && key !== "−" ? current : /[+−×÷]$/.test(current) ? current.slice(0, -1) + key : current + key);
              return;
            }
            setCalculatorExpression((current) => {
              const lastNumber = current.split(/[+−×÷]/).pop() ?? "";
              if (key === "." && lastNumber.includes(".")) return current;
              if (current === "0" && key !== ".") return key;
              if (/[+−×÷]$/.test(current)) return current + (key === "." ? "0." : key);
              return current + key;
            });
          }} style={{ minHeight: 54, border: "1px solid #e6e7df", borderRadius: 12, background: ["+", "−", "×", "÷"].includes(key) ? "#edf2ed" : key === "=" ? "#718b83" : "#fff", color: key === "=" ? "#fff" : "#34433e", fontSize: 19, fontWeight: 600, cursor: "pointer", touchAction: "manipulation" }}>{key}</button>)}
        </div>
        <div style={{ display: "flex", gap: 9, marginTop: 14 }}>
          <button type="button" onClick={() => setCalculatorExpression("0")} style={{ ...styles.cancel, flex: 1, minHeight: 48 }}>Clear</button>
          <button type="button" disabled={calculatorPreview === null || calculatorPreview < 0 || (calculatorTarget !== "transaction" && calculatorPreview <= 0)} onClick={() => { if (calculatorPreview !== null && calculatorPreview >= 0) { const value = calculatorPreview.toFixed(2); if (calculatorTarget === "receivableOwed") setReceivableAmount(value); else if (calculatorTarget === "receivableReceived") setReceivableReceived(value); else setAmount(value); setCalculatorOpen(false); } }} style={{ ...styles.submit, flex: 2, minHeight: 48, opacity: calculatorPreview === null || calculatorPreview < 0 || (calculatorTarget !== "transaction" && calculatorPreview <= 0) ? 0.5 : 1 }}>Use Amount</button>
        </div>
      </div>
    </div>}

    {/* Edit popups */}
    {editModal && <div style={styles.modalOverlay} onMouseDown={(event) => { if (event.target === event.currentTarget) closeEditModal(); }}>
      <div style={styles.modal} role="dialog" aria-modal="true">
        {editModal === "balance" && <>
          {modalHeader(`Edit ${editingBalance ?? "Account"} Balance`, "Update the current account balance.")}
          <form onSubmit={(event) => { event.preventDefault(); if (editingBalance) saveBalance(editingBalance); }}>
            <label style={styles.field}><span style={styles.fieldLabel}>Balance (RM)</span><input autoFocus style={styles.input} type="number" min="0" step="0.01" value={balanceInput} onChange={(e) => setBalanceInput(e.target.value)} required /></label>
            <div style={{ display: "flex", gap: 8, marginTop: 18 }}><button type="submit" style={styles.submit}>Save Changes</button><button type="button" style={styles.cancel} onClick={closeEditModal}>Cancel</button></div>
          </form>
        </>}
        {editModal === "budget" && <>{modalHeader("Edit Monthly Budget", "Update this category's monthly spending limit.")}{budgetForm(true)}</>}
        {editModal === "savings" && <>{modalHeader("Edit Savings Record", "Update this savings record.")}{savingsForm(true)}</>}
        {editModal === "goal" && <>{modalHeader("Edit Savings Goal", "Update the target and progress for this goal.")}{goalForm(true)}</>}
        {editModal === "fd" && <>{modalHeader("Edit Fixed Deposit", "Update the details of this fixed deposit.")}{fdForm(true)}</>}
        {editModal === "epf" && <>{modalHeader(editingEpfId === null ? "Add Monthly EPF Record" : "Edit EPF Record", editingEpfId === null ? "Record this month's EPF contribution and adjustment." : "Update this member's EPF record.")}{epfForm(true)}</>}
        {editModal === "loan" && <>{modalHeader("Home Loan Details", "Update your mortgage information and current outstanding balance.")}{loanForm()}</>}
        {editModal === "repayment" && <>{modalHeader(editingRepaymentId === null ? "Add Repayment Record" : "Edit Repayment Record", "Record the monthly home loan repayment.")}{repaymentForm()}</>}
        {editModal === "asset" && <>{modalHeader(editingPositionId === null ? "Add Asset / Liability" : "Edit Asset / Liability", "Record an additional asset or liability. Linked Finance balances are calculated automatically.")}<form onSubmit={savePosition}><div style={styles.formGrid}>
          <label style={styles.field}><span style={styles.fieldLabel}>Type</span><select style={styles.input} value={positionType} onChange={(e) => setPositionType(e.target.value as "Asset" | "Liability")}><option>Asset</option><option>Liability</option></select></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Name</span><input style={styles.input} value={positionName} onChange={(e) => setPositionName(e.target.value)} placeholder="e.g. Car, Property, Car Loan" required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Category</span><select style={styles.input} value={positionCategory} onChange={(e) => setPositionCategory(e.target.value)}>{(positionType === "Asset" ? ["Property", "Vehicle", "Investment", "Other"] : ["Car Loan", "Personal Loan", "Credit Card", "Other"]).map((item) => <option key={item}>{item}</option>)}</select></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Current Value (RM)</span><input style={styles.input} type="number" min="0" step="0.01" value={positionValue} onChange={(e) => setPositionValue(e.target.value)} placeholder="0.00" required /></label>
          <label style={styles.field}><span style={styles.fieldLabel}>Owner</span><select style={styles.input} value={positionOwner} onChange={(e) => setPositionOwner(e.target.value as FinanceView)}><option value="NATYEX">NATYEX</option><option value="Yi Xuan">Yi Xuan</option><option value="Fer">Fer</option></select></label>
          <label style={{ ...styles.field, gridColumn: "1 / -1" }}><span style={styles.fieldLabel}>Remark</span><input style={styles.input} value={positionRemark} onChange={(e) => setPositionRemark(e.target.value)} placeholder="Optional" /></label>
        </div><div style={{ display: "flex", gap: 8, marginTop: 20 }}><button type="submit" style={styles.submit}>Save Record</button><button type="button" style={styles.cancel} onClick={closeEditModal}>Cancel</button></div></form></>}
      </div>
    </div>}
    </main>
  </>;
}