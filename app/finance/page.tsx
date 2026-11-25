
export default function FinancePage() {
  return (
    <main className="settings-page">
      <a href="/" className="module-back-button">
        ← Back to Dashboard
      </a>

      <p className="eyebrow">FINANCIAL MANAGEMENT</p>
      <h1>Finance</h1>
      <p className="settings-intro">
        A shared financial overview for you and your household.
      </p>

      <section className="settings-card">
        <h2>Overview</h2>
        <p>View your financial position and monthly summary.</p>
      </section>

      <section className="settings-card">
        <h2>Transactions</h2>
        <p>Record income, expenses and transfers.</p>
      </section>

      <section className="settings-card">
        <h2>Accounts & Budgets</h2>
        <p>Manage accounts, categories and budgets.</p>
      </section>

      <section className="settings-card">
        <h2>Savings & Loans</h2>
        <p>Track savings goals, home loans and repayments.</p>
      </section>
    </main>
  );
}
