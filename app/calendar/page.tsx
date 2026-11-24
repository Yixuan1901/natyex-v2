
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

const initialEvents: CalendarEvent[] = [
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
    time: "10:00",
    owner: "Household",
    type: "Finance",
    color: "#8CA58B",
  },
  {
    id: 3,
    title: "Personal Time",
    date: "2026-11-26",
    time: "18:00",
    owner: "Yi Xuan",
    type: "Personal",
    color: "#B69B83",
  },
];

const owners: Owner[] = ["Yi Xuan", "Fer", "NATYEX", "Household"];
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const eventTypes = ["Personal", "Work", "Finance", "Family", "Social", "Other"];

const colors: Record<string, string> = {
  Personal: "#B69B83",
  Work: "#8296AC",
  Finance: "#8CA58B",
  Family: "#B5A58D",
  Social: "#A3A58A",
  Other: "#9A9DA5",
};

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getMonthDays(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function getWeekDays(date: Date) {
  const start = new Date(date);
  start.setDate(date.getDate() - date.getDay());

  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function formatMonth(date: Date) {
  return date.toLocaleDateString("en-MY", {
    month: "long",
    year: "numeric",
  });
}

function formatFullDate(date: Date) {
  return date.toLocaleDateString("en-MY", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function CalendarPage() {
  const [view, setView] = useState<View>("Month");
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [ownerFilter, setOwnerFilter] = useState("All Events");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState(dateKey(new Date()));
  const [newOwner, setNewOwner] = useState<Owner>("Household");
  const [newType, setNewType] = useState("Personal");
  const [newTime, setNewTime] = useState("");

  const filteredEvents = useMemo(
    () =>
      events.filter((event) => {
        const ownerMatches =
          ownerFilter === "All Events" || event.owner === ownerFilter;
        const typeMatches =
          typeFilter === "All Types" || event.type === typeFilter;
        return ownerMatches && typeMatches;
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
    view === "Day" ? formatFullDate(currentDate) : formatMonth(currentDate);

  function navigate(direction: number) {
    const next = new Date(currentDate);

    if (view === "Month") next.setMonth(next.getMonth() + direction);
    if (view === "Week") next.setDate(next.getDate() + direction * 7);
    if (view === "Day") next.setDate(next.getDate() + direction);

    setCurrentDate(next);
  }

  function resetForm() {
    setNewTitle("");
    setNewDate(dateKey(new Date()));
    setNewOwner("Household");
    setNewType("Personal");
    setNewTime("");
    setEditingId(null);
    setShowForm(false);
  }

  function startEditing(event: CalendarEvent) {
    setEditingId(event.id);
    setNewTitle(event.title);
    setNewDate(event.date);
    setNewOwner(event.owner);
    setNewType(event.type);
    setNewTime(event.time || "");
    setShowForm(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function saveEvent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newTitle.trim() || !newDate) return;

    const updatedEvent: CalendarEvent = {
      id: editingId ?? Date.now(),
      title: newTitle.trim(),
      date: newDate,
      time: newTime || undefined,
      owner: newOwner,
      type: newType,
      color: colors[newType] || colors.Other,
    };

    if (editingId !== null) {
      setEvents((current) =>
        current.map((item) =>
          item.id === editingId ? updatedEvent : item
        )
      );
    } else {
      setEvents((current) => [...current, updatedEvent]);
    }

    resetForm();
  }

  function deleteEvent(id: number) {
    if (!window.confirm("Delete this event?")) return;

    setEvents((current) => current.filter((event) => event.id !== id));

    if (editingId === id) {
      resetForm();
    }
  }

  function eventsForDay(day: Date) {
    return filteredEvents.filter((event) => event.date === dateKey(day));
  }

  return (
    <main className="calendar-page">
      <header className="calendar-header">
        <div>
          <p className="calendar-eyebrow">NATYEX · PERSONAL & HOME</p>
          <h1>Calendar</h1>
          <p className="calendar-intro">
            Keep your life and household in sync.
          </p>
        </div>

        <button
          className="calendar-primary-button"
          onClick={() => {
            if (showForm) {
              resetForm();
            } else {
              setEditingId(null);
              setShowForm(true);
            }
          }}
          type="button"
        >
          {showForm ? "Close" : "+ Add Event"}
        </button>
      </header>

      {showForm && (
        <form className="calendar-form" onSubmit={saveEvent}>
          <h2>{editingId !== null ? "Edit Event" : "New Event"}</h2>

          <label>
            Event title
            <input
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="Enter event name"
              required
            />
          </label>

          <div className="calendar-form-grid">
            <label>
              Date
              <input
                type="date"
                value={newDate}
                onChange={(event) => setNewDate(event.target.value)}
                required
              />
            </label>

            <label>
              Time <span className="calendar-optional">(optional)</span>
              <input
                type="time"
                value={newTime}
                onChange={(event) => setNewTime(event.target.value)}
              />
            </label>

            <label>
              Belongs To
              <select
                value={newOwner}
                onChange={(event) => setNewOwner(event.target.value as Owner)}
              >
                {owners.map((owner) => (
                  <option key={owner}>{owner}</option>
                ))}
              </select>
            </label>

            <label>
              Event Type
              <select
                value={newType}
                onChange={(event) => setNewType(event.target.value)}
              >
                {eventTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="calendar-form-actions">
            <button
              className="calendar-secondary-button"
              type="button"
              onClick={resetForm}
            >
              Cancel Editing
            </button>

            <button className="calendar-primary-button" type="submit">
              {editingId !== null ? "Save Changes" : "Save Event"}
            </button>
          </div>
        </form>
      )}

      <section className="calendar-toolbar">
        <div className="calendar-owner-filters">
          {["All Events", ...owners].map((owner) => (
            <button
              className={`calendar-filter-chip ${
                ownerFilter === owner ? "active" : ""
              }`}
              key={owner}
              onClick={() => setOwnerFilter(owner)}
              type="button"
            >
              {owner}
            </button>
          ))}
        </div>

        <div className="calendar-toolbar-right">
          <select
            className="calendar-select"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            aria-label="Filter by event type"
          >
            <option>All Types</option>
            {eventTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>

          <div className="calendar-view-switch">
            {(["Month", "Week", "Day"] as View[]).map((item) => (
              <button
                key={item}
                type="button"
                className={view === item ? "active" : ""}
                onClick={() => setView(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="calendar-board">
        <div className="calendar-board-header">
          <div>
            <h2>{heading}</h2>
            <p>{filteredEvents.length} events shown</p>
          </div>

          <div className="calendar-navigation">
            <button
              type="button"
              onClick={() => setCurrentDate(new Date())}
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Previous"
              onClick={() => navigate(-1)}
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Next"
              onClick={() => navigate(1)}
            >
              →
            </button>
          </div>
        </div>

        {view !== "Day" && (
          <div className="calendar-weekdays">
            {weekdays.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>
        )}

        <div className={`calendar-grid calendar-grid-${view.toLowerCase()}`}>
          {days.map((day) => {
            const dayEvents = eventsForDay(day);
            const isToday = dateKey(day) === dateKey(new Date());
            const isCurrentMonth =
              day.getMonth() === currentDate.getMonth();

            return (
              <div
                key={dateKey(day)}
                className={[
                  "calendar-day",
                  isToday ? "is-today" : "",
                  view === "Month" && !isCurrentMonth ? "outside-month" : "",
                ].join(" ")}
              >
                <div className="calendar-day-heading">
                  <span className="calendar-day-number">{day.getDate()}</span>
                  {dayEvents.length > 0 && (
                    <span className="calendar-event-count">
                      {dayEvents.length}
                    </span>
                  )}
                </div>

                <div className="calendar-day-events">
                  {dayEvents.map((event) => (
                    <div
                      className="calendar-event"
                      key={event.id}
                      style={{
                        borderLeftColor: event.color,
                        backgroundColor: `${event.color}20`,
                      }}
                      title={`${event.title} · ${event.owner}`}
                    >
                      {event.time && (
                        <span className="calendar-event-time">
                          {event.time}
                        </span>
                      )}

                      <span className="calendar-event-title">
                        {event.title}
                      </span>

                      <span className="calendar-event-owner">
                        {event.owner}
                      </span>

                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                          marginTop: "6px",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => startEditing(event)}
                          style={{
                            border: "1px solid #9ba99f",
                            borderRadius: "6px",
                            padding: "3px 8px",
                            fontSize: "11px",
                            cursor: "pointer",
                            background: "#ffffff",
                            color: "#34433e",
                          }}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteEvent(event.id)}
                          style={{
                            border: "1px solid #c99b91",
                            borderRadius: "6px",
                            padding: "3px 8px",
                            fontSize: "11px",
                            cursor: "pointer",
                            background: "#ffffff",
                            color: "#9b5145",
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="calendar-footer">
        NATYEX Calendar · Shared household calendar
      </footer>
    </main>
  );
}
