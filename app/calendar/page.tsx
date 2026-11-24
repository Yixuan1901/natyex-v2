
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type View = "Month" | "Week" | "Day";
type Owner = "Yi Xuan" | "Fer" | "NATYEX" | "Household";
type Frequency = "" | "daily" | "weekly" | "monthly" | "yearly";

type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  endDate: string;
  time: string;
  endTime: string;
  owner: Owner;
  type: string;
  color: string;
  eventScope: "personal" | "both";
  belongsTo: string | null;
  recurrenceSeriesId: string | null;
  recurrenceFrequency: Frequency;
  recurrenceInterval: number;
  recurrenceEndDate: string;
};

const HOUSEHOLD_ID = "f78251f9-0f56-4b91-8477-cab4ea0d2862";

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
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date: Date, amount: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

function addMonthsSafely(date: Date, amount: number) {
  const result = new Date(date);
  const originalDay = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + amount);

  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();

  result.setDate(Math.min(originalDay, lastDay));
  return result;
}

function addYearsSafely(date: Date, amount: number) {
  const result = new Date(date);
  const originalMonth = result.getMonth();
  const originalDay = result.getDate();

  result.setDate(1);
  result.setFullYear(result.getFullYear() + amount);
  result.setMonth(originalMonth);

  const lastDay = new Date(
    result.getFullYear(),
    originalMonth + 1,
    0
  ).getDate();

  result.setDate(Math.min(originalDay, lastDay));
  return result;
}

function nextOccurrence(
  date: Date,
  frequency: Frequency,
  interval: number
) {
  switch (frequency) {
    case "daily":
      return addDays(date, interval);
    case "weekly":
      return addDays(date, interval * 7);
    case "monthly":
      return addMonthsSafely(date, interval);
    case "yearly":
      return addYearsSafely(date, interval);
    default:
      return date;
  }
}

function generateOccurrenceDates(
  startDate: string,
  frequency: Frequency,
  interval: number,
  endDate: string
) {
  if (!frequency) return [startDate];

  const start = parseDate(startDate);

  // Never Ends: generate through two years from today.
  // Until Date: generate through the selected end date.
  const limit = endDate
    ? parseDate(endDate)
    : addYearsSafely(new Date(), 2);

  const dates: string[] = [];
  let current = start;
  let safety = 0;

  while (current <= limit && safety < 20000) {
    dates.push(dateKey(current));
    current = nextOccurrence(current, frequency, interval);
    safety += 1;
  }

  return dates;
}

function getMonthDays(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const start = addDays(first, -first.getDay());

  return Array.from({ length: 42 }, (_, index) =>
    addDays(start, index)
  );
}

function getWeekDays(date: Date) {
  const start = addDays(date, -date.getDay());

  return Array.from({ length: 7 }, (_, index) =>
    addDays(start, index)
  );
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

function mapDatabaseEvent(row: any): CalendarEvent {
  const ownerMap: Record<string, Owner> = {
    yi_xuan: "Yi Xuan",
    fer: "Fer",
    natyex: "NATYEX",
    household: "Household",
  };

  return {
    id: row.id,
    title: row.title,
    date: row.start_date,
    endDate: row.end_date || "",
    time: row.start_time?.slice(0, 5) || "",
    endTime: row.end_time?.slice(0, 5) || "",
    owner: ownerMap[row.calendar_owner] || "Household",
    type: row.event_type || "Other",
    color: colors[row.event_type] || colors.Other,
    eventScope: row.event_scope,
    belongsTo: row.belongs_to,
    recurrenceSeriesId: row.recurrence_series_id,
    recurrenceFrequency: row.recurrence_frequency || "",
    recurrenceInterval: row.recurrence_interval || 1,
    recurrenceEndDate: row.recurrence_end_date || "",
  };
}

function ownerToDatabase(owner: Owner) {
  const values: Record<Owner, string> = {
    "Yi Xuan": "yi_xuan",
    Fer: "fer",
    NATYEX: "natyex",
    Household: "household",
  };

  return values[owner];
}

export default function CalendarPage() {
  const supabase = useMemo(() => createClient(), []);

  const [view, setView] = useState<View>("Month");
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [ownerFilter, setOwnerFilter] = useState("All Events");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [authUserId, setAuthUserId] = useState("");
  const [memberId, setMemberId] = useState("");

  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState(dateKey(new Date()));
  const [newEndDate, setNewEndDate] = useState("");
  const [newOwner, setNewOwner] = useState<Owner>("Household");
  const [newType, setNewType] = useState("Personal");
  const [newTime, setNewTime] = useState("");
  const [newEndTime, setNewEndTime] = useState("");

  const [newFrequency, setNewFrequency] = useState<Frequency>("");
  const [newInterval, setNewInterval] = useState(1);
  const [newRecurrenceEnd, setNewRecurrenceEnd] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setErrorMessage("Please sign in to view your calendar.");
      setLoading(false);
      return;
    }

    setAuthUserId(user.id);

    const { data: member, error: memberError } = await supabase
      .from("household_members")
      .select("id, household_id")
      .eq("user_id", user.id)
      .eq("household_id", HOUSEHOLD_ID)
      .eq("status", "active")
      .maybeSingle();

    if (memberError || !member) {
      setErrorMessage(
        "Your active household membership could not be found."
      );
      setLoading(false);
      return;
    }

    setMemberId(member.id);

    const { data, error } = await supabase
      .from("calendar_events")
      .select("*")
      .eq("household_id", HOUSEHOLD_ID)
      .order("start_date", { ascending: true });

    if (error) {
      setErrorMessage(error.message);
      setLoading(false);
      return;
    }

    setEvents((data || []).map(mapDatabaseEvent));
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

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
    view === "Day"
      ? formatFullDate(currentDate)
      : formatMonth(currentDate);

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
    setNewEndDate("");
    setNewOwner("Household");
    setNewType("Personal");
    setNewTime("");
    setNewEndTime("");
    setNewFrequency("");
    setNewInterval(1);
    setNewRecurrenceEnd("");
    setEditingId(null);
    setShowForm(false);
    setErrorMessage("");
  }

  function startEditing(event: CalendarEvent) {
    setEditingId(event.id);
    setNewTitle(event.title);
    setNewDate(event.date);
    setNewEndDate(event.endDate);
    setNewOwner(event.owner);
    setNewType(event.type);
    setNewTime(event.time);
    setNewEndTime(event.endTime);
    setNewFrequency(event.recurrenceFrequency);
    setNewInterval(event.recurrenceInterval);
    setNewRecurrenceEnd(event.recurrenceEndDate);
    setShowForm(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function buildDatabaseRow(
    date: string,
    seriesId: string | null,
    recurrence: Frequency,
    recurrenceEnd: string | null,
    interval: number
  ) {
    const personal =
      newOwner === "Yi Xuan" || newOwner === "Fer";

    return {
      household_id: HOUSEHOLD_ID,
      title: newTitle.trim(),
      event_type: newType,
      start_date: date,
      end_date: newEndDate || null,
      start_time: newTime || null,
      end_time: newEndTime || null,
      is_all_day: !newTime,
      calendar_owner: ownerToDatabase(newOwner),
      event_scope: personal ? "personal" : "both",
      belongs_to: personal
        ? newOwner === "Yi Xuan"
          ? memberId
          : "d012b3db-15c7-4719-a65e-7a349be031aa"
        : null,
      recurrence_series_id: seriesId,
      recurrence_frequency: recurrence || null,
      recurrence_interval: interval,
      recurrence_end_date: recurrenceEnd,
      recurrence_instance_date: seriesId ? date : null,
      status: "active",
      created_by: authUserId,
    };
  }

  async function insertRecurringSeries(
    startDate: string,
    seriesId: string,
    frequency: Frequency,
    interval: number,
    recurrenceEnd: string
  ) {
    const dates = generateOccurrenceDates(
      startDate,
      frequency,
      interval,
      recurrenceEnd
    );

    const rows = dates.map((date) =>
      buildDatabaseRow(
        date,
        seriesId,
        frequency,
        recurrenceEnd || null,
        interval
      )
    );

    const { error } = await supabase
      .from("calendar_events")
      .insert(rows);

    if (error) throw error;
  }

  async function saveEvent(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!newTitle.trim() || !newDate) return;

    if (newEndDate && newEndDate < newDate) {
      setErrorMessage("End date cannot be earlier than start date.");
      return;
    }

    if (newEndTime && !newTime) {
      setErrorMessage("Please enter a start time before an end time.");
      return;
    }

    if (
      newFrequency &&
      newRecurrenceEnd &&
      newRecurrenceEnd < newDate
    ) {
      setErrorMessage(
        "Repeat until date cannot be earlier than start date."
      );
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      if (!editingId) {
        if (newFrequency) {
          const seriesId = crypto.randomUUID();

          await insertRecurringSeries(
            newDate,
            seriesId,
            newFrequency,
            newInterval,
            newRecurrenceEnd
          );
        } else {
          const row = buildDatabaseRow(
            newDate,
            null,
            "",
            null,
            1
          );

          const { error } = await supabase
            .from("calendar_events")
            .insert(row);

          if (error) throw error;
        }
      } else {
        const selectedEvent = events.find(
          (item) => item.id === editingId
        );

        if (!selectedEvent) {
          throw new Error("Event not found.");
        }

        const seriesId = selectedEvent.recurrenceSeriesId;

        if (!seriesId) {
          const row = buildDatabaseRow(
            newDate,
            null,
            "",
            null,
            1
          );

          const { error } = await supabase
            .from("calendar_events")
            .update(row)
            .eq("id", editingId);

          if (error) throw error;
        } else {
          const choice = window.prompt(
            "This is a recurring event. Choose:\n1 = Only This Event\n2 = This and Following\n3 = All Events",
            "1"
          );

          if (!choice || !["1", "2", "3"].includes(choice)) {
            setSaving(false);
            return;
          }

          if (choice === "1") {
            const row = buildDatabaseRow(
              newDate,
              null,
              "",
              null,
              1
            );

            const { error } = await supabase
              .from("calendar_events")
              .update(row)
              .eq("id", editingId);

            if (error) throw error;
          }

          if (choice === "2") {
            const { error: deleteError } = await supabase
              .from("calendar_events")
              .delete()
              .eq("recurrence_series_id", seriesId)
              .gte("start_date", selectedEvent.date);

            if (deleteError) throw deleteError;

            await insertRecurringSeries(
              newDate,
              seriesId,
              newFrequency || selectedEvent.recurrenceFrequency,
              newInterval,
              newRecurrenceEnd
            );
          }

          if (choice === "3") {
            const seriesEvents = events.filter(
              (item) => item.recurrenceSeriesId === seriesId
            );

            const firstDate = seriesEvents
              .map((item) => item.date)
              .sort()[0];

            const { error: deleteError } = await supabase
              .from("calendar_events")
              .delete()
              .eq("recurrence_series_id", seriesId);

            if (deleteError) throw deleteError;

            await insertRecurringSeries(
              firstDate,
              seriesId,
              newFrequency || selectedEvent.recurrenceFrequency,
              newInterval,
              newRecurrenceEnd
            );
          }
        }
      }

      await loadEvents();
      resetForm();
    } catch (error: any) {
      setErrorMessage(error.message || "Unable to save event.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(event: CalendarEvent) {
    if (!window.confirm("Delete this event?")) return;

    try {
      if (event.recurrenceSeriesId) {
        const choice = window.prompt(
          "Recurring event. Choose:\n1 = Only This Event\n2 = This and Following\n3 = All Events",
          "1"
        );

        if (!choice || !["1", "2", "3"].includes(choice)) return;

        let query = supabase
          .from("calendar_events")
          .delete()
          .eq("recurrence_series_id", event.recurrenceSeriesId);

        if (choice === "1") {
          query = supabase
            .from("calendar_events")
            .delete()
            .eq("id", event.id);
        } else if (choice === "2") {
          query = query.gte("start_date", event.date);
        }

        const { error } = await query;
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("calendar_events")
          .delete()
          .eq("id", event.id);

        if (error) throw error;
      }

      if (editingId === event.id) resetForm();

      await loadEvents();
    } catch (error: any) {
      setErrorMessage(error.message || "Unable to delete event.");
    }
  }

  function eventsForDay(day: Date) {
    const key = dateKey(day);

    return filteredEvents.filter((event) => {
      const lastDate = event.endDate || event.date;
      return event.date <= key && lastDate >= key;
    });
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

      {errorMessage && (
        <p
          role="alert"
          style={{ color: "#a34f43", margin: "12px 0" }}
        >
          {errorMessage}
        </p>
      )}

      {showForm && (
        <form className="calendar-form" onSubmit={saveEvent}>
          <h2>{editingId ? "Edit Event" : "New Event"}</h2>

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
              Start Date
              <input
                type="date"
                value={newDate}
                onChange={(event) => setNewDate(event.target.value)}
                required
              />
            </label>

            <label>
              End Date <span className="calendar-optional">(optional)</span>
              <input
                type="date"
                value={newEndDate}
                min={newDate}
                onChange={(event) => setNewEndDate(event.target.value)}
              />
            </label>

            <label>
              Start Time <span className="calendar-optional">(optional)</span>
              <input
                type="time"
                value={newTime}
                onChange={(event) => setNewTime(event.target.value)}
              />
            </label>

            <label>
              End Time <span className="calendar-optional">(optional)</span>
              <input
                type="time"
                value={newEndTime}
                onChange={(event) => setNewEndTime(event.target.value)}
              />
            </label>

            <label>
              Belongs To
              <select
                value={newOwner}
                onChange={(event) =>
                  setNewOwner(event.target.value as Owner)
                }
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

            <label>
              Repeat
              <select
                value={newFrequency}
                onChange={(event) =>
                  setNewFrequency(event.target.value as Frequency)
                }
              >
                <option value="">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </label>

            {newFrequency && (
              <>
                <label>
                  Repeat every
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={newInterval}
                    onChange={(event) =>
                      setNewInterval(
                        Math.max(1, Number(event.target.value) || 1)
                      )
                    }
                  />
                </label>

                <label>
                  Ends
                  <select
                    value={newRecurrenceEnd ? "date" : "never"}
                    onChange={(event) =>
                      setNewRecurrenceEnd(
                        event.target.value === "never"
                          ? ""
                          : dateKey(
                              addYearsSafely(parseDate(newDate), 1)
                            )
                      )
                    }
                  >
                    <option value="never">Never Ends</option>
                    <option value="date">Until Date</option>
                  </select>
                </label>

                {newRecurrenceEnd !== "" && (
                  <label>
                    Repeat Until
                    <input
                      type="date"
                      min={newDate}
                      value={newRecurrenceEnd}
                      onChange={(event) =>
                        setNewRecurrenceEnd(event.target.value)
                      }
                    />
                  </label>
                )}
              </>
            )}
          </div>

          <div className="calendar-form-actions">
            <button
              className="calendar-secondary-button"
              type="button"
              onClick={resetForm}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              className="calendar-primary-button"
              type="submit"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Save Changes"
                  : "Save Event"}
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
            <p>
              {loading
                ? "Loading events..."
                : `${filteredEvents.length} events shown`}
            </p>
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
                  view === "Month" && !isCurrentMonth
                    ? "outside-month"
                    : "",
                ].join(" ")}
              >
                <div className="calendar-day-heading">
                  <span className="calendar-day-number">
                    {day.getDate()}
                  </span>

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
                      key={`${event.id}-${dateKey(day)}`}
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
                          onClick={() => deleteEvent(event)}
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
