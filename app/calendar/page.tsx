export default function CalendarPage() {
  return (
    <main className="settings-page">
      <a className="back-link" href="/">← Back to Home</a>
      <p className="eyebrow">YOUR SCHEDULE</p>
      <h1>Calendar</h1>
      <p className="settings-intro">
        Keep track of events, appointments and important dates.
      </p>

      <section className="settings-card">
        <h2>Calendar View</h2>
        <p>Your personal and household events will appear here.</p>
      </section>

      <section className="settings-card">
        <h2>Social Events</h2>
        <p>Manage gatherings, celebrations and activities.</p>
      </section>

      <section className="settings-card">
        <h2>Visits & Stayovers</h2>
        <p>Plan visits and multi-day stayovers.</p>
      </section>

      <section className="settings-card">
        <h2>Reminders</h2>
        <p>Manage event reminders and notification preferences.</p>
      </section>
    </main>
  );
}
