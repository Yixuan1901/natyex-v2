export default function LoginPage() {
  return (
    <main className="settings-page">
      <p className="eyebrow">WELCOME BACK</p>
      <h1>Sign in to NATYEX</h1>
      <p className="settings-intro">
        Your personal space for life, home and work.
      </p>

      <section className="settings-card">
        <label>Email address</label>
        <input type="email" placeholder="Enter your email" />
        <br /><br />
        <label>Password</label>
        <input type="password" placeholder="Enter your password" />
        <br /><br />
        <button type="button">Sign In</button>
        <p>Authentication setup pending.</p>
      </section>
    </main>
  );
}
