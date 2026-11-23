export default function SettingsPage() {
  return (
    <main className="settings-page">
      <a className="back-link" href="/">← Back to Home</a>

      <p className="eyebrow">YOUR PREFERENCES</p>
      <h1>Personalization Settings</h1>
      <p className="settings-intro">
        Customize how NATYEX looks and works for you.
      </p>

      <section className="settings-card">
        <h2>Appearance</h2>
        <p>Choose your preferred theme and visual style.</p>
        <span className="coming-soon">Configuration coming soon</span>
      </section>

      <section className="settings-card">
        <h2>Language</h2>
        <p>Choose the language used throughout NATYEX.</p>
        <span className="coming-soon">Configuration coming soon</span>
      </section>

      <section className="settings-card">
        <h2>Dashboard</h2>
        <p>Choose which modules and information appear on your home page.</p>
        <span className="coming-soon">Configuration coming soon</span>
      </section>

      <section className="settings-card">
        <h2>Notifications & Reminders</h2>
        <p>Manage your reminder preferences.</p>
        <span className="coming-soon">Configuration coming soon</span>
      </section>
    </main>
  );
}
