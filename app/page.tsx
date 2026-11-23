const modules = [
  { name: "Personal & Home", description: "Manage your personal life and household", icon: "🏡", href: "/personal" },
  { name: "Finance", description: "Shared finances and financial records", icon: "💰", href: "/finance" },
  { name: "Calendar", description: "Events, appointments and schedules", icon: "🗓️", href: "/calendar" },
  { name: "Shopping", description: "Shopping lists and household stock", icon: "🛒", href: "/shopping" },
  { name: "Goals", description: "Track your goals and milestones", icon: "🎯", href: "/goals" },
  { name: "Work Management", description: "Manage projects, teams and work", icon: "💼", href: "/work" },
];

export default function Home() {
  return (
    <main className="dashboard">
      <header className="topbar">
        <a className="brand" href="/">NATYEX</a>
        <nav>
          <a href="/settings">Settings</a>
        </nav>
      </header>

      <section className="welcome">
        <p className="eyebrow">YOUR PERSONAL SPACE</p>
        <h1>Welcome to NATYEX</h1>
        <p>One place to organise your life, home and work.</p>
      </section>

      <section className="module-grid">
        {modules.map((item) => (
          <a className="module-card" href={item.href} key={item.name}>
            <span className="module-icon">{item.icon}</span>
            <h2>{item.name}</h2>
            <p>{item.description}</p>
            <span className="card-arrow">Explore →</span>
          </a>
        ))}
      </section>

      <footer>Made for your everyday life · NATYEX</footer>
    </main>
  );
}
