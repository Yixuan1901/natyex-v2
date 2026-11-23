export default function PersonalPage() {
  return (
    <main className="settings-page">
      <a className="back-link" href="/">← Back to Home</a>
      <p className="eyebrow">PERSONAL & HOME</p>
      <h1>Personal & Home Management</h1>
      <p className="settings-intro">
        Your personal life, shared household and home operations.
      </p>

      <section className="settings-card">
        <h2>Personal Finance</h2>
        <p>Manage your personal financial records.</p>
      </section>

      <section className="settings-card">
        <h2>Shared Household</h2>
        <p>Manage household information and shared responsibilities.</p>
      </section>

      <section className="settings-card">
        <h2>Home Management</h2>
        <p>Manage household assets, maintenance and stock.</p>
      </section>
    </main>
  );
}
