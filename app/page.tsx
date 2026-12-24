import { redirect } from "next/navigation";
import { createClient } from "../lib/supabase/server";
import { signOut } from "./actions";
import DashboardCreateMenu from "./dashboard-create-menu";
import DashboardHighlights from "./dashboard-highlights";

const modules = [
  {
    name: "Finance",
    description: "Shared finances and financial records",
    icon: "💰",
    href: "/finance",
    theme: "finance",
  },
  {
    name: "Calendar",
    description: "Events, appointments and schedules",
    icon: "🗓️",
    href: "/calendar",
    theme: "calendar",
  },
  {
    name: "Household",
    description: "Manage your home and household routines",
    icon: "🏠",
    href: "/household",
    theme: "household",
  },
  {
    name: "Shopping",
    description: "Shopping lists and household stock",
    icon: "🛒",
    href: "/shopping",
    theme: "shopping",
  },
  {
    name: "Goals",
    description: "Track your goals and milestones",
    icon: "🎯",
    href: "/goals",
    theme: "goals",
  },
  {
    name: "Hot Wheels",
    description: "Manage your Hot Wheels collection",
    icon: "🏎️",
    href: "/hot-wheels",
    theme: "hot-wheels",
  },
  {
    name: "MBTS",
    description: "Manage your MBTS activities and records",
    icon: "📚",
    href: "/mbts",
    theme: "mbts",
  },
  {
    name: "Notes & Records",
    description: "Personal notes, annual leave and other records",
    icon: "📝",
    href: "/notes-records",
    theme: "household",
  },
  {
    name: "Travel",
    description: "Plan and organise your trips",
    icon: "✈️",
    href: "https://travel-planner-tan-chi.vercel.app/",
    theme: "travel",
  },
];

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <main className="dashboard">
      <header className="topbar">
        <a className="brand" href="/">
          NATYEX
        </a>

        <nav
          style={{
            display: "flex",
            gap: 20,
            alignItems: "center",
          }}
        >
          <a href="/settings">Settings</a>

          <form action={signOut}>
            <button type="submit">Sign Out</button>
          </form>
        </nav>
      </header>

      <section
        className="welcome"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 20,
          flexWrap: "wrap",
        }}
      >
        <div>
          <p className="eyebrow">YOUR PERSONAL SPACE</p>
          <h1>Welcome to NATYEX</h1>
          <p>{user.email}</p>
        </div>

        <DashboardCreateMenu />
      </section>

      <DashboardHighlights />

      <section className="module-grid">
        {modules.map((item) => (
          <a
            className={`module-card module-${item.theme}`}
            href={item.href}
            key={item.name}
          >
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
