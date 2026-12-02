"use client";

import { useEffect, useState } from "react";
import { createClient } from "../lib/supabase/client";

type DashboardEvent = {
  id: string;
  title: string;
  date: string;
  endDate: string;
  time: string;
  owner: string;
  type: string;
};

const STORAGE = {
  transactions: "natyex-finance-transactions",
  fixedExpenses: "natyex-finance-fixed-expenses",
  balances: "natyex-finance-account-balances",
  goals: "natyex-finance-savings-goals",
  fixedDeposits: "natyex-finance-fixed-deposits",
  receivables: "natyex-finance-money-owed-to-us",
};

const DEFAULT_FIXED_EXPENSES = [
];

function localDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function money(value: number) {
  return `RM ${value.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function daysRemainingInCurrentMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
}

export default function DashboardHighlights() {
  const [available, setAvailable] = useState<number | null>(null);
  const [showAvailable, setShowAvailable] = useState(true);
  const [events, setEvents] = useState<DashboardEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const supabase = createClient();
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data: member } = await supabase
          .from("household_members")
          .select("household_id")
          .eq("user_id", user.id)
          .eq("status", "active")
          .limit(1)
          .maybeSingle();
        if (!member?.household_id) return;

        const today = new Date();
        const todayKey = localDate(today);
        const lastDay = new Date(today);
        lastDay.setDate(lastDay.getDate() + 2);
        const lastKey = localDate(lastDay);

        const [workspaceResult, eventsResult] = await Promise.all([
          supabase.from("finance_workspace_data").select("data").eq("household_id", member.household_id).maybeSingle(),
          supabase.from("calendar_events").select("id,title,start_date,end_date,start_time,calendar_owner,event_type")
            .eq("household_id", member.household_id)
            .eq("status", "active")
            .lte("start_date", lastKey)
            .order("start_date", { ascending: true })
            .order("start_time", { ascending: true }),
        ]);
        if (cancelled) return;

        if (workspaceResult.data?.data) {
          const data = workspaceResult.data.data as Record<string, string | null>;
          const read = (key: string) => {
            const raw = data[key];
            if (!raw) return [];
            try { return JSON.parse(raw); } catch { return []; }
          };
          const balances = read(STORAGE.balances) as Record<string, number>;
          const transactions = read(STORAGE.transactions) as Array<{ date: string; type: string; amount: number; category: string; fixedItemId?: string }>;
          const fixedSaved = read(STORAGE.fixedExpenses) as Array<{ id: string; amount: string }>;
          const goals = read(STORAGE.goals) as Array<{ saved: number }>;
          const deposits = read(STORAGE.fixedDeposits) as Array<{ principal: number }>;
          const receivables = read(STORAGE.receivables) as Array<{ amount: number; received: number }>;
          const month = todayKey.slice(0, 7);
          const unpaidFixed = fixedSaved
            .filter((item) => !transactions.some((tx) => tx.type === "Expense" && tx.fixedItemId === item.id && tx.date.startsWith(month)))
            .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
          const outstandingReceivables = receivables.reduce((sum, item) => sum + Math.max(0, Number(item.amount) - Number(item.received)), 0);
          const total = Object.values(balances || {}).reduce((sum, value) => sum + (Number(value) || 0), 0)
            + deposits.reduce((sum, item) => sum + (Number(item.principal) || 0), 0)
            + outstandingReceivables
            - goals.reduce((sum, item) => sum + (Number(item.saved) || 0), 0)
            - unpaidFixed;
          setAvailable(total);
        }

        if (eventsResult.data) {
          setEvents(eventsResult.data
            .filter((row: any) => String(row.end_date || row.start_date).slice(0, 10) >= todayKey)
            .map((row: any) => ({
              id: row.id,
              title: row.title || "Untitled event",
              date: String(row.start_date).slice(0, 10),
              endDate: row.end_date ? String(row.end_date).slice(0, 10) : "",
              time: row.start_time?.slice(0, 5) || "",
              owner: ({ yi_xuan: "Yi Xuan", fer: "Fer", natyex: "NATYEX", household: "Household" } as Record<string, string>)[row.calendar_owner] || "Household",
              type: row.event_type || "Other",
            })));
        }
      } catch (error) {
        console.error("Unable to load dashboard highlights.", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  const today = new Date();
  const days = Array.from({ length: 3 }, (_, index) => {
    const date = new Date(today);
    date.setDate(date.getDate() + index);
    return date;
  });

  return (
    <section style={{ display: "grid", gridTemplateColumns: "minmax(240px, 0.8fr) minmax(320px, 1.5fr)", gap: 16, margin: "24px 0" }}>
      <div style={{ display: "block", padding: 22, borderRadius: 16, background: "#edf2ed", border: "1px solid #dce6dd", color: "#40594d" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>FINANCE · AVAILABLE TO SPEND</p>
          <button
            type="button"
            onClick={() => setShowAvailable((current) => !current)}
            aria-label={showAvailable ? "Hide available to spend amount" : "Show available to spend amount"}
            title={showAvailable ? "Hide amount" : "Show amount"}
            style={{ border: 0, background: "transparent", color: "#526d61", cursor: "pointer", padding: 4, fontSize: 19, lineHeight: 1 }}
          >
            {showAvailable ? "👁" : "🙈"}
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, margin: "12px 0 8px" }}>
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: "0 0 5px", fontSize: 10, fontWeight: 700, letterSpacing: 0.7, opacity: 0.75 }}>AVAILABLE</p>
            <div style={{ fontSize: 22, fontWeight: 750, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
              {loading ? "Loading…" : available === null ? "—" : showAvailable ? money(available) : "RM ••••••"}
            </div>
          </div>
          <div style={{ minWidth: 0, borderLeft: "1px solid #d2dfd5", paddingLeft: 12 }}>
            <p style={{ margin: "0 0 5px", fontSize: 10, fontWeight: 700, letterSpacing: 0.7, opacity: 0.75 }}>PER DAY</p>
            <div style={{ fontSize: 22, fontWeight: 750, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
              {loading ? "Loading…" : available === null ? "—" : showAvailable ? money(available / daysRemainingInCurrentMonth()) : "RM ••••••"}
            </div>
          </div>
        </div>
        <a href="/finance" style={{ color: "#526d61", fontSize: 12, opacity: 0.85, textDecoration: "none" }}>Current household balance · View Finance →</a>
      </div>

      <div style={{ padding: 22, borderRadius: 16, background: "#fff", border: "1px solid #e5e9e4", color: "#405047" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <div>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>UPCOMING</p>
            <h2 style={{ margin: "4px 0 0", fontSize: 18 }}>Coming 3 Days</h2>
          </div>
          <a href="/calendar" style={{ color: "#637e70", fontSize: 12, fontWeight: 600, textDecoration: "none" }}>View Calendar →</a>
        </div>
        {loading ? <p style={{ fontSize: 13, color: "#7a877f" }}>Loading schedule…</p> : days.map((day, index) => {
          const key = localDate(day);
          const dayEvents = events.filter((event) => event.date <= key && (event.endDate || event.date) >= key);
          return (
            <div key={key} style={{ display: "grid", gridTemplateColumns: "86px 1fr", gap: 10, padding: "9px 0", borderTop: "1px solid #edf0ec" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#718477" }}>{index === 0 ? "Today" : index === 1 ? "Tomorrow" : day.toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short" })}</div>
              <div style={{ minWidth: 0 }}>
                {dayEvents.length ? dayEvents.map((event) => (
                  <div key={event.id} style={{ fontSize: 13, marginBottom: 5, overflowWrap: "anywhere" }}>
                    <span style={{ color: "#748078", fontSize: 11 }}>{event.time || "All day"} · </span>
                    <strong>{event.title}</strong>
                    <span style={{ color: "#87928b", fontSize: 11 }}> · {event.owner}</span>
                  </div>
                )) : <span style={{ color: "#9aa39d", fontSize: 12 }}>No events</span>}
              </div>
            </div>
          );
        })}
      </div>
      <style jsx>{`@media (max-width: 700px) { section { grid-template-columns: 1fr !important; } }`}</style>
    </section>
  );
}
