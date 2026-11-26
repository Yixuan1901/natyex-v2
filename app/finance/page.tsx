
"use client";

import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";

type FinanceView = "Yi Xuan" | "Fer" | "NATYEX";
type TransactionType = "Income" | "Expense" | "Transfer";

type Transaction = {
  id: number;
  date: string;
  type: TransactionType;
  amount: number;
  category: string;
  paidBy: string;
  belongsTo: FinanceView;
  account: string;
  fromAccount?: string;
  toAccount?: string;
  remark: string;
  fixedItemId?: string;
};

type FixedExpense = {
  id: string;
  name: string;
  amount: string;
  account: string;
};

type BudgetEntry = {
  id: number;
  month: string;
  category: string;
  amount: number;
};

const STORAGE = {
  transactions: "natyex-finance-transactions",
  fixedExpenses: "natyex-finance-fixed-expenses",
  budgets: "natyex-finance-monthly-budgets",
};

const financeViews: FinanceView[] = ["Yi Xuan", "Fer", "NATYEX"];

const accounts = [
  "PBB (Fer)",
  "CIMB (Fer)",
  "PBB (YX)",
  "HLB (YX)",
  "Maybank (YX)",
  "RHB (YX)",
  "HLB (Dad)",
  "TNG Wallet (Fer)",
  "TNG Wallet (YX)",
  "BigPay",
  "Versa",
];

const variableCategories = [
  "Electricity",
  "Water",
  "Indahwater",
  "Food",
  "Groceries",
  "Transport",
  "Entertainment",
  "Offering",
  "Others",
];

const defaultFixedExpenses: FixedExpense[] = [
  { id: "house-loan", name: "House Loan", amount: "", account: "" },
  { id: "management-fee", name: "Management Fee", amount: "", account: "" },
  { id: "wifi", name: "Wifi", amount: "", account: "" },
  { id: "coway", name: "Coway", amount: "", account: "" },
  { id: "phone", name: "Phone (018*3)", amount: "", account: "" },
  { id: "parent-fer", name: "Parent (Fer)", amount: "", account: "" },
  { id: "car-pqa", name: "Car (PQA 7749)", amount: "", account: "" },
  { id: "car-prr", name: "Car (PRR 7749)", amount: "", account: "" },
  { id: "ptptn-fer", name: "PTPTN (Fer)", amount: "", account: "" },
  { id: "ptptn-yx", name: "PTPTN (YX)", amount: "", account: "" },
  { id: "insurance-fer", name: "Insurance (Fer)", amount: "", account: "" },
  { id: "insurance-yx", name: "Insurance (YX)", amount: "", account: "" },
  { id: "dad", name: "Dad", amount: "", account: "" },
];

const overviewItems = [
  { label: "Monthly Balance", value: "—", note: "Income − Expenses" },
  { label: "Income", value: "—", note: "This month" },
  { label: "Expenses", value: "—", note: "This month" },
  { label: "Total Savings", value: "—", note: "Combined savings" },
  { label: "EPF", value: "—", note: "Fer + Yi Xuan" },
  { label: "Home Loan Balance", value: "—", note: "Outstanding balance" },
  { label: "Net Worth", value: "—", note: "Assets − Liabilities" },
];

const financeSections = [
  {
    id: "transactions",
    number: "01",
    title: "Transactions",
    description: "Record and review income, expenses and transfers in one place.",
    details: ["Income", "Expenses", "Transfers", "Transaction History"],
  },
  {
    id: "budget-reports",
    number: "02",
    title: "Monthly Budget & Reports",
    description: "Review monthly budgets, spending and financial summaries.",
    details: ["Monthly Budget", "Monthly Expenses", "Monthly Reports"],
  },
  {
    id: "accounts-savings",
    number: "03",
    title: "Accounts & Savings",
    description: "Keep track of bank accounts, e-wallets, cash and savings.",
    details: ["Bank Accounts", "Cash & E-wallet", "Savings", "Savings Goals", "Fixed Deposit"],
  },
  {
    id: "epf",
    number: "04",
    title: "EPF Savings",
    description: "Maintain separate EPF records for Fer and Yi Xuan.",
    details: ["Fer EPF", "Yi Xuan EPF", "EPF History"],
  },
  {
    id: "home-loan",
    number: "05",
    title: "Home Loan",
    description: "Track outstanding balance, repayments and loan projections.",
    details: ["Loan Balance", "Repayment Records", "Home Loan Simulator"],
  },
  {
    id: "assets-liabilities",
    number: "06",
    title: "Assets & Liabilities",
    description: "View personal and shared assets, liabilities and net worth.",
    details: ["Assets", "Liabilities", "Net Worth"],
  },
];

const styles: Record<string, CSSProperties> = {
  page: {
    width: "min(1100px, 92%)",
    margin: "0 auto",
    padding: "32px 0 60px",
    color: "#34433e",
  },
  eyebrow: {
    color: "#718b83",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 2,
    marginBottom: 8,
  },
  title: {
    fontSize: "clamp(30px, 5vw, 42px)",
    fontWeight: 700,
    letterSpacing: -1,
    margin: "8px 0",
  },
  intro: { color: "#78847e", fontSize: 14, lineHeight: 1.7, margin: 0 },
  section: { marginTop: 30 },
  sectionHeading: { fontSize: 18, fontWeight: 600, margin: "0 0 14px" },
  panel: {
    background: "#fff",
    border: "1px solid #e6e7df",
    borderRadius: 16,
    padding: 20,
  },
  muted: { color: "#78847e", fontSize: 12 },
  viewButton: {
    border: "1px solid #e6e7df",
    borderRadius: 9,
    padding: "9px 15px",
    background: "#fff",
    color: "#68776f",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
  },
  activeView: { background: "#718b83", color: "#fff", borderColor: "#718b83" },
  metricGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },
  metricCard: {
    background: "#fff",
    border: "1px solid #e6e7df",
    borderRadius: 14,
    padding: 18,
    minWidth: 0,
  },
  metricLabel: { color: "#78847e", fontSize: 12, fontWeight: 500 },
  metricValue: {
    fontSize: 25,
    fontWeight: 700,
    color: "#526d61",
    margin: "12px 0 5px",
  },
  quickActions: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 9,
  },
  actionButton: {
    border: "none",
    padding: "11px 16px",
    borderRadius: 10,
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  incomeAction: { background: "#718b83" },
  expenseAction: { background: "#b98273" },
  transferAction: { background: "#b69a62" },
  moduleGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
    gap: 16,
  },
  moduleCard: {
    background: "#fff",
    border: "1px solid #e6e7df",
    borderRadius: 15,
    padding: 21,
    minWidth: 0,
  },
  moduleNumber: { color: "#91a69a", fontSize: 11, fontWeight: 700, letterSpacing: 1 },
  moduleTitle: { fontSize: 17, fontWeight: 600, margin: "10px 0 7px" },
  detailList: { display: "flex", flexWrap: "wrap", gap: 7, marginTop: 15 },
  detail: {
    background: "#f2f5f1",
    color: "#65786d",
    padding: "6px 9px",
    borderRadius: 7,
    fontSize: 10,
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  fieldLabel: { color: "#68776f", fontSize: 11, fontWeight: 600 },
  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #e3e7e1",
    borderRadius: 9,
    padding: "10px 11px",
    background: "#fff",
    color: "#34433e",
    fontSize: 12,
    fontFamily: "inherit",
  },
  compactInput: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "1px solid #e3e7e1",
    borderRadius: 7,
    padding: "7px 8px",
    background: "#fff",
    color: "#34433e",
    fontSize: 11,
    fontFamily: "inherit",
  },
  submitButton: {
    border: "none",
    borderRadius: 9,
    padding: "11px 18px",
    background: "#718b83",
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  cancelButton: {
    border: "1px solid #e3e7e1",
    borderRadius: 9,
    padding: "11px 18px",
    background: "#fff",
    color: "#68776f",
    fontSize: 12,
    cursor: "pointer",
  },
  tableWrap: { overflowX: "auto", width: "100%" },
  table: { width: "100%", borderCollapse: "collapse", minWidth: 700, fontSize: 12 },
  th: {
    textAlign: "left",
    padding: "12px 10px",
    color: "#78847e",
    background: "#f7f8f5",
    fontWeight: 600,
    whiteSpace: "nowrap",
  },
  td: {
    padding: "12px 10px",
    borderTop: "1px solid #edf0eb",
    color: "#526159",
    whiteSpace: "nowrap",
  },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background: "rgba(35, 47, 42, 0.48)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    overflowY: "auto",
  },
  modal: {
    width: "min(680px, 100%)",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#fff",
    border: "1px solid #e6e7df",
    borderRadius: 18,
    padding: 24,
    boxShadow: "0 18px 60px rgba(35, 47, 42, 0.2)",
  },
  modalClose: {
    border: "1px solid #e3e7e1",
    background: "#fff",
    color: "#68776f",
    borderRadius: 8,
    width: 34,
    height: 34,
    fontSize: 19,
    cursor: "pointer",
  },
  progressTrack: {
    height: 8,
    borderRadius: 20,
    background: "#edf0eb",
    overflow: "hidden",
    marginTop: 9,
  },
  footer: { textAlign: "center", color: "#a0aaa3", fontSize: 11, marginTop: 38 },
};

const today = () => new Date().toISOString().slice(0, 10);

export default function FinancePage() {
  const [activeView, setActiveView] = useState<FinanceView>("NATYEX");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [fixedExpenses, setFixedExpenses] = useState<FixedExpense[]>(defaultFixedExpenses);
  const [budgets, setBudgets] = useState<BudgetEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [transactionType, setTransactionType] = useState<TransactionType>("Expense");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [filterMonth, setFilterMonth] = useState(today().slice(0, 7));
  const [date, setDate] = useState(today());
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [paidBy, setPaidBy] = useState("Yi Xuan");
  const [belongsTo, setBelongsTo] = useState<FinanceView>("NATYEX");
  const [account, setAccount] = useState("");
  const [fromAccount, setFromAccount] = useState("");
  const [toAccount, setToAccount] = useState("");
  const [remark, setRemark] = useState("");
  const [editingTransactionId, setEditingTransactionId] = useState<number | null>(null);

  const [selectedFixedIds, setSelectedFixedIds] = useState<string[]>([]);
  const [fixedPaymentDates, setFixedPaymentDates] = useState<Record<string, string>>({});
  const [fixedPaidBy, setFixedPaidBy] = useState("Yi Xuan");

  const [budgetCategory, setBudgetCategory] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [editingBudgetId, setEditingBudgetId] = useState<number | null>(null);

  useEffect(() => {
    try {
      const savedTransactions = localStorage.getItem(STORAGE.transactions);
      const savedFixedExpenses = localStorage.getItem(STORAGE.fixedExpenses);
      const savedBudgets = localStorage.getItem(STORAGE.budgets);

      if (savedTransactions) setTransactions(JSON.parse(savedTransactions));

      if (savedFixedExpenses) {
        const parsed = JSON.parse(savedFixedExpenses) as FixedExpense[];
        setFixedExpenses(
          defaultFixedExpenses.map((item) => ({
            ...item,
            ...parsed.find((saved) => saved.id === item.id),
          })),
        );
      }

      if (savedBudgets) setBudgets(JSON.parse(savedBudgets));
    } catch {
      console.error("Unable to load Finance data.");
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE.transactions, JSON.stringify(transactions));
      localStorage.setItem(STORAGE.fixedExpenses, JSON.stringify(fixedExpenses));
      localStorage.setItem(STORAGE.budgets, JSON.stringify(budgets));
    } catch {
      console.error("Unable to save Finance data.");
    }
  }, [transactions, fixedExpenses, budgets, loaded]);

  useEffect(() => {
    setSelectedFixedIds([]);
    setFixedPaymentDates({});
    setBudgetCategory("");
    setBudgetAmount("");
    setEditingBudgetId(null);
  }, [filterMonth]);

  const visibleTransactions = useMemo(() => {
    return transactions
      .filter((item) => item.date.startsWith(filterMonth))
      .filter((item) => activeView === "NATYEX" || item.belongsTo === activeView)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  }, [transactions, filterMonth, activeView]);

  const totals = useMemo(
    () =>
      visibleTransactions.reduce(
        (result, item) => {
          if (item.type === "Income") result.income += item.amount;
          if (item.type === "Expense") result.expenses += item.amount;
          return result;
        },
        { income: 0, expenses: 0 },
      ),
    [visibleTransactions],
  );

  const monthlyBudgets = useMemo(
    () => budgets.filter((item) => item.month === filterMonth),
    [budgets, filterMonth],
  );

  const expenseBreakdown = useMemo(() => {
    const result: Record<string, number> = {};
    visibleTransactions
      .filter((item) => item.type === "Expense")
      .forEach((item) => {
        const name = item.category || "Uncategorised";
        result[name] = (result[name] || 0) + item.amount;
      });

    return Object.entries(result)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);
  }, [visibleTransactions]);

  const totalBudget = monthlyBudgets.reduce((sum, item) => sum + item.amount, 0);
  const budgetRemaining = totalBudget - totals.expenses;
  const budgetUsage = totalBudget > 0 ? (totals.expenses / totalBudget) * 100 : 0;

  const money = (value: number) =>
    value.toLocaleString("en-MY", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  function updateFixedExpense(id: string, field: "amount" | "account", value: string) {
    setFixedExpenses((current) =>
      current.map((item) => item.id === id ? { ...item, [field]: value } : item),
    );
  }

  function updateFixedPaymentDate(id: string, value: string) {
    setFixedPaymentDates((current) => ({ ...current, [id]: value }));
  }

  function toggleFixedExpense(id: string, checked: boolean) {
    setSelectedFixedIds((current) =>
      checked ? [...current, id] : current.filter((item) => item !== id),
    );
  }

  function resetTransactionForm() {
    setEditingTransactionId(null);
    setTransactionType("Expense");
    setDate(today());
    setAmount("");
    setCategory("");
    setPaidBy("Yi Xuan");
    setBelongsTo("NATYEX");
    setAccount("");
    setFromAccount("");
    setToAccount("");
    setRemark("");
  }

  function closeTransactionForm() {
    setIsFormOpen(false);
    resetTransactionForm();
  }

  function addTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const numericAmount = Number(amount);
    if (!date || !Number.isFinite(numericAmount) || numericAmount <= 0) return;

    if (transactionType === "Transfer") {
      if (!fromAccount || !toAccount || fromAccount === toAccount) return;
    } else if (!account) {
      return;
    }

    if (transactionType === "Expense" && !category) return;

    const updatedTransaction: Transaction = {
      id: editingTransactionId ?? Date.now(),
      date,
      type: transactionType,
      amount: numericAmount,
      category:
        transactionType === "Expense"
          ? category
          : transactionType === "Income"
            ? category.trim() || "Income"
            : "Transfer",
      paidBy,
      belongsTo,
      account: transactionType === "Transfer" ? "" : account,
      fromAccount: transactionType === "Transfer" ? fromAccount : undefined,
      toAccount: transactionType === "Transfer" ? toAccount : undefined,
      remark: remark.trim(),
      fixedItemId: editingTransactionId
        ? transactions.find((item) => item.id === editingTransactionId)?.fixedItemId
        : undefined,
    };

    if (editingTransactionId !== null) {
      setTransactions((current) =>
        current.map((item) =>
          item.id === editingTransactionId ? updatedTransaction : item,
        ),
      );
    } else {
      setTransactions((current) => [updatedTransaction, ...current]);
    }

    closeTransactionForm();
  }

  function editTransaction(item: Transaction) {
    setEditingTransactionId(item.id);
    setTransactionType(item.type);
    setDate(item.date);
    setAmount(String(item.amount));
    setCategory(item.category === "Transfer" ? "" : item.category);
    setPaidBy(item.paidBy);
    setBelongsTo(item.belongsTo);
    setAccount(item.account || "");
    setFromAccount(item.fromAccount || "");
    setToAccount(item.toAccount || "");
    setRemark(item.remark || "");
    setIsFormOpen(true);
  }

  function addSelectedFixedExpenses() {
    if (!selectedFixedIds.length) {
      alert("Please tick at least one fixed expense.");
      return;
    }

    const selectedItems = fixedExpenses.filter((item) => selectedFixedIds.includes(item.id));

    const invalidItem = selectedItems.find((item) => {
      const paymentDate = fixedPaymentDates[item.id] || `${filterMonth}-01`;
      return (
        !item.amount ||
        !Number.isFinite(Number(item.amount)) ||
        Number(item.amount) <= 0 ||
        !item.account ||
        !paymentDate ||
        !paymentDate.startsWith(filterMonth)
      );
    });

    if (invalidItem) {
      alert(`Please check the date, amount and account for ${invalidItem.name}. The payment date must be within the selected month.`);
      return;
    }

    const alreadyAdded = new Set(
      transactions
        .filter((item) => item.date.startsWith(filterMonth) && item.fixedItemId)
        .map((item) => item.fixedItemId),
    );

    const newItems = selectedItems
      .filter((item) => !alreadyAdded.has(item.id))
      .map((item, index): Transaction => ({
        id: Date.now() + index,
        date: fixedPaymentDates[item.id] || `${filterMonth}-01`,
        type: "Expense",
        amount: Number(item.amount),
        category: item.name,
        paidBy: fixedPaidBy,
        belongsTo: "NATYEX",
        account: item.account,
        remark: "Monthly fixed expense",
        fixedItemId: item.id,
      }));

    if (!newItems.length) {
      alert("The selected fixed expenses have already been added for this month.");
      return;
    }

    setTransactions((current) => [...newItems, ...current]);
    setSelectedFixedIds([]);
    alert(`${newItems.length} fixed expense(s) added to ${filterMonth}.`);
  }

  function deleteTransaction(id: number) {
    if (!window.confirm("Delete this transaction?")) return;
    setTransactions((current) => current.filter((item) => item.id !== id));
    if (editingTransactionId === id) closeTransactionForm();
  }

  function startQuickAction(type: TransactionType) {
    resetTransactionForm();
    setTransactionType(type);
    setIsFormOpen(true);
  }

  function saveBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const numericAmount = Number(budgetAmount);
    if (!budgetCategory || !Number.isFinite(numericAmount) || numericAmount <= 0) return;

    const duplicate = monthlyBudgets.find(
      (item) => item.category === budgetCategory && item.id !== editingBudgetId,
    );

    if (duplicate) {
      alert("A budget for this category already exists this month. Please edit the existing budget.");
      return;
    }

    if (editingBudgetId !== null) {
      setBudgets((current) =>
        current.map((item) =>
          item.id === editingBudgetId
            ? { ...item, month: filterMonth, category: budgetCategory, amount: numericAmount }
            : item,
        ),
      );
    } else {
      setBudgets((current) => [
        ...current,
        {
          id: Date.now(),
          month: filterMonth,
          category: budgetCategory,
          amount: numericAmount,
        },
      ]);
    }

    setBudgetCategory("");
    setBudgetAmount("");
    setEditingBudgetId(null);
  }

  function editBudget(item: BudgetEntry) {
    setEditingBudgetId(item.id);
    setBudgetCategory(item.category);
    setBudgetAmount(String(item.amount));
  }

  function cancelBudgetEdit() {
    setEditingBudgetId(null);
    setBudgetCategory("");
    setBudgetAmount("");
  }

  function deleteBudget(id: number) {
    if (!window.confirm("Delete this monthly budget?")) return;
    setBudgets((current) => current.filter((item) => item.id !== id));
    if (editingBudgetId === id) cancelBudgetEdit();
  }

  const alreadyAddedFixedIds = new Set(
    transactions
      .filter((item) => item.date.startsWith(filterMonth) && item.fixedItemId)
      .map((item) => item.fixedItemId),
  );

  const selectedFixedTotal = fixedExpenses
    .filter((item) => selectedFixedIds.includes(item.id))
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  return (
    <main style={styles.page}>
      <a href="/" className="module-back-button">
        ← Back to Dashboard
      </a>

      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 20,
          marginTop: 22,
        }}
      >
        <div>
          <p style={styles.eyebrow}>FINANCIAL MANAGEMENT</p>
          <h1 style={styles.title}>Finance</h1>
          <p style={styles.intro}>Shared finances and financial records.</p>
        </div>

        <div style={styles.quickActions}>
          <button
            type="button"
            style={{ ...styles.actionButton, ...styles.incomeAction }}
            onClick={() => startQuickAction("Income")}
          >
            + Add Income
          </button>
          <button
            type="button"
            style={{ ...styles.actionButton, ...styles.expenseAction }}
            onClick={() => startQuickAction("Expense")}
          >
            + Add Expense
          </button>
          <button
            type="button"
            style={{ ...styles.actionButton, ...styles.transferAction }}
            onClick={() => startQuickAction("Transfer")}
          >
            ↔ Transfer
          </button>
        </div>
      </header>

      <section style={styles.section}>
        <h2 style={styles.sectionHeading}>Financial View</h2>
        <div style={{ ...styles.panel, display: "flex", flexWrap: "wrap", gap: 8 }}>
          {financeViews.map((view) => (
            <button
              key={view}
              type="button"
              onClick={() => setActiveView(view)}
              style={{ ...styles.viewButton, ...(activeView === view ? styles.activeView : {}) }}
            >
              {view}
            </button>
          ))}
        </div>
        <p style={{ ...styles.muted, marginTop: 10 }}>Current view: {activeView}</p>
      </section>

      <section style={styles.section}>
        <h2 style={styles.sectionHeading}>
          {activeView === "NATYEX" ? "Combined Financial Overview" : `${activeView} Financial Overview`}
        </h2>
        <div style={styles.metricGrid}>
          {overviewItems.map((item) => (
            <article key={item.label} style={styles.metricCard}>
              <div style={styles.metricLabel}>{item.label}</div>
              <div style={styles.metricValue}>{item.value}</div>
              <div style={styles.muted}>{item.note}</div>
            </article>
          ))}
        </div>
      </section>

      <section id="transactions" style={styles.section}>
        <h2 style={styles.sectionHeading}>Transactions</h2>

        <div style={{ ...styles.panel, marginBottom: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
            <div>
              <h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Transaction History</h3>
              <p style={{ ...styles.muted, margin: 0 }}>{activeView} · {visibleTransactions.length} records</p>
            </div>
            <label style={styles.field}>
              <span style={styles.fieldLabel}>Month</span>
              <input style={styles.input} type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} />
            </label>
          </div>

          <div style={styles.metricGrid}>
            <div style={styles.metricCard}>
              <div style={styles.metricLabel}>Income</div>
              <div style={styles.metricValue}>RM {money(totals.income)}</div>
            </div>
            <div style={styles.metricCard}>
              <div style={styles.metricLabel}>Expenses</div>
              <div style={styles.metricValue}>RM {money(totals.expenses)}</div>
            </div>
            <div style={styles.metricCard}>
              <div style={styles.metricLabel}>Balance</div>
              <div style={styles.metricValue}>RM {money(totals.income - totals.expenses)}</div>
            </div>
          </div>

          <div style={{ ...styles.tableWrap, marginTop: 18 }}>
            <table style={{ ...styles.table, minWidth: 820 }}>
              <thead>
                <tr>
                  {["Date", "Type", "Amount (RM)", "Category", "Paid By", "Belongs To", "Account / Transfer", "Remark", "Actions"].map((heading) => (
                    <th key={heading} style={styles.th}>{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ ...styles.td, textAlign: "center", padding: 28 }}>
                      No transactions recorded for this month.
                    </td>
                  </tr>
                ) : (
                  visibleTransactions.map((item) => (
                    <tr key={item.id}>
                      <td style={styles.td}>{item.date}</td>
                      <td style={styles.td}>{item.type}</td>
                      <td style={styles.td}>{money(item.amount)}</td>
                      <td style={styles.td}>{item.category}</td>
                      <td style={styles.td}>{item.paidBy}</td>
                      <td style={styles.td}>{item.belongsTo}</td>
                      <td style={styles.td}>
                        {item.type === "Transfer" ? `${item.fromAccount} → ${item.toAccount}` : item.account || "—"}
                      </td>
                      <td style={styles.td}>{item.remark || "—"}</td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 10 }}>
                          <button
                            type="button"
                            onClick={() => editTransaction(item)}
                            style={{ border: "none", background: "transparent", color: "#526d61", cursor: "pointer", fontSize: 11 }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTransaction(item.id)}
                            style={{ border: "none", background: "transparent", color: "#a56c62", cursor: "pointer", fontSize: 11 }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ ...styles.panel, marginBottom: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div>
              <h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Monthly Fixed Expenses</h3>
              <p style={{ ...styles.muted, margin: 0 }}>
                Tick each item and enter its own payment date and amount.
              </p>
            </div>
            <label style={styles.field}>
              <span style={styles.fieldLabel}>Month</span>
              <input style={styles.input} type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} />
            </label>
          </div>

          <div style={{ marginTop: 14, overflowX: "auto" }}>
            <div style={{ minWidth: 690 }}>
              <div style={{
                display: "grid",
                gridTemplateColumns: "minmax(145px, 1.3fr) minmax(130px, 1fr) minmax(95px, 0.8fr) minmax(145px, 1.2fr) 45px",
                gap: 8,
                padding: "8px 6px",
                borderBottom: "1px solid #e9ede7",
              }}>
                <span style={styles.fieldLabel}>Fixed Expense</span>
                <span style={styles.fieldLabel}>Payment Date</span>
                <span style={styles.fieldLabel}>Amount (RM)</span>
                <span style={styles.fieldLabel}>Account</span>
                <span style={styles.fieldLabel}>Status</span>
              </div>

              {fixedExpenses.map((item) => {
                const alreadyAdded = alreadyAddedFixedIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(145px, 1.3fr) minmax(130px, 1fr) minmax(95px, 0.8fr) minmax(145px, 1.2fr) 45px",
                      gap: 8,
                      alignItems: "center",
                      padding: "6px",
                      borderBottom: "1px solid #f0f2ee",
                      background: selectedFixedIds.includes(item.id) ? "#f7f9f6" : "transparent",
                    }}
                  >
                    <label style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                      <input
                        type="checkbox"
                        checked={selectedFixedIds.includes(item.id)}
                        disabled={alreadyAdded}
                        onChange={(e) => toggleFixedExpense(item.id, e.target.checked)}
                      />
                      <span style={{ fontSize: 11, color: "#526159" }}>{item.name}</span>
                    </label>

                    <input
                      style={styles.compactInput}
                      type="date"
                      value={fixedPaymentDates[item.id] ?? `${filterMonth}-01`}
                      onChange={(e) => updateFixedPaymentDate(item.id, e.target.value)}
                    />

                    <input
                      style={styles.compactInput}
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={item.amount}
                      onChange={(e) => updateFixedExpense(item.id, "amount", e.target.value)}
                    />

                    <select
                      style={styles.compactInput}
                      value={item.account}
                      onChange={(e) => updateFixedExpense(item.id, "account", e.target.value)}
                    >
                      <option value="">Choose account</option>
                      {accounts.map((accountName) => <option key={accountName} value={accountName}>{accountName}</option>)}
                    </select>

                    <span style={{ fontSize: 10, color: alreadyAdded ? "#718b83" : "#a0aaa3" }}>
                      {alreadyAdded ? "Added" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 14 }}>
            <label style={{ ...styles.field, minWidth: 145 }}>
              <span style={styles.fieldLabel}>Paid By</span>
              <select style={styles.input} value={fixedPaidBy} onChange={(e) => setFixedPaidBy(e.target.value)}>
                <option>Yi Xuan</option>
                <option>Fer</option>
              </select>
            </label>

            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
              <div>
                <p style={{ ...styles.muted, margin: "0 0 3px" }}>Selected: {selectedFixedIds.length} item(s)</p>
                <strong style={{ color: "#526d61", fontSize: 13 }}>RM {money(selectedFixedTotal)}</strong>
              </div>
              <button type="button" style={styles.submitButton} onClick={addSelectedFixedExpenses}>
                Add Selected
              </button>
            </div>
          </div>
          <p style={{ ...styles.muted, marginTop: 10, marginBottom: 0 }}>
            Each fixed expense is saved with its own payment date and amount. Added items cannot be added twice in the same month.
          </p>
        </div>
      </section>

      {/* 02 — Monthly Budget & Reports */}
      <section id="budget-reports" style={styles.section}>
        <h2 style={styles.sectionHeading}>Monthly Budget & Reports</h2>

        <div style={{ ...styles.panel, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
            <div>
              <h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Monthly Budget</h3>
              <p style={{ ...styles.muted, margin: 0 }}>
                Set an optional spending budget for each category.
              </p>
            </div>
            <label style={styles.field}>
              <span style={styles.fieldLabel}>Budget Month</span>
              <input
                style={styles.input}
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
              />
            </label>
          </div>

          <form onSubmit={saveBudget}>
            <div style={styles.formGrid}>
              <label style={styles.field}>
                <span style={styles.fieldLabel}>Expense Category</span>
                <select
                  style={styles.input}
                  value={budgetCategory}
                  onChange={(e) => setBudgetCategory(e.target.value)}
                  required
                >
                  <option value="">Choose category</option>
                  {variableCategories
                    .filter((item) =>
                      !monthlyBudgets.some(
                        (budget) => budget.category === item && budget.id !== editingBudgetId,
                      ),
                    )
                    .map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  {editingBudgetId !== null && budgetCategory && (
                    <option value={budgetCategory}>{budgetCategory}</option>
                  )}
                </select>
              </label>

              <label style={styles.field}>
                <span style={styles.fieldLabel}>Monthly Budget (RM)</span>
                <input
                  style={styles.input}
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="0.00"
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  required
                />
              </label>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
              <button type="submit" style={styles.submitButton}>
                {editingBudgetId !== null ? "Save Budget Changes" : "Add Budget"}
              </button>
              {editingBudgetId !== null && (
                <button type="button" style={styles.cancelButton} onClick={cancelBudgetEdit}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div style={{ marginTop: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              <strong style={{ fontSize: 13 }}>Budget Overview</strong>
              <span style={styles.muted}>{filterMonth}</span>
            </div>

            <div style={styles.metricGrid}>
              <div style={styles.metricCard}>
                <div style={styles.metricLabel}>Total Budget</div>
                <div style={styles.metricValue}>RM {money(totalBudget)}</div>
              </div>
              <div style={styles.metricCard}>
                <div style={styles.metricLabel}>Actual Expenses</div>
                <div style={styles.metricValue}>RM {money(totals.expenses)}</div>
              </div>
              <div style={styles.metricCard}>
                <div style={styles.metricLabel}>Remaining Budget</div>
                <div style={{
                  ...styles.metricValue,
                  color: budgetRemaining < 0 ? "#b98273" : "#526d61",
                }}>
                  RM {money(budgetRemaining)}
                </div>
              </div>
            </div>

            {totalBudget > 0 && (
              <div style={{ marginTop: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 11, color: "#78847e" }}>
                  <span>Budget used</span>
                  <strong style={{ color: budgetUsage > 100 ? "#b98273" : "#526d61" }}>
                    {budgetUsage.toFixed(1)}%
                  </strong>
                </div>
                <div style={styles.progressTrack}>
                  <div style={{
                    width: `${Math.min(budgetUsage, 100)}%`,
                    height: "100%",
                    borderRadius: 20,
                    background: budgetUsage > 100 ? "#b98273" : "#718b83",
                    transition: "width 0.2s ease",
                  }} />
                </div>
                {budgetUsage > 100 && (
                  <p style={{ color: "#b98273", fontSize: 11, marginTop: 7 }}>
                    Your actual expenses have exceeded the total budget.
                  </p>
                )}
              </div>
            )}
          </div>

          <div style={{ marginTop: 22 }}>
            <h4 style={{ fontSize: 13, margin: "0 0 12px" }}>Category Budgets</h4>
            {monthlyBudgets.length === 0 ? (
              <p style={{ ...styles.muted, textAlign: "center", padding: 20 }}>
                No budgets set for this month. You can add a budget whenever you need one.
              </p>
            ) : (
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      {["Category", "Budget (RM)", "Actual (RM)", "Remaining (RM)", "Actions"].map((heading) => (
                        <th key={heading} style={styles.th}>{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyBudgets.map((item) => {
                      const actual = expenseBreakdown.find((expense) => expense.name === item.category)?.total || 0;
                      const remaining = item.amount - actual;

                      return (
                        <tr key={item.id}>
                          <td style={styles.td}>{item.category}</td>
                          <td style={styles.td}>{money(item.amount)}</td>
                          <td style={styles.td}>{money(actual)}</td>
                          <td style={{ ...styles.td, color: remaining < 0 ? "#b98273" : "#526d61" }}>
                            {money(remaining)}
                          </td>
                          <td style={styles.td}>
                            <div style={{ display: "flex", gap: 10 }}>
                              <button
                                type="button"
                                onClick={() => editBudget(item)}
                                style={{ border: "none", background: "transparent", color: "#526d61", cursor: "pointer", fontSize: 11 }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteBudget(item.id)}
                                style={{ border: "none", background: "transparent", color: "#a56c62", cursor: "pointer", fontSize: 11 }}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Monthly Expenses */}
        <div style={{ ...styles.panel, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <div>
              <h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Monthly Expenses</h3>
              <p style={{ ...styles.muted, margin: 0 }}>
                Actual expenses grouped by category for the selected month.
              </p>
            </div>
            <span style={{ ...styles.muted, fontWeight: 600 }}>{filterMonth}</span>
          </div>

          {expenseBreakdown.length === 0 ? (
            <p style={{ ...styles.muted, textAlign: "center", padding: 24 }}>
              No expenses recorded for this month.
            </p>
          ) : (
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Expense Category</th>
                    <th style={styles.th}>Amount (RM)</th>
                    <th style={styles.th}>Share of Expenses</th>
                  </tr>
                </thead>
                <tbody>
                  {expenseBreakdown.map((item) => (
                    <tr key={item.name}>
                      <td style={styles.td}>{item.name}</td>
                      <td style={styles.td}>{money(item.total)}</td>
                      <td style={styles.td}>
                        {totals.expenses > 0
                          ? `${((item.total / totals.expenses) * 100).toFixed(1)}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td style={{ ...styles.td, fontWeight: 700 }}>Total Expenses</td>
                    <td style={{ ...styles.td, fontWeight: 700 }}>RM {money(totals.expenses)}</td>
                    <td style={{ ...styles.td, fontWeight: 700 }}>100%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Monthly Reports */}
        <div style={styles.panel}>
          <div style={{ marginBottom: 16 }}>
            <h3 style={{ fontSize: 15, margin: "0 0 5px" }}>Monthly Reports</h3>
            <p style={{ ...styles.muted, margin: 0 }}>
              Monthly financial summary for {activeView}.
            </p>
          </div>

          <div style={styles.metricGrid}>
            <div style={styles.metricCard}>
              <div style={styles.metricLabel}>Total Income</div>
              <div style={styles.metricValue}>RM {money(totals.income)}</div>
            </div>
            <div style={styles.metricCard}>
              <div style={styles.metricLabel}>Total Expenses</div>
              <div style={styles.metricValue}>RM {money(totals.expenses)}</div>
            </div>
            <div style={styles.metricCard}>
              <div style={styles.metricLabel}>Monthly Balance</div>
              <div style={{
                ...styles.metricValue,
                color: totals.income - totals.expenses < 0 ? "#b98273" : "#526d61",
              }}>
                RM {money(totals.income - totals.expenses)}
              </div>
            </div>
          </div>

          <div style={{
            marginTop: 18,
            padding: 15,
            borderRadius: 11,
            background: "#f7f8f5",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <span style={styles.muted}>Transactions recorded</span>
              <strong style={{ fontSize: 12, color: "#526d61" }}>{visibleTransactions.length}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginTop: 10 }}>
              <span style={styles.muted}>Budget categories set</span>
              <strong style={{ fontSize: 12, color: "#526d61" }}>{monthlyBudgets.length}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginTop: 10 }}>
              <span style={styles.muted}>Budget status</span>
              <strong style={{ fontSize: 12, color: totalBudget === 0 ? "#78847e" : budgetRemaining < 0 ? "#b98273" : "#526d61" }}>
                {totalBudget === 0 ? "No budget set" : budgetRemaining < 0 ? "Over budget" : "Within budget"}
              </strong>
            </div>
          </div>
        </div>
      </section>

      <section style={styles.section}>
        <h2 style={styles.sectionHeading}>Financial Management</h2>
        <div style={styles.moduleGrid}>
          {financeSections.map((section) => (
            <article key={section.id} id={section.id} style={styles.moduleCard}>
              <span style={styles.moduleNumber}>{section.number}</span>
              <h3 style={styles.moduleTitle}>{section.title}</h3>
              <p style={styles.muted}>{section.description}</p>
              <div style={styles.detailList}>
                {section.details.map((detail) => <span key={detail} style={styles.detail}>{detail}</span>)}
              </div>
            </article>
          ))}
        </div>
      </section>

      <footer style={styles.footer}>
        NATYEX Finance · Shared Finances and Financial Records
      </footer>

      {isFormOpen && (
        <div
          style={styles.modalOverlay}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeTransactionForm();
          }}
        >
          <div
            style={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-modal-title"
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 18 }}>
              <div>
                <h2 id="transaction-modal-title" style={{ fontSize: 19, margin: "0 0 5px", color: "#34433e" }}>
                  {editingTransactionId !== null ? "Edit Transaction" : `Add ${transactionType}`}
                </h2>
                <p style={{ ...styles.muted, margin: 0 }}>Enter your transaction details below.</p>
              </div>
              <button
                type="button"
                aria-label="Close"
                style={styles.modalClose}
                onClick={closeTransactionForm}
              >
                ×
              </button>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
              {(["Income", "Expense", "Transfer"] as TransactionType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setTransactionType(type);
                    setCategory("");
                    setAccount("");
                    setFromAccount("");
                    setToAccount("");
                  }}
                  style={{ ...styles.viewButton, ...(transactionType === type ? styles.activeView : {}) }}
                >
                  {type}
                </button>
              ))}
            </div>

            <form onSubmit={addTransaction}>
              <div style={styles.formGrid}>
                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Date</span>
                  <input style={styles.input} type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
                </label>

                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Amount (RM)</span>
                  <input style={styles.input} type="number" min="0.01" step="0.01" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                </label>

                {transactionType === "Expense" && (
                  <label style={styles.field}>
                    <span style={styles.fieldLabel}>Expense Category</span>
                    <select style={styles.input} value={category} onChange={(e) => setCategory(e.target.value)} required>
                      <option value="">Choose category</option>
                      {variableCategories.map((item) => <option key={item} value={item}>{item}</option>)}
                      {editingTransactionId !== null && category && !variableCategories.includes(category) && (
                        <option value={category}>{category}</option>
                      )}
                    </select>
                  </label>
                )}

                {transactionType === "Income" && (
                  <label style={styles.field}>
                    <span style={styles.fieldLabel}>Income Category</span>
                    <input style={styles.input} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Salary" />
                  </label>
                )}

                {transactionType !== "Transfer" ? (
                  <label style={styles.field}>
                    <span style={styles.fieldLabel}>Account</span>
                    <select style={styles.input} value={account} onChange={(e) => setAccount(e.target.value)} required>
                      <option value="">Choose account</option>
                      {accounts.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                ) : (
                  <>
                    <label style={styles.field}>
                      <span style={styles.fieldLabel}>From Account</span>
                      <select style={styles.input} value={fromAccount} onChange={(e) => setFromAccount(e.target.value)} required>
                        <option value="">Choose source account</option>
                        {accounts.map((item) => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </label>
                    <label style={styles.field}>
                      <span style={styles.fieldLabel}>To Account</span>
                      <select style={styles.input} value={toAccount} onChange={(e) => setToAccount(e.target.value)} required>
                        <option value="">Choose destination account</option>
                        {accounts.filter((item) => item !== fromAccount).map((item) => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </label>
                  </>
                )}

                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Paid By</span>
                  <select style={styles.input} value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
                    <option>Yi Xuan</option>
                    <option>Fer</option>
                  </select>
                </label>

                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Belongs To</span>
                  <select style={styles.input} value={belongsTo} onChange={(e) => setBelongsTo(e.target.value as FinanceView)}>
                    <option value="NATYEX">NATYEX</option>
                    <option value="Yi Xuan">Yi Xuan</option>
                    <option value="Fer">Fer</option>
                  </select>
                </label>

                <label style={{ ...styles.field, gridColumn: "1 / -1" }}>
                  <span style={styles.fieldLabel}>Remark</span>
                  <input style={styles.input} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Optional notes" />
                </label>
              </div>

              {transactionType === "Transfer" && fromAccount && toAccount && fromAccount === toAccount && (
                <p style={{ color: "#a56c62", fontSize: 12 }}>From Account and To Account must be different.</p>
              )}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 22 }}>
                <button type="submit" style={styles.submitButton}>
                  {editingTransactionId !== null ? "Save Changes" : "Save Transaction"}
                </button>
                <button type="button" style={styles.cancelButton} onClick={closeTransactionForm}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
