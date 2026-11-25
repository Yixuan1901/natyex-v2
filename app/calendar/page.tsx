
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type View = "Month" | "Week" | "Day";
type Owner = "Yi Xuan" | "Fer" | "NATYEX" | "Household";
type Frequency = "" | "daily" | "weekly" | "monthly" | "yearly";

type CalendarEvent = {
  id: string;
  title: string;
  description: string;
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
  isPublicHoliday: boolean;
  holidayKey: string | null;
  holidayOriginalTitle: string;
  holidayOriginalDate: string;
};

type DbRow = Record<string, any>;

const HOUSEHOLD_ID = "f78251f9-0f56-4b91-8477-cab4ea0d2862";
const FER_MEMBER_ID = "d012b3db-15c7-4719-a65e-7a349be031aa";

const owners: Owner[] = ["Yi Xuan", "Fer", "NATYEX", "Household"];
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const eventTypes = [
  "Personal",
  "Work",
  "Finance",
  "Family",
  "Social",
  "Other",
  "Public Holiday",
];

const colors: Record<string, string> = {
  Personal: "#B69B83",
  Work: "#8296AC",
  Finance: "#8CA58B",
  Family: "#B5A58D",
  Social: "#A3A58A",
  Other: "#9A9DA5",
  "Public Holiday": "#C58F82",
};

const ownerColors: Partial<Record<Owner, string>> = {
  "Yi Xuan": "#8296AC",
  Fer: "#8CA58B",
};

const ownerToDb: Record<Owner, string> = {
  "Yi Xuan": "yi_xuan",
  Fer: "fer",
  NATYEX: "natyex",
  Household: "household",
};

const dbToOwner: Record<string, Owner> = {
  yi_xuan: "Yi Xuan",
  fer: "Fer",
  natyex: "NATYEX",
  household: "Household",
};

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function parseDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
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

function recurrenceHorizon(frequency: Frequency) {
  const today = new Date();

  switch (frequency) {
    case "daily":
      return addYearsSafely(today, 2);
    case "weekly":
      return addYearsSafely(today, 10);
    case "monthly":
      return addYearsSafely(today, 50);
    case "yearly":
      return addYearsSafely(today, 100);
    default:
      return today;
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
  const limit = endDate
    ? parseDate(endDate)
    : recurrenceHorizon(frequency);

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

function formatShortDate(date: Date) {
  return date.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
  });
}

function formatWeekRange(days: Date[]) {
  if (days.length < 7) return "";

  const first = days[0];
  const last = days[6];

  if (first.getFullYear() !== last.getFullYear()) {
    return `${formatShortDate(first)} ${first.getFullYear()} – ${formatShortDate(last)} ${last.getFullYear()}`;
  }

  if (first.getMonth() === last.getMonth()) {
    return `${first.getDate()} – ${last.getDate()} ${last.toLocaleDateString("en-MY", {
      month: "long",
      year: "numeric",
    })}`;
  }

  return `${formatShortDate(first)} – ${formatShortDate(last)} ${last.getFullYear()}`;
}

function mapDatabaseEvent(row: DbRow): CalendarEvent {
  const owner = dbToOwner[row.calendar_owner] || "Household";

  return {
    id: row.id,
    title: row.title || "",
    description: row.description || "",
    date: String(row.start_date).slice(0, 10),
    endDate: row.end_date ? String(row.end_date).slice(0, 10) : "",
    time: row.start_time?.slice(0, 5) || "",
    endTime: row.end_time?.slice(0, 5) || "",
    owner,
    type: row.event_type || "Other",
    color: ownerColors[owner] || colors[row.event_type] || colors.Other,
    eventScope: row.event_scope || "both",
    belongsTo: row.belongs_to || null,
    recurrenceSeriesId: row.recurrence_series_id || null,
    recurrenceFrequency: row.recurrence_frequency || "",
    recurrenceInterval: row.recurrence_interval || 1,
    recurrenceEndDate: row.recurrence_end_date || "",
    isPublicHoliday: row.is_public_holiday === true,
    holidayKey: row.holiday_key || null,
    holidayOriginalTitle: row.holiday_original_title || "",
    holidayOriginalDate: row.holiday_original_date
      ? String(row.holiday_original_date).slice(0, 10)
      : "",
  };
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getHolidayRecords(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.holidays)) return payload.holidays;
  if (Array.isArray(payload?.data?.holidays)) return payload.data.holidays;
  return [];
}

export default function CalendarPage() {
  const supabase = useMemo(() => createClient(), []);

  const [view, setView] = useState<View>("Month");
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [ownerFilter, setOwnerFilter] = useState("All Events");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [holidayMessage, setHolidayMessage] = useState("");
  const [authUserId, setAuthUserId] = useState("");
  const [memberId, setMemberId] = useState("");

  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDate, setNewDate] = useState(dateKey(new Date()));
  const [newEndDate, setNewEndDate] = useState("");
  const [newOwner, setNewOwner] = useState<Owner>("Household");
  const [newType, setNewType] = useState("Personal");
  const [newTime, setNewTime] = useState("");
  const [newEndTime, setNewEndTime] = useState("");
  const [newFrequency, setNewFrequency] = useState<Frequency>("");
  const [newInterval, setNewInterval] = useState(1);
  const [newRecurrenceEnd, setNewRecurrenceEnd] = useState("");
  const [editingHoliday, setEditingHoliday] = useState(false);

  const buildDatabaseRow = useCallback(
    (
      date: string,
      seriesId: string | null,
      recurrence: Frequency,
      recurrenceEnd: string | null,
      interval: number,
      shiftedEndDate?: string
    ) => {
      const personal = newOwner === "Yi Xuan" || newOwner === "Fer";

      return {
        household_id: HOUSEHOLD_ID,
        title: newTitle.trim(),
        description: newDescription.trim() || null,
        event_type: newType,
        start_date: date,
        end_date: shiftedEndDate ?? (newEndDate || null),
        start_time: newTime || null,
        end_time: newEndTime || null,
        is_all_day: !newTime,
        calendar_owner: ownerToDb[newOwner],
        event_scope: personal ? "personal" : "both",
        belongs_to: personal
          ? newOwner === "Yi Xuan"
            ? memberId
            : FER_MEMBER_ID
          : null,
        recurrence_series_id: seriesId,
        recurrence_frequency: recurrence || null,
        recurrence_interval: interval,
        recurrence_end_date: recurrenceEnd,
        recurrence_instance_date: seriesId ? date : null,
        status: "active",
        created_by: authUserId,
      };
    },
    [
      newTitle,
      newDescription,
      newType,
      newEndDate,
      newTime,
      newEndTime,
      newOwner,
      memberId,
      authUserId,
    ]
  );

  const syncPublicHolidays = useCallback(
    async (year: number) => {
      if (!authUserId) return;

      try {
        const response = await fetch(
          `https://malaysia-holiday.dydxsoft.my/api/v1/holidays?year=${year}&state=PNG`
        );

        if (!response.ok) {
          throw new Error("Unable to retrieve public holidays.");
        }

        const payload = await response.json();
        const records = getHolidayRecords(payload);

        if (records.length === 0) {
          setHolidayMessage(`No public holiday records were returned for ${year}.`);
          return;
        }

        const { data: existing, error: existingError } = await supabase
          .from("calendar_events")
          .select("holiday_key")
          .eq("household_id", HOUSEHOLD_ID)
          .eq("is_public_holiday", true);

        if (existingError) throw existingError;

        const existingKeys = new Set(
          (existing || []).map((item: DbRow) => item.holiday_key).filter(Boolean)
        );

        const rows: DbRow[] = [];

        for (const record of records) {
          const dateValue = String(record.date || "").slice(0, 10);
          const title = String(
            record.holiday_name ||
              record.name ||
              record.title ||
              record.localName ||
              ""
          ).trim();

          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || !title) continue;

          const key = `png-${dateValue}-${slugify(title)}`;
          if (existingKeys.has(key)) continue;

          rows.push({
            household_id: HOUSEHOLD_ID,
            title,
            description: "Penang public holiday",
            event_type: "Public Holiday",
            start_date: dateValue,
            end_date: null,
            start_time: null,
            end_time: null,
            is_all_day: true,
            calendar_owner: "household",
            event_scope: "both",
            belongs_to: null,
            recurrence_series_id: null,
            recurrence_frequency: null,
            recurrence_interval: 1,
            recurrence_end_date: null,
            recurrence_instance_date: null,
            status: "active",
            created_by: authUserId,
            is_public_holiday: true,
            holiday_key: key,
            holiday_original_title: title,
            holiday_original_date: dateValue,
          });
        }

        if (rows.length > 0) {
          const { error } = await supabase.from("calendar_events").insert(rows);
          if (error) throw error;
        }

        setHolidayMessage(`Penang public holidays ${year} are synchronised.`);
      } catch (error: any) {
        setHolidayMessage(error?.message || "Public holiday synchronisation failed.");
      }
    },
    [supabase, authUserId]
  );

  const extendNeverEndingSeries = useCallback(
    async (rows: DbRow[]) => {
      const groups = new Map<string, DbRow[]>();

      for (const row of rows) {
        if (
          row.recurrence_series_id &&
          row.recurrence_frequency &&
          !row.recurrence_end_date &&
          row.status === "active"
        ) {
          const group = groups.get(row.recurrence_series_id) || [];
          group.push(row);
          groups.set(row.recurrence_series_id, group);
        }
      }

      for (const [, seriesRows] of groups) {
        const template = seriesRows[0];
        const frequency = template.recurrence_frequency as Frequency;
        const interval = Math.max(1, Number(template.recurrence_interval) || 1);

        const lastDate = seriesRows
          .map((row) => String(row.start_date).slice(0, 10))
          .sort()
          .at(-1);

        if (!lastDate) continue;

        const limit = recurrenceHorizon(frequency);
        let nextDate = nextOccurrence(parseDate(lastDate), frequency, interval);
        const originalStart = parseDate(String(template.start_date).slice(0, 10));
        const originalEnd = template.end_date
          ? parseDate(String(template.end_date).slice(0, 10))
          : null;

        const duration = originalEnd
          ? Math.round((originalEnd.getTime() - originalStart.getTime()) / 86400000)
          : 0;

        const inserts: DbRow[] = [];
        let safety = 0;

        while (nextDate <= limit && safety < 20000) {
          const date = dateKey(nextDate);

          inserts.push({
            household_id: template.household_id,
            title: template.title,
            description: template.description,
            event_type: template.event_type,
            start_date: date,
            end_date: duration > 0 ? dateKey(addDays(nextDate, duration)) : null,
            start_time: template.start_time,
            end_time: template.end_time,
            is_all_day: template.is_all_day,
            location: template.location,
            reminder_enabled: template.reminder_enabled,
            reminder_lead_days: template.reminder_lead_days,
            status: "active",
            notes: template.notes,
            created_by: template.created_by,
            category_id: template.category_id,
            event_scope: template.event_scope,
            belongs_to: template.belongs_to,
            calendar_owner: template.calendar_owner,
            recurrence_series_id: template.recurrence_series_id,
            recurrence_frequency: template.recurrence_frequency,
            recurrence_interval: template.recurrence_interval,
            recurrence_end_date: null,
            recurrence_instance_date: date,
            is_public_holiday: template.is_public_holiday,
            holiday_key: template.holiday_key,
            holiday_original_title: template.holiday_original_title,
            holiday_original_date: template.holiday_original_date,
          });

          nextDate = nextOccurrence(nextDate, frequency, interval);
          safety += 1;
        }

        for (let index = 0; index < inserts.length; index += 500) {
          const { error } = await supabase
            .from("calendar_events")
            .insert(inserts.slice(index, index + 500));

          if (error) throw error;
        }
      }
    },
    [supabase]
  );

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
      setErrorMessage("Your active household membership could not be found.");
      setLoading(false);
      return;
    }

    setMemberId(member.id);

    const { data: allRows, error: rowsError } = await supabase
      .from("calendar_events")
      .select("*")
      .eq("household_id", HOUSEHOLD_ID)
      .order("start_date", { ascending: true });

    if (rowsError) {
      setErrorMessage(rowsError.message);
      setLoading(false);
      return;
    }

    try {
      await extendNeverEndingSeries(allRows || []);
    } catch (error: any) {
      setErrorMessage(
        `Recurring events could not be extended: ${error?.message || "Unknown error"}`
      );
    }

    const { data, error } = await supabase
      .from("calendar_events")
      .select("*")
      .eq("household_id", HOUSEHOLD_ID)
      .eq("status", "active")
      .order("start_date", { ascending: true });

    if (error) {
      setErrorMessage(error.message);
      setLoading(false);
      return;
    }

    setEvents((data || []).map(mapDatabaseEvent));
    setLoading(false);
  }, [supabase, extendNeverEndingSeries]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (!authUserId) return;

    let cancelled = false;

    async function syncAndReload() {
      await syncPublicHolidays(currentDate.getFullYear());
      if (!cancelled) await loadEvents();
    }

    syncAndReload();

    return () => {
      cancelled = true;
    };
  }, [authUserId, currentDate.getFullYear(), syncPublicHolidays, loadEvents]);

  const filteredEvents = useMemo(
    () =>
      events.filter((event) => {
        const ownerMatches = ownerFilter === "All Events" || event.owner === ownerFilter;
        const typeMatches = typeFilter === "All Types" || event.type === typeFilter;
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
      : view === "Week"
        ? formatWeekRange(getWeekDays(currentDate))
        : formatMonth(currentDate);

  function navigate(direction: number) {
    const next = new Date(currentDate);

    if (view === "Month") next.setMonth(next.getMonth() + direction);
    if (view === "Week") next.setDate(next.getDate() + direction * 7);
    if (view === "Day") next.setDate(next.getDate() + direction);

    setCurrentDate(next);
    setSelectedDate(dateKey(next));
  }

  function resetForm() {
    setNewTitle("");
    setNewDescription("");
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
    setEditingHoliday(false);
    setShowForm(false);
    setErrorMessage("");
  }

  function startEditing(event: CalendarEvent) {
    setEditingId(event.id);
    setEditingHoliday(event.isPublicHoliday);
    setNewTitle(event.title);
    setNewDescription(event.description);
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
  }

  async function insertRecurringSeries(
    startDate: string,
    seriesId: string,
    frequency: Frequency,
    interval: number,
    recurrenceEnd: string
  ) {
    if (!frequency) {
      const row = buildDatabaseRow(startDate, null, "", null, 1);
      const { error } = await supabase.from("calendar_events").insert(row);
      if (error) throw error;
      return;
    }

    const dates = generateOccurrenceDates(startDate, frequency, interval, recurrenceEnd);
    const originalStart = parseDate(newDate);
    const originalEnd = newEndDate ? parseDate(newEndDate) : null;

    const duration = originalEnd
      ? Math.round((originalEnd.getTime() - originalStart.getTime()) / 86400000)
      : 0;

    const rows = dates.map((date) => {
      const shiftedEnd =
        duration > 0 ? dateKey(addDays(parseDate(date), duration)) : undefined;

      return buildDatabaseRow(
        date,
        seriesId,
        frequency,
        recurrenceEnd || null,
        interval,
        shiftedEnd
      );
    });

    for (let index = 0; index < rows.length; index += 500) {
      const { error } = await supabase
        .from("calendar_events")
        .insert(rows.slice(index, index + 500));

      if (error) throw error;
    }
  }

  async function saveHoliday() {
    if (!editingId) return;

    const personal = newOwner === "Yi Xuan" || newOwner === "Fer";

    const { error } = await supabase
      .from("calendar_events")
      .update({
        title: newTitle.trim(),
        description: newDescription.trim() || null,
        event_type: "Public Holiday",
        start_date: newDate,
        end_date: newEndDate || null,
        calendar_owner: ownerToDb[newOwner],
        event_scope: personal ? "personal" : "both",
        belongs_to: personal
          ? newOwner === "Yi Xuan"
            ? memberId
            : FER_MEMBER_ID
          : null,
        is_all_day: true,
        start_time: null,
        end_time: null,
      })
      .eq("id", editingId)
      .eq("is_public_holiday", true);

    if (error) throw error;

    await loadEvents();
    resetForm();
  }

  async function resetHoliday(event: CalendarEvent) {
    if (!event.isPublicHoliday) return;

    if (!window.confirm("Restore this public holiday to its original details?")) {
      return;
    }

    const { error } = await supabase
      .from("calendar_events")
      .update({
        title: event.holidayOriginalTitle,
        start_date: event.holidayOriginalDate,
        end_date: null,
        description: "Penang public holiday",
        event_type: "Public Holiday",
        calendar_owner: "household",
        event_scope: "both",
        belongs_to: null,
        is_all_day: true,
        start_time: null,
        end_time: null,
        status: "active",
      })
      .eq("id", event.id)
      .eq("is_public_holiday", true);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    await loadEvents();
  }

  async function saveEvent(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();

    if (!newTitle.trim() || !newDate) return;

    if (newEndDate && newEndDate < newDate) {
      setErrorMessage("End date cannot be earlier than start date.");
      return;
    }

    if (newEndTime && !newTime) {
      setErrorMessage("Please enter a start time before an end time.");
      return;
    }

    if (newFrequency && newRecurrenceEnd && newRecurrenceEnd < newDate) {
      setErrorMessage("Repeat until date cannot be earlier than start date.");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      if (editingHoliday) {
        await saveHoliday();
        return;
      }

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
          const row = buildDatabaseRow(newDate, null, "", null, 1);
          const { error } = await supabase.from("calendar_events").insert(row);
          if (error) throw error;
        }
      } else {
        const selectedEvent = events.find((item) => item.id === editingId);
        if (!selectedEvent) throw new Error("Event not found.");

        const seriesId = selectedEvent.recurrenceSeriesId;

        if (!seriesId) {
          const row = buildDatabaseRow(newDate, null, "", null, 1);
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

          if (!choice || !["1", "2", "3"].includes(choice)) return;

          const frequency = newFrequency || selectedEvent.recurrenceFrequency;

          if (choice === "1") {
            const row = buildDatabaseRow(newDate, null, "", null, 1);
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
              frequency,
              newInterval,
              newRecurrenceEnd
            );
          }

          if (choice === "3") {
            const seriesEvents = events.filter(
              (item) => item.recurrenceSeriesId === seriesId
            );

            if (seriesEvents.length === 0) {
              throw new Error("No events were found in this series.");
            }

            const firstDate = seriesEvents.map((item) => item.date).sort()[0];
            const selectedOldDate = parseDate(selectedEvent.date);
            const selectedNewDate = parseDate(newDate);

            const shiftDays = Math.round(
              (selectedNewDate.getTime() - selectedOldDate.getTime()) / 86400000
            );

            const shiftedFirstDate = dateKey(addDays(parseDate(firstDate), shiftDays));
            const shiftedRecurrenceEnd = newRecurrenceEnd
              ? dateKey(addDays(parseDate(newRecurrenceEnd), shiftDays))
              : "";

            const { error: deleteError } = await supabase
              .from("calendar_events")
              .delete()
              .eq("recurrence_series_id", seriesId);

            if (deleteError) throw deleteError;

            await insertRecurringSeries(
              shiftedFirstDate,
              seriesId,
              frequency,
              newInterval,
              shiftedRecurrenceEnd
            );
          }
        }
      }

      await loadEvents();
      resetForm();
    } catch (error: any) {
      setErrorMessage(error?.message || "Unable to save event.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(event: CalendarEvent) {
    if (!window.confirm("Delete this event?")) return;

    try {
      if (event.isPublicHoliday) {
        const { error } = await supabase
          .from("calendar_events")
          .update({ status: "cancelled" })
          .eq("id", event.id)
          .eq("is_public_holiday", true);

        if (error) throw error;
      } else if (event.recurrenceSeriesId) {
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
          query = supabase.from("calendar_events").delete().eq("id", event.id);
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
      setErrorMessage(error?.message || "Unable to delete event.");
    }
  }

  function eventsForDay(day: Date) {
    const key = dateKey(day);

    return filteredEvents
      .filter((event) => {
        const lastDate = event.endDate || event.date;
        return event.date <= key && lastDate >= key;
      })
      .sort((a, b) => {
        if (!a.time && b.time) return -1;
        if (a.time && !b.time) return 1;
        return a.time.localeCompare(b.time);
      });
  }

  const selectedDay = parseDate(selectedDate);
  const selectedDayEvents = eventsForDay(selectedDay);

  function renderEventCard(event: CalendarEvent, compact = false) {
    return (
      <div
        className={`calendar-event calendar-event-owner-${slugify(event.owner)} ${compact ? "calendar-event-compact" : ""}`}
        key={`${event.id}-${selectedDate}-${compact ? "compact" : "full"}`}
        style={{
          borderLeftColor: event.color,
          backgroundColor: `${event.color}20`,
        }}
        title={`${event.title} · ${event.owner}`}
      >
        <div className="calendar-event-main">
          {event.time && (
            <span className="calendar-event-time">
              {event.time}
              {event.endTime ? ` – ${event.endTime}` : ""}
            </span>
          )}

          <span className="calendar-event-title">{event.title}</span>
          <span className="calendar-event-owner">{event.owner}</span>
        </div>

        {!compact && event.description && (
          <span className="calendar-event-description">
            {event.description}
          </span>
        )}

        {!compact && (
          <div className="calendar-event-actions">
            <button
              type="button"
              className="calendar-event-action-edit"
              onClick={() => startEditing(event)}
              aria-label={`Edit ${event.title}`}
              title="Edit"
            >
              Edit
            </button>

            {event.isPublicHoliday && (
              <button
                type="button"
                className="calendar-event-action-reset"
                onClick={() => resetHoliday(event)}
                aria-label={`Reset ${event.title}`}
                title="Reset"
              >
                Reset
              </button>
            )}

            <button
              type="button"
              className="calendar-event-action-delete"
              onClick={() => deleteEvent(event)}
              aria-label={`Delete ${event.title}`}
              title="Delete"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <main className="calendar-page">
      <header className="calendar-header">
        <div>
          <a
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              marginBottom: 16,
              padding: "8px 14px",
              borderRadius: 10,
              background: "#e8eee9",
              color: "#526d61",
              textDecoration: "none",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            ← Dashboard
          </a>

          <p className="calendar-eyebrow">NATYEX · PERSONAL & HOME</p>
          <h1>Calendar</h1>
          <p className="calendar-intro">Keep your life and household in sync.</p>
        </div>

        <button
          className="calendar-primary-button"
          onClick={() => {
            if (showForm) {
              resetForm();
            } else {
              setEditingId(null);
              setEditingHoliday(false);
              setShowForm(true);
            }
          }}
          type="button"
        >
          {showForm ? "Close" : "+ Add Event"}
        </button>
      </header>

      {errorMessage && (
        <p role="alert" style={{ color: "#a34f43", margin: "12px 0" }}>
          {errorMessage}
        </p>
      )}

      {holidayMessage && (
        <p style={{ color: "#657d72", fontSize: "13px", margin: "8px 0 14px" }}>
          {holidayMessage}
        </p>
      )}

      {showForm && (
        <form className="calendar-form" onSubmit={saveEvent}>
          <h2>{editingId ? "Edit Event" : "New Event"}</h2>

          {editingHoliday && (
            <p style={{ color: "#9b6e5d", fontSize: "13px" }}>
              Penang Public Holiday
            </p>
          )}

          <label>
            Event title
            <input
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="Enter event name"
              required
            />
          </label>

          <label>
            Description / Remarks
            <textarea
              value={newDescription}
              onChange={(event) => setNewDescription(event.target.value)}
              placeholder="Optional notes or remarks"
              rows={3}
              style={{
                width: "100%",
                padding: "10px 12px",
                border: "1px solid #d8ddd8",
                borderRadius: "8px",
                resize: "vertical",
                font: "inherit",
              }}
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

            {!editingHoliday && (
              <>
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
              </>
            )}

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

            {!editingHoliday && (
              <>
                <label>
                  Event Type
                  <select
                    value={newType}
                    onChange={(event) => setNewType(event.target.value)}
                  >
                    {eventTypes
                      .filter((type) => type !== "Public Holiday")
                      .map((type) => (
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
                          setNewInterval(Math.max(1, Number(event.target.value) || 1))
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
                              : dateKey(addYearsSafely(parseDate(newDate), 1))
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
              className={`calendar-filter-chip ${ownerFilter === owner ? "active" : ""}`}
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
                onClick={() => {
                  setView(item);
                  setSelectedDate(dateKey(currentDate));
                }}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className={`calendar-board calendar-board-${view.toLowerCase()}`}>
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
              onClick={() => {
                const today = new Date();
                setCurrentDate(today);
                setSelectedDate(dateKey(today));
              }}
            >
              Today
            </button>
            <button type="button" aria-label="Previous" onClick={() => navigate(-1)}>
              ←
            </button>
            <button type="button" aria-label="Next" onClick={() => navigate(1)}>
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
            const key = dateKey(day);
            const isToday = key === dateKey(new Date());
            const isCurrentMonth = day.getMonth() === currentDate.getMonth();
            const isSelected = key === selectedDate;

            return (
              <div
                key={key}
                className={[
                  "calendar-day",
                  isToday ? "is-today" : "",
                  isSelected ? "is-selected" : "",
                  view === "Month" && !isCurrentMonth ? "outside-month" : "",
                ].join(" ")}
                onClick={() => {
                  if (view === "Month") setSelectedDate(key);
                }}
                role={view === "Month" ? "button" : undefined}
                tabIndex={view === "Month" ? 0 : undefined}
                onKeyDown={(event) => {
                  if (
                    view === "Month" &&
                    (event.key === "Enter" || event.key === " ")
                  ) {
                    event.preventDefault();
                    setSelectedDate(key);
                  }
                }}
              >
                <div className="calendar-day-heading">
                  <span className="calendar-day-label">
                    <span className="calendar-day-weekday">
                      {weekdays[day.getDay()]}
                    </span>
                    <span className="calendar-day-number">{day.getDate()}</span>
                  </span>

                  {dayEvents.length > 0 && (
                    <span className="calendar-event-count">{dayEvents.length}</span>
                  )}
                </div>

                <div className="calendar-day-events">
                  {dayEvents.map((event) => renderEventCard(event, view === "Month"))}
                </div>
              </div>
            );
          })}
        </div>

        {view === "Month" && (
          <section className="calendar-mobile-selected-day">
            <div className="calendar-selected-day-heading">
              <div>
                <p>SELECTED DATE</p>
                <h3>{formatFullDate(selectedDay)}</h3>
              </div>
              <span>{selectedDayEvents.length} events</span>
            </div>

            {selectedDayEvents.length > 0 ? (
              <div className="calendar-selected-day-events">
                {selectedDayEvents.map((event) => renderEventCard(event))}
              </div>
            ) : (
              <div className="calendar-empty-day">
                No events scheduled for this day.
              </div>
            )}
          </section>
        )}
      </section>

      <footer className="calendar-footer">
        NATYEX Calendar · Shared household calendar
      </footer>

      <style jsx>{`
        .calendar-page {
          width: 100%;
          min-width: 0;
        }

        .calendar-day {
          min-width: 0;
        }

        .calendar-day-label {
          display: inline-flex;
          align-items: center;
          gap: 7px;
        }

        .calendar-day-weekday {
          display: none;
        }

        .calendar-day.is-selected {
          outline: 2px solid #8296ac;
          outline-offset: -2px;
          background: #f0f4f6;
        }

        .calendar-mobile-selected-day {
          display: none;
        }

        .calendar-event-main {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          gap: 4px 8px;
          min-width: 0;
        }

        .calendar-event-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 8px;
        }

        .calendar-event-actions button {
          border-radius: 6px;
          padding: 4px 9px;
          font-size: 11px;
          cursor: pointer;
          background: #fff;
        }

        .calendar-event-action-edit {
          border: 1px solid #9ba99f;
          color: #34433e;
        }

        .calendar-event-action-reset {
          border: 1px solid #b9a58c;
          color: #75634e;
        }

        .calendar-event-action-delete {
          border: 1px solid #c99b91;
          color: #9b5145;
        }

        .calendar-selected-day-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 14px;
        }

        .calendar-selected-day-heading p {
          margin: 0 0 5px;
          color: #8296ac;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.2px;
        }

        .calendar-selected-day-heading h3 {
          margin: 0;
          color: #465c6d;
          font-size: 17px;
          font-weight: 650;
        }

        .calendar-selected-day-heading > span {
          flex-shrink: 0;
          padding: 5px 10px;
          border-radius: 20px;
          background: #e8eef2;
          color: #617b8d;
          font-size: 12px;
        }

        .calendar-selected-day-events {
          display: grid;
          gap: 10px;
        }

        .calendar-empty-day {
          padding: 20px 14px;
          border: 1px dashed #d5dfe4;
          border-radius: 10px;
          color: #87949c;
          font-size: 13px;
          text-align: center;
        }

        @media (max-width: 700px) {
          .calendar-page {
            padding-bottom: 20px;
          }

          .calendar-header {
            align-items: flex-start;
            gap: 12px;
          }

          .calendar-header h1 {
            font-size: 27px;
          }

          .calendar-header .calendar-primary-button {
            flex-shrink: 0;
            white-space: nowrap;
          }

          .calendar-toolbar {
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: 12px;
          }

          .calendar-owner-filters {
            display: flex;
            flex-wrap: nowrap;
            gap: 7px;
            overflow-x: auto;
            padding-bottom: 5px;
            scrollbar-width: thin;
          }

          .calendar-owner-filters button {
            flex-shrink: 0;
          }

          .calendar-toolbar-right {
            display: grid;
            grid-template-columns: minmax(0, 1fr) auto;
            gap: 8px;
            width: 100%;
          }

          .calendar-toolbar-right .calendar-select {
            width: 100%;
            min-width: 0;
          }

          .calendar-view-switch {
            display: flex;
            flex-shrink: 0;
          }

          .calendar-board {
            padding: 12px !important;
            overflow: hidden;
          }

          .calendar-board-header {
            gap: 10px;
          }

          .calendar-board-header h2 {
            font-size: 18px;
          }

          .calendar-navigation {
            display: flex;
            gap: 5px;
          }

          .calendar-navigation button {
            min-width: 32px;
            padding: 6px 9px;
          }

          .calendar-weekdays {
            display: grid;
            grid-template-columns: repeat(7, minmax(0, 1fr));
            gap: 3px;
            margin-bottom: 5px;
          }

          .calendar-weekdays > div {
            min-width: 0;
            text-align: center;
            font-size: 10px;
          }

          /* Month view: compact calendar grid + full event list below */
          .calendar-grid-month {
            display: grid !important;
            grid-template-columns: repeat(7, minmax(0, 1fr)) !important;
            gap: 3px !important;
          }

          .calendar-grid-month .calendar-day {
            min-width: 0;
            min-height: 58px;
            padding: 5px 2px !important;
            border-radius: 7px;
            cursor: pointer;
          }

          .calendar-grid-month .calendar-day-heading {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 3px;
          }

          .calendar-grid-month .calendar-day-label {
            display: flex;
            flex-direction: column;
            gap: 2px;
          }

          .calendar-grid-month .calendar-day-number {
            font-size: 12px;
          }

          .calendar-grid-month .calendar-event-count {
            display: inline-flex;
            justify-content: center;
            align-items: center;
            min-width: 15px;
            height: 15px;
            padding: 0 3px;
            border-radius: 10px;
            font-size: 9px;
          }

          .calendar-grid-month .calendar-day-events {
            display: none !important;
          }

          .calendar-grid-month .calendar-day.outside-month {
            opacity: 0.38;
          }

          .calendar-mobile-selected-day {
            display: block;
            margin-top: 18px;
            padding-top: 16px;
            border-top: 1px solid #e3e8e8;
          }

          /* Week view: one complete row per day */
          .calendar-grid-week {
            display: flex !important;
            flex-direction: column !important;
            gap: 9px !important;
          }

          .calendar-grid-week .calendar-day {
            display: grid;
            grid-template-columns: 82px minmax(0, 1fr);
            align-items: start;
            gap: 10px;
            width: 100%;
            min-height: 70px;
            padding: 12px 10px !important;
            border-radius: 10px;
          }

          .calendar-grid-week .calendar-day-heading {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: 5px;
          }

          .calendar-grid-week .calendar-day-label {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: 3px;
          }

          .calendar-grid-week .calendar-day-weekday {
            display: block;
            color: #8296ac;
            font-size: 11px;
            font-weight: 700;
          }

          .calendar-grid-week .calendar-day-number {
            font-size: 19px;
            font-weight: 700;
          }

          .calendar-grid-week .calendar-day-events {
            display: grid;
            gap: 7px;
            min-width: 0;
          }

          .calendar-grid-week .calendar-event {
            margin: 0;
          }

          .calendar-grid-week .calendar-empty-day {
            padding: 8px 0;
            border: 0;
            text-align: left;
            font-size: 12px;
          }

          /* Day view: full readable agenda */
          .calendar-grid-day {
            display: flex !important;
            flex-direction: column !important;
          }

          .calendar-grid-day .calendar-day {
            width: 100%;
            padding: 0 !important;
            border: 0;
            background: transparent;
          }

          .calendar-grid-day .calendar-day-heading {
            display: none;
          }

          .calendar-grid-day .calendar-day-events {
            display: grid;
            gap: 10px;
            width: 100%;
          }

          .calendar-grid-day .calendar-event {
            width: 100%;
            padding: 13px !important;
            border-left-width: 4px !important;
            border-left-style: solid !important;
            border-radius: 10px;
          }

          .calendar-event-title {
            overflow-wrap: anywhere;
            white-space: normal;
            font-size: 14px;
            font-weight: 650;
          }

          .calendar-event-time {
            font-size: 12px;
            font-weight: 700;
          }

          .calendar-event-owner {
            font-size: 11px;
          }

          .calendar-event-description {
            display: block;
            margin-top: 7px;
            overflow-wrap: anywhere;
            white-space: normal;
            font-size: 12px;
            line-height: 1.5;
          }

          .calendar-event-actions button {
            min-height: 30px;
            padding: 5px 10px;
          }

          .calendar-form-grid {
            grid-template-columns: minmax(0, 1fr) !important;
          }
        }

        @media (max-width: 380px) {
          .calendar-grid-week .calendar-day {
            grid-template-columns: 68px minmax(0, 1fr);
            gap: 7px;
            padding: 10px 8px !important;
          }

          .calendar-toolbar-right {
            grid-template-columns: minmax(0, 1fr);
          }

          .calendar-view-switch {
            width: 100%;
          }

          .calendar-view-switch button {
            flex: 1;
          }
        }
      `}</style>
    </main>
  );
}
