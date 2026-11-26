
"use client";

import { useState } from "react";

type FinanceView =
  | "Overall"
  | "Personal"
  | "Husband"
  | "Couple"
  | "Household";

const financeViews: FinanceView[] = [
  "Overall",
  "Personal",
  "Husband",
  "Couple",
  "Household",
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
    description:
      "Record and review income, expenses and transfers in one place.",
    details: ["Income", "Expenses", "Transfers", "Transaction History"],
  },
  {
    id: "budget-reports",
    number: "02",
    title: "Monthly Budget & Reports",
    description:
      "Review monthly budgets, spending and financial summaries.",
    details: ["Monthly Budget", "Monthly Expenses", "Monthly Reports"],
  },
  {
    id: "accounts-savings",
    number: "03",
    title: "Accounts & Savings",
    description:
      "Keep track of bank accounts, e-wallets, cash and savings.",
    details: [
      "Bank Accounts",
      "Cash & E-wallet",
      "Savings",
      "Savings Goals",
      "Fixed Deposit",
    ],
  },
  {
    id: "epf",
    number: "04",
    title: "EPF Savings",
    description:
      "Maintain separate EPF records for Fer and Yi Xuan.",
    details: ["Fer EPF", "Yi Xuan EPF", "EPF History"],
  },
  {
    id: "home-loan",
    number: "05",
    title: "Home Loan",
    description:
      "Track outstanding balance, repayments and loan projections.",
    details: [
      "Loan Balance",
      "Repayment Records",
      "Home Loan Simulator",
    ],
  },
  {
    id: "assets-liabilities",
    number: "06",
    title: "Assets & Liabilities",
    description:
      "View household and personal assets, liabilities and net worth.",
    details: ["Assets", "Liabilities", "Net Worth"],
  },
];

const styles: Record<string, React.CSSProperties> = {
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
  intro: {
    color: "#78847e",
    fontSize: 14,
    lineHeight: 1.7,
    margin: 0,
  },
  section: {
    marginTop: 30,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: 600,
    margin: "0 0 14px",
  },
  panel: {
    background: "#ffffff",
    border: "1px solid #e6e7df",
    borderRadius: 16,
    padding: 20,
  },
  muted: {
    color: "#78847e",
    fontSize: 12,
  },
  viewButton: {
    border: "1px solid #e6e7df",
    borderRadius: 9,
    padding: "9px 15px",
    background: "#ffffff",
    color: "#68776f",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
  },
  activeView: {
    background: "#718b83",
    color: "#ffffff",
    borderColor: "#718b83",
  },
  metricGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },
  metricCard: {
    background: "#ffffff",
    border: "1px solid #e6e7df",
    borderRadius: 14,
    padding: 18,
    minWidth: 0,
  },
  metricLabel: {
    color: "#78847e",
    fontSize: 12,
    fontWeight: 500,
  },
  metricValue: {
    fontSize: 25,
    fontWeight: 700,
    color: "#526d61",
    margin: "12px 0 5px",
  },
  quickActions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
  },
  actionLink: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "11px 17px",
    borderRadius: 10,
    background: "#718b83",
    color: "#ffffff",
    fontSize: 12,
    fontWeight: 600,
  },
  secondaryAction: {
    background: "#e8eee9",
    color: "#526d61",
  },
  moduleGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
    gap: 16,
  },
  moduleCard: {
    background: "#ffffff",
    border: "1px solid #e6e7df",
    borderRadius: 15,
    padding: 21,
    minWidth: 0,
  },
  moduleNumber: {
    color: "#91a69a",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 1,
  },
  moduleTitle: {
    fontSize: 17,
    fontWeight: 600,
    margin: "10px 0 7px",
  },
  detailList: {
    display: "flex",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 15,
  },
  detail: {
    background: "#f2f5f1",
    color: "#65786d",
    padding: "6px 9px",
    borderRadius: 7,
    fontSize: 10,
  },
  footer: {
    textAlign: "center",
    color: "#a0aaa3",
    fontSize: 11,
    marginTop: 38,
  },
};

export default function FinancePage() {
  const [activeView, setActiveView] =
    useState<FinanceView>("Overall");

  return (
    <main style={styles.page}>
      <a href="/" className="module-back-button">
        ← Back to Dashboard
      </a>

      <header>
        <p style={styles.eyebrow}>FINANCIAL MANAGEMENT</p>
        <h1 style={styles.title}>Finance</h1>
        <p style={styles.intro}>
          A shared financial overview for you and your household.
        </p>
      </header>

      <section style={styles.section}>
        <h2 style={styles.sectionHeading}>Financial View</h2>

        <div
          style={{
            ...styles.panel,
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {financeViews.map((view) => (
            <button
              key={view}
              type="button"
              onClick={() => setActiveView(view)}
              style={{
                ...styles.viewButton,
                ...(activeView === view ? styles.activeView : {}),
              }}
            >
              {view}
            </button>
          ))}
        </div>

        <p style={{ ...styles.muted, marginTop: 10 }}>
          Current view: {activeView}
        </p>
      </section>

      <section style={styles.section}>
        <h2 style={styles.sectionHeading}>
          {activeView === "Overall"
            ? "Combined Financial Overview"
            : `${activeView} Financial Overview`}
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

      <section style={styles.section}>
        <h2 style={styles.sectionHeading}>Quick Actions</h2>

        <div style={styles.quickActions}>
          <a
            href="#transactions"
            style={styles.actionLink}
          >
            + Add Income
          </a>

          <a
            href="#transactions"
            style={styles.actionLink}
          >
            + Add Expense
          </a>

          <a
            href="#transactions"
            style={{
              ...styles.actionLink,
              ...styles.secondaryAction,
            }}
          >
            ↔ Transfer
          </a>
        </div>
      </section>

      <section style={styles.section}>
        <h2 style={styles.sectionHeading}>Financial Management</h2>

        <div style={styles.moduleGrid}>
          {financeSections.map((section) => (
            <article
              key={section.id}
              id={section.id}
              style={styles.moduleCard}
            >
              <span style={styles.moduleNumber}>
                {section.number}
              </span>

              <h3 style={styles.moduleTitle}>
                {section.title}
              </h3>

              <p style={styles.muted}>
                {section.description}
              </p>

              <div style={styles.detailList}>
                {section.details.map((detail) => (
                  <span key={detail} style={styles.detail}>
                    {detail}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <footer style={styles.footer}>
        NATYEX Finance · Shared Finances and Financial Records
      </footer>
    </main>
  );
}
