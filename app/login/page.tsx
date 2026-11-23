import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="settings-page">
      <a className="back-link" href="/">← Back to Home</a>

      <p className="eyebrow">WELCOME BACK</p>
      <h1>Sign in to NATYEX</h1>

      <p className="settings-intro">
        Your personal space for life, home and work.
      </p>

      <LoginForm />
    </main>
  );
}
