
"use client";

import { useMemo, useState } from "react";

type View = "Month" | "Week" | "Day";
type Owner = "Yi Xuan" | "Fer" | "NATYEX" | "Household";

type CalendarEvent = {
  id: number;
  title: string;
  date: string;
  time?: string;
  owner: Owner;
  type: string;
  color: string;
};

const today = new Date();

const sampleEvents: CalendarEvent[] = [
  {
    id: 1,
    title: "FGAC Prai Committee Meeting",
    date: "2026-11-29",
    owner: "NATYEX",
    type: "Work",
    color: "#8296AC",
  },
  {
    id: 2,
    title: "Monthly Finance Review",
    date: "2026-11-25",
    time: "10:00 AM",
    owner: "Household",
    type: "Finance",
    color: "#8CA58B",
  },
  {
    id: 3,
    title: "Personal Time",
    date: "2026-11-26",
    time: "6:00 PM",
    owner: "Yi Xuan",
    type: "Personal",
    color: "#B69B83",
  },
];

const owners: Owner[] = ["Yi Xuan", "Fer", "NATYEX", "Household"];

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function sameDay(a: Date, b: Date) {
  return dateKey(a) === dateKey(b);
}

function getMonthDays(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());

  return Array.from({ length: 42 }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    return day;
  });
}

function getWeekDays(date: Date) {
  const start = new Date(date);
  start.setDate(date.getDate() - date.getDay());

  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    return day;
  });
}

export default function CalendarPage() {
  const [view, setView] = useState<View>("Month");
  const [currentDate, setCurrentDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), today.getDate())
  );
  const [ownerFilter, setOwnerFilter] = useState("All Events");
  const [typeFilter, setTypeFilter] = useState("All Types");

  const events = sampleEvents;

  const filteredEvents = useMemo(
    () =>
      events.filter((event) => {
        const ownerMatch =
          ownerFilter === "All Events" || event.owner === ownerFilter;
        const typeMatch =
          typeFilter === "All Types" || event.type === typeFilter;
        return ownerMatch && typeMatch;
      }),
    [events, ownerFilter, typeFilter]
  );

  const days =
    view === "Month"
      ? getMonthDays(currentDate)
      : view === "Week"
        ? getWeekDays(currentDate)
        : [currentDate];

  const heading =
    view === "Day"
      ? currentDate.toLocaleDateString("en-MY", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : currentDate.toLocaleDateString("en-MY", {
          month: "long",
          year: "numeric",
        });

  function navigate(direction: number) {
    const next = new Date(currentDate);

    if (view === "Month") next.setMonth(next.getMonth() + direction);
    if (view === "Week") next.setDate(next.getDate() + direction * 7);
    if (view === "Day") next.setDate(next.getDate() + direction);

    setCurrentDate(next);
  }

  function eventsForDay(day: Date) {
    return filteredEvents.filter((event) => event.date === dateKey(day));
  }

  return (
    <main className="min-h-screen bg-[#F5F6F3] p-4 text-[#455363] sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1500px] space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium tracking-wide text-[#8296AC]">
              NATYEX · PERSONAL & HOME
            </p>
            <h1 className="mt-1 text-3xl font-semibold text-[#455363]">
              Calendar
            </h1>
            <p className="mt-1 text-sm text-[#8A949D]">
              Keep your life and household in sync.
            </p>
          </div>

          <button
            onClick={() => alert("Event form will be connected next.")}
            className="rounded-xl bg-[#71869D] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#60768D]"
          >
            + Add Event
          </button>
        </div>

        {/* Filters and view controls */}
        <section className="rounded-2xl border border-[#E4E8E5] bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {["All Events", ...owners].map((owner) => (
                <button
                  key={owner}
                  onClick={() => setOwnerFilter(owner)}
                  className={`rounded-full px-4 py-2 text-sm transition ${
                    ownerFilter === owner
                      ? "bg-[#71869D] text-white"
                      : "bg-[#F1F3F2] text-[#687786] hover:bg-[#E8EDF0]"
                  }`}
                >
                  {owner}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-xl border border-[#E1E6E8] bg-white px-3 py-2 text-sm outline-none focus:border-[#8296AC]"
              >
                <option>All Types</option>
                <option>Personal</option>
                <option>Work</option>
                <option>Finance</option>
                <option>Family</option>
              </select>

              <div className="flex rounded-xl bg-[#F1F3F2] p-1">
                {(["Month", "Week", "Day"] as View[]).map((item) => (
                  <button
                    key={item}
                    onClick={() => setView(item)}
                    className={`rounded-lg px-3 py-2 text-sm transition ${
                      view === item
                        ? "bg-white font-semibold text-[#52677D] shadow-sm"
                        : "text-[#89939C]"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Calendar */}
        <section className="overflow-hidden rounded-2xl border border-[#E4E8E5] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF0EE] px-5 py-4">
            <div>
              <h2 className="text-xl font-semibold text-[#455363]">
                {heading}
              </h2>
              <p className="mt-1 text-xs text-[#9AA3AA]">
                {filteredEvents.length} events shown
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentDate(new Date(today))}
                className="rounded-lg border border-[#E5E9E7] px-3 py-2 text-sm hover:bg-[#F5F7F6]"
              >
                Today
              </button>
              <button
                onClick={() => navigate(-1)}
                aria-label="Previous"
                className="rounded-lg border border-[#E5E9E7] px-3 py-2 hover:bg-[#F5F7F6]"
              >
                ←
              </button>
              <button
                onClick={() => navigate(1)}
                aria-label="Next"
                className="rounded-lg border border-[#E5E9E7] px-3 py-2 hover:bg-[#F5F7F6]"
              >
                →
              </button>
            </div>
          </div>

          {view !== "Day" && (
            <div className="grid grid-cols-7 border-b border-[#EDF0EE] bg-[#F8F9F7]">
              {weekdays.map((day) => (
                <div
                  key={day}
                  className="py-3 text-center text-xs font-semibold uppercase tracking-wide text-[#8996A0]"
                >
                  {day}
                </div>
              ))}
            </div>
          )}

          <div
            className={
              view === "Month"
                ? "grid grid-cols-7"
                : view === "Week"
                  ? "grid grid-cols-7"
                  : "grid grid-cols-1"
            }
          >
            {days.map((day) => {
              const dayEvents = eventsForDay(day);
              const inMonth = day.getMonth() === currentDate.getMonth();
              const isToday = sameDay(day, today);

              return (
                <div
                  key={dateKey(day)}
                  className={`min-h-[125px] border-b border-r border-[#EDF0EE] p-2 sm:p-3 ${
                    view === "Month" && !inMonth ? "bg-[#FAFBFA]" : "bg-white"
                  } ${view === "Day" ? "min-h-[420px]" : ""}`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-sm ${
                        isToday
                          ? "bg-[#71869D] font-semibold text-white"
                          : inMonth || view !== "Month"
                            ? "text-[#596978]"
                            : "text-[#C3C9C7]"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] text-[#9AA3AA]">
                        {dayEvents.length} event
                        {dayEvents.length > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {dayEvents.map((event) => (
                      <div
                        key={event.id}
                        className="rounded-md border-l-[3px] px-2 py-1.5"
                        style={{
                          borderLeftColor: event.color,
                          backgroundColor: `${event.color}18`,
                        }}
                      >
                        {event.time && (
                          <p className="text-[10px] text-[#87929B]">
                            {event.time}
                          </p>
                        )}
                        <p className="line-clamp-2 text-xs font-medium text-[#526170]">
                          {event.title}
                        </p>
                        <p className="mt-0.5 text-[10px] text-[#8D989F]">
                          {event.owner}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <p className="text-center text-xs text-[#A0A9A5]">
          NATYEX Calendar · Shared household calendar
        </p>
      </div>
    </main>
  );
}
