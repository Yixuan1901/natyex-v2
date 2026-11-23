export default function WorkPage() {
  return (
    <main className="settings-page">
      <a className="back-link" href="/">← Back to Home</a>
      <p className="eyebrow">WORK MANAGEMENT</p>
      <h1>Work Management</h1>
      <p className="settings-intro">
        Manage your professional work, projects and teams.
      </p>

      <section className="settings-card">
        <h2>Projects</h2>
        <p>Organise Wonder Whale, Yelaoshr and future projects.</p>
      </section>

      <section className="settings-card">
        <h2>Teams</h2>
        <p>Manage team members and responsibilities.</p>
      </section>

      <section className="settings-card">
        <h2>Tasks</h2>
        <p>Organise work tasks and deadlines.</p>
      </section>
    </main>
  );
}
