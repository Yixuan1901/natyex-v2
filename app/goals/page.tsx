"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type GoalStatus =
  | "not_started"
  | "in_progress"
  | "on_hold"
  | "completed"
  | "cancelled";

type MilestoneStatus = "not_started" | "in_progress" | "completed";

type Goal = {
  id: string;
  household_id: string;
  title: string;
  description: string | null;
  belongs_to: string | null;
  goal_year: number | null;
  target_date: string | null;
  status: GoalStatus;
  progress_percent: number;
  last_updated_date: string | null;
  progress_remark: string | null;
  created_by: string | null;
  created_at: string;
};

type Milestone = {
  id: string;
  household_id: string;
  goal_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  status: MilestoneStatus;
  completed_at: string | null;
  sort_order: number | null;
  created_at: string;
};

const owners = ["NATYEX", "Yi Xuan", "Fer"];

const ownerColors: Record<string, { background: string; color: string }> = {
  NATYEX: { background: "#edf0e5", color: "#68764f" },
  "Yi Xuan": { background: "#e8eef2", color: "#617b8d" },
  Fer: { background: "#f5eae3", color: "#a87555" },
};

const goalStatuses: { value: GoalStatus; label: string }[] = [
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const milestoneStatuses: { value: MilestoneStatus; label: string }[] = [
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
];

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 13px",
  border: "1px solid #e2e6df",
  borderRadius: 10,
  background: "#fff",
  color: "#45534b",
  fontFamily: "inherit",
  fontSize: 14,
};

const primaryButton: React.CSSProperties = {
  border: "none",
  borderRadius: 10,
  padding: "10px 16px",
  background: "#7c8b65",
  color: "#fff",
  fontFamily: "inherit",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryButton: React.CSSProperties = {
  border: "1px solid #e2e6df",
  borderRadius: 10,
  padding: "8px 12px",
  background: "#fff",
  color: "#526157",
  fontFamily: "inherit",
  fontWeight: 600,
  cursor: "pointer",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 7,
  color: "#526157",
  fontSize: 13,
  fontWeight: 600,
};

const cardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #e5e8df",
  borderRadius: 15,
  padding: 16,
  marginBottom: 14,
};

const modalOverlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  background: "rgba(45, 53, 46, 0.48)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
};

const modalStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 650,
  maxHeight: "90vh",
  overflowY: "auto",
  background: "#fff",
  borderRadius: 18,
  padding: 24,
  boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
};

const dashboardButtonStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  padding: "9px 15px",
  borderRadius: 10,
  border: "1px solid #dfe5d8",
  background: "#edf0e7",
  color: "#657451",
  fontSize: 13,
  fontWeight: 600,
  textDecoration: "none",
  transition: "all 0.2s ease",
};

function formatDate(value: string | null) {
  if (!value) return "No target date";

  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "short", year: "numeric" }
  );
}

function today() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function statusLabel(status: string) {
  const all = [...goalStatuses, ...milestoneStatuses];
  return all.find((item) => item.value === status)?.label || status;
}

function statusColor(status: string) {
  switch (status) {
    case "completed":
      return { background: "#e5eee2", color: "#527052" };
    case "in_progress":
      return { background: "#e8eef2", color: "#617b8d" };
    case "on_hold":
      return { background: "#f5eee0", color: "#94774c" };
    case "cancelled":
      return { background: "#f5e9e5", color: "#a66d52" };
    default:
      return { background: "#f1eee8", color: "#82776c" };
  }
}

function ownerColor(owner: string | null) {
  return ownerColors[owner || "NATYEX"] || ownerColors.NATYEX;
}

export default function GoalsPage() {
  const [householdId, setHouseholdId] = useState("");
  const [userId, setUserId] = useState("");
  const [goals, setGoals] = useState<Goal[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [activeTab, setActiveTab] = useState<"goals" | "milestones">("goals");
  const [ownerFilter, setOwnerFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  const [goalTitle, setGoalTitle] = useState("");
  const [goalDescription, setGoalDescription] = useState("");
  const [goalOwner, setGoalOwner] = useState("NATYEX");
  const [goalYear, setGoalYear] = useState(String(new Date().getFullYear()));
  const [goalTargetDate, setGoalTargetDate] = useState("");
  const [goalStatus, setGoalStatus] = useState<GoalStatus>("not_started");
  const [goalProgress, setGoalProgress] = useState("0");
  const [goalRemark, setGoalRemark] = useState("");

  const [selectedGoalId, setSelectedGoalId] = useState("");
  const [milestoneFormOpen, setMilestoneFormOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] =
    useState<Milestone | null>(null);

  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDescription, setMilestoneDescription] = useState("");
  const [milestoneDate, setMilestoneDate] = useState("");
  const [milestoneStatus, setMilestoneStatus] =
    useState<MilestoneStatus>("not_started");

  async function loadData() {
    const supabase = createClient();

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      window.location.href = "/login";
      return;
    }

    setUserId(authData.user.id);

    const { data: membership, error: membershipError } = await supabase
      .from("household_members")
      .select("household_id")
      .eq("user_id", authData.user.id)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership?.household_id) {
      throw new Error("No active household found for your account.");
    }

    const id = membership.household_id;
    setHouseholdId(id);

    const [goalResult, milestoneResult] = await Promise.all([
      supabase
        .from("goals")
        .select("*")
        .eq("household_id", id)
        .order("goal_year", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("goal_milestones")
        .select("*")
        .eq("household_id", id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
    ]);

    if (goalResult.error) throw goalResult.error;
    if (milestoneResult.error) throw milestoneResult.error;

    setGoals((goalResult.data || []) as Goal[]);
    setMilestones((milestoneResult.data || []) as Milestone[]);
  }

  useEffect(() => {
    let mounted = true;

    async function initialise() {
      try {
        setLoading(true);
        setError("");
        await loadData();
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error ? err.message : "Unable to load Goals."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initialise();

    return () => {
      mounted = false;
    };
  }, []);

  const filteredGoals = useMemo(() => {
    return goals.filter((goal) => {
      const matchesOwner =
        ownerFilter === "All" || goal.belongs_to === ownerFilter;
      const matchesStatus =
        statusFilter === "All" || goal.status === statusFilter;

      return matchesOwner && matchesStatus;
    });
  }, [goals, ownerFilter, statusFilter]);

  const selectedGoal = goals.find((goal) => goal.id === selectedGoalId);

  const selectedMilestones = milestones.filter(
    (item) => item.goal_id === selectedGoalId
  );

  const completedGoals = goals.filter(
    (goal) => goal.status === "completed"
  ).length;

  const inProgressGoals = goals.filter(
    (goal) => goal.status === "in_progress"
  ).length;

  const completedMilestones = milestones.filter(
    (item) => item.status === "completed"
  ).length;

  function resetGoalForm() {
    setGoalTitle("");
    setGoalDescription("");
    setGoalOwner("NATYEX");
    setGoalYear(String(new Date().getFullYear()));
    setGoalTargetDate("");
    setGoalStatus("not_started");
    setGoalProgress("0");
    setGoalRemark("");
    setEditingGoal(null);
    setGoalFormOpen(false);
  }

  function openNewGoal() {
    resetGoalForm();
    setError("");
    setGoalFormOpen(true);
  }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("create") === "1") {
      openNewGoal();
    }
  }, []);

  function openGoalEdit(goal: Goal) {
    setEditingGoal(goal);
    setGoalTitle(goal.title);
    setGoalDescription(goal.description || "");
    setGoalOwner(goal.belongs_to || "NATYEX");
    setGoalYear(String(goal.goal_year || new Date().getFullYear()));
    setGoalTargetDate(goal.target_date || "");
    setGoalStatus(goal.status || "not_started");
    setGoalProgress(String(goal.progress_percent ?? 0));
    setGoalRemark(goal.progress_remark || "");
    setError("");
    setGoalFormOpen(true);
    setActiveTab("goals");
  }

  async function saveGoal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!goalTitle.trim() || !householdId) return;

    const progress = Number(goalProgress);
    const year = Number(goalYear);

    if (
      !Number.isInteger(progress) ||
      progress < 0 ||
      progress > 100
    ) {
      setError("Progress must be a whole number between 0 and 100.");
      return;
    }

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      setError("Please enter a valid goal year.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();

      const values = {
        household_id: householdId,
        title: goalTitle.trim(),
        description: goalDescription.trim() || null,
        belongs_to: goalOwner,
        goal_year: year,
        target_date: goalTargetDate || null,
        status: goalStatus,
        progress_percent: progress,
        last_updated_date: today(),
        progress_remark: goalRemark.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (editingGoal) {
        const { error: updateError } = await supabase
          .from("goals")
          .update(values)
          .eq("id", editingGoal.id)
          .eq("household_id", householdId);

        if (updateError) throw updateError;
        setNotice("Goal updated.");
      } else {
        const { error: insertError } = await supabase
          .from("goals")
          .insert({
            ...values,
            created_by: userId,
          });

        if (insertError) throw insertError;
        setNotice("Goal created.");
      }

      await loadData();
      resetGoalForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save goal.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteGoal(goal: Goal) {
    if (
      !window.confirm(
        `Delete "${goal.title}" and all its milestones? This cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();

      const { error: deleteError } = await supabase
        .from("goals")
        .delete()
        .eq("id", goal.id)
        .eq("household_id", householdId);

      if (deleteError) throw deleteError;

      if (selectedGoalId === goal.id) setSelectedGoalId("");
      if (editingGoal?.id === goal.id) resetGoalForm();

      await loadData();
      setNotice("Goal deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete goal.");
    } finally {
      setSaving(false);
    }
  }

  function resetMilestoneForm() {
    setMilestoneTitle("");
    setMilestoneDescription("");
    setMilestoneDate("");
    setMilestoneStatus("not_started");
    setEditingMilestone(null);
    setMilestoneFormOpen(false);
  }

  function openNewMilestone() {
    resetMilestoneForm();
    setError("");
    setMilestoneFormOpen(true);
  }

  function openMilestoneEdit(item: Milestone) {
    setEditingMilestone(item);
    setSelectedGoalId(item.goal_id);
    setMilestoneTitle(item.title);
    setMilestoneDescription(item.description || "");
    setMilestoneDate(item.target_date || "");
    setMilestoneStatus(item.status || "not_started");
    setError("");
    setMilestoneFormOpen(true);
  }

  async function saveMilestone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!milestoneTitle.trim() || !selectedGoalId || !householdId) return;

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();

      const values = {
        household_id: householdId,
        goal_id: selectedGoalId,
        title: milestoneTitle.trim(),
        description: milestoneDescription.trim() || null,
        target_date: milestoneDate || null,
        status: milestoneStatus,
        completed_at:
          milestoneStatus === "completed"
            ? editingMilestone?.completed_at || new Date().toISOString()
            : null,
        updated_at: new Date().toISOString(),
      };

      if (editingMilestone) {
        const { error: updateError } = await supabase
          .from("goal_milestones")
          .update(values)
          .eq("id", editingMilestone.id)
          .eq("household_id", householdId);

        if (updateError) throw updateError;
        setNotice("Milestone updated.");
      } else {
        const { error: insertError } = await supabase
          .from("goal_milestones")
          .insert({
            ...values,
            sort_order: selectedMilestones.length,
          });

        if (insertError) throw insertError;
        setNotice("Milestone added.");
      }

      await loadData();
      resetMilestoneForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save milestone."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteMilestone(item: Milestone) {
    if (!window.confirm(`Delete milestone "${item.title}"?`)) return;

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();

      const { error: deleteError } = await supabase
        .from("goal_milestones")
        .delete()
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (deleteError) throw deleteError;

      if (editingMilestone?.id === item.id) resetMilestoneForm();

      await loadData();
      setNotice("Milestone deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete milestone."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateMilestoneStatus(
    item: Milestone,
    status: MilestoneStatus
  ) {
    try {
      setError("");
      setNotice("");

      const supabase = createClient();

      const { error: updateError } = await supabase
        .from("goal_milestones")
        .update({
          status,
          completed_at:
            status === "completed" ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (updateError) throw updateError;

      await loadData();
      setNotice("Milestone status updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update milestone."
      );
    }
  }

  function renderGoalCard(goal: Goal) {
    const goalMilestones = milestones.filter(
      (item) => item.goal_id === goal.id
    );

    const completed = goalMilestones.filter(
      (item) => item.status === "completed"
    ).length;

    const colors = statusColor(goal.status);
    const ownerStyle = ownerColor(goal.belongs_to);

    return (
      <div key={goal.id} style={cardStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                gap: 7,
                flexWrap: "wrap",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <span
                style={{
                  padding: "4px 9px",
                  borderRadius: 20,
                  background: ownerStyle.background,
                  color: ownerStyle.color,
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                {goal.belongs_to || "NATYEX"}
              </span>

              <span
                style={{
                  padding: "4px 9px",
                  borderRadius: 20,
                  background: colors.background,
                  color: colors.color,
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                {statusLabel(goal.status)}
              </span>
            </div>

            <h3
              style={{
                color: "#45534b",
                fontSize: 17,
                margin: "0 0 6px",
                overflowWrap: "anywhere",
              }}
            >
              {goal.title}
            </h3>

            <p style={{ color: "#7c8b65", fontSize: 12, margin: 0 }}>
              {goal.goal_year || "No year"} · {formatDate(goal.target_date)}
            </p>
          </div>

          <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => openGoalEdit(goal)}
              style={{ ...secondaryButton, padding: "6px 9px", fontSize: 12 }}
            >
              Edit
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => deleteGoal(goal)}
              style={{
                ...secondaryButton,
                padding: "6px 9px",
                fontSize: 12,
                color: "#a3483d",
              }}
            >
              Delete
            </button>
          </div>
        </div>

        {goal.description && (
          <p
            style={{
              color: "#78847e",
              fontSize: 13,
              lineHeight: 1.6,
              margin: "12px 0",
              whiteSpace: "pre-wrap",
            }}
          >
            {goal.description}
          </p>
        )}

        <div style={{ marginTop: 16 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 7,
              color: "#78847e",
              fontSize: 12,
            }}
          >
            <strong>Progress</strong>
            <strong style={{ color: "#71866c" }}>
              {goal.progress_percent || 0}%
            </strong>
          </div>

          <div
            style={{
              height: 9,
              background: "#eeeae2",
              borderRadius: 20,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${Math.min(100, Math.max(0, goal.progress_percent || 0))}%`,
                height: "100%",
                background: "#8b9c7b",
                borderRadius: 20,
                transition: "width 0.2s",
              }}
            />
          </div>
        </div>

        {goal.progress_remark && (
          <p
            style={{
              color: "#78847e",
              fontSize: 12,
              margin: "10px 0 0",
              whiteSpace: "pre-wrap",
            }}
          >
            {goal.progress_remark}
          </p>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            marginTop: 16,
            paddingTop: 12,
            borderTop: "1px solid #e9ece5",
          }}
        >
          <span style={{ color: "#78847e", fontSize: 12 }}>
            {completed}/{goalMilestones.length} milestones completed
          </span>

          <button
            type="button"
            onClick={() => {
              setSelectedGoalId(goal.id);
              setActiveTab("milestones");
              resetMilestoneForm();
            }}
            style={{
              ...secondaryButton,
              color: "#71866c",
              borderColor: "#dce5d8",
              fontSize: 12,
            }}
          >
            View Milestones →
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="settings-page">
      <a
        href="/"
        style={{ ...dashboardButtonStyle, marginBottom: 16 }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = "#e2e9d9";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "#edf0e7";
        }}
      >
        ← Dashboard
      </a>

      <p className="eyebrow">PERSONAL DEVELOPMENT</p>
      <h1>Goals</h1>
      <p className="settings-intro">
        Turn your plans into achievable milestones.
      </p>

      {loading ? (
        <section className="settings-card">
          <p>Loading Goals...</p>
        </section>
      ) : error && !householdId ? (
        <section className="settings-card">
          <p style={{ color: "#a3483d" }}>{error}</p>
        </section>
      ) : (
        <>
          {notice && (
            <section
              className="settings-card"
              style={{ borderLeft: "4px solid #71866c" }}
            >
              <p style={{ margin: 0, color: "#526d61" }}>{notice}</p>
            </section>
          )}

          {error && householdId && !goalFormOpen && !milestoneFormOpen && (
            <section
              className="settings-card"
              style={{ borderLeft: "4px solid #b54735" }}
            >
              <p style={{ margin: 0, color: "#a3483d" }}>{error}</p>
            </section>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 10,
              margin: "22px 0",
            }}
          >
            {[
              { label: "TOTAL GOALS", value: goals.length, color: "#7c8b65" },
              { label: "IN PROGRESS", value: inProgressGoals, color: "#71869c" },
              { label: "COMPLETED", value: completedGoals, color: "#71866c" },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  background: "#edf0e7",
                  padding: 12,
                  borderRadius: 12,
                  minWidth: 0,
                }}
              >
                <p
                  className="eyebrow"
                  style={{ fontSize: 9, overflowWrap: "anywhere" }}
                >
                  {item.label}
                </p>
                <h2
                  style={{
                    margin: "5px 0 0",
                    color: item.color,
                    fontSize: 25,
                  }}
                >
                  {item.value}
                </h2>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              margin: "22px 0",
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab("goals")}
              style={{
                ...primaryButton,
                background: activeTab === "goals" ? "#7c8b65" : "#fff",
                color: activeTab === "goals" ? "#fff" : "#526157",
                border: "1px solid #e2e6df",
              }}
            >
              My Goals
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("milestones")}
              style={{
                ...primaryButton,
                background: activeTab === "milestones" ? "#7c8b65" : "#fff",
                color: activeTab === "milestones" ? "#fff" : "#526157",
                border: "1px solid #e2e6df",
              }}
            >
              Milestones
            </button>
          </div>

          {activeTab === "goals" && (
            <section className="settings-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h2 style={{ margin: 0 }}>My Goals</h2>
                  <p style={{ color: "#78847e", fontSize: 13 }}>
                    Create, organise and track your goals.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openNewGoal}
                  style={primaryButton}
                >
                  + Add Goal
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                  gap: 10,
                  margin: "20px 0",
                }}
              >
                <div>
                  <label style={labelStyle}>Belongs To</label>
                  <select
                    value={ownerFilter}
                    onChange={(e) => setOwnerFilter(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="All">All</option>
                    {owners.map((owner) => (
                      <option key={owner} value={owner}>
                        {owner}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="All">All Status</option>
                    {goalStatuses.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredGoals.length === 0 ? (
                <div
                  style={{
                    padding: "30px 15px",
                    textAlign: "center",
                    color: "#78847e",
                    background: "#f7f8f4",
                    borderRadius: 12,
                  }}
                >
                  <p style={{ margin: 0, fontWeight: 600 }}>
                    {goals.length === 0
                      ? "No goals yet."
                      : "No goals match your filters."}
                  </p>
                  <p style={{ fontSize: 13 }}>
                    {goals.length === 0
                      ? "Start by creating your first goal."
                      : "Try changing your filters."}
                  </p>
                </div>
              ) : (
                <div style={{ marginTop: 16 }}>
                  {filteredGoals.map(renderGoalCard)}
                </div>
              )}
            </section>
          )}

          {activeTab === "milestones" && (
            <section className="settings-card">
              <h2>Milestones</h2>
              <p style={{ color: "#78847e", fontSize: 13 }}>
                Track your progress and achievements.
              </p>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  margin: "16px 0",
                }}
              >
                <div
                  style={{
                    flex: 1,
                    minWidth: 110,
                    background: "#edf0e7",
                    borderRadius: 12,
                    padding: 13,
                  }}
                >
                  <p className="eyebrow">TOTAL MILESTONES</p>
                  <h2 style={{ color: "#7c8b65", margin: "5px 0" }}>
                    {milestones.length}
                  </h2>
                </div>

                <div
                  style={{
                    flex: 1,
                    minWidth: 110,
                    background: "#e5eee2",
                    borderRadius: 12,
                    padding: 13,
                  }}
                >
                  <p className="eyebrow">COMPLETED</p>
                  <h2 style={{ color: "#71866c", margin: "5px 0" }}>
                    {completedMilestones}
                  </h2>
                </div>
              </div>

              <div>
                <label style={labelStyle}>Select Goal</label>
                <select
                  value={selectedGoalId}
                  onChange={(e) => {
                    setSelectedGoalId(e.target.value);
                    resetMilestoneForm();
                  }}
                  style={inputStyle}
                >
                  <option value="">Choose a goal...</option>
                  {goals.map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.title} ({goal.belongs_to || "NATYEX"})
                    </option>
                  ))}
                </select>
              </div>

              {selectedGoal && (
                <div
                  style={{
                    marginTop: 16,
                    padding: 14,
                    background: "#edf0e7",
                    borderRadius: 12,
                  }}
                >
                  <p className="eyebrow">SELECTED GOAL</p>
                  <h3 style={{ color: "#45534b", margin: "5px 0" }}>
                    {selectedGoal.title}
                  </h3>
                  <p style={{ color: "#78847e", fontSize: 12, margin: 0 }}>
                    {selectedGoal.progress_percent || 0}% progress ·{" "}
                    {selectedGoal.belongs_to}
                  </p>
                </div>
              )}

              {selectedGoalId && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                    marginTop: 20,
                  }}
                >
                  <h3 style={{ margin: 0, color: "#45534b" }}>
                    Goal Milestones
                  </h3>

                  <button
                    type="button"
                    onClick={openNewMilestone}
                    style={primaryButton}
                  >
                    + Add Milestone
                  </button>
                </div>
              )}

              {!selectedGoalId ? (
                <p style={{ color: "#78847e", marginTop: 22 }}>
                  Select a goal to view and manage its milestones.
                </p>
              ) : selectedMilestones.length === 0 ? (
                <p style={{ color: "#78847e", marginTop: 22 }}>
                  No milestones yet. Add the first milestone for this goal.
                </p>
              ) : (
                <div style={{ marginTop: 18 }}>
                  {selectedMilestones.map((item, index) => {
                    const colors = statusColor(item.status);

                    return (
                      <div
                        key={item.id}
                        style={{
                          display: "flex",
                          gap: 12,
                          padding: "15px 0",
                          borderBottom: "1px solid #e9ece5",
                        }}
                      >
                        <div
                          style={{
                            width: 30,
                            height: 30,
                            flexShrink: 0,
                            borderRadius: "50%",
                            background:
                              item.status === "completed"
                                ? "#e5eee2"
                                : "#edf0e7",
                            color:
                              item.status === "completed"
                                ? "#527052"
                                : "#7c8b65",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          {item.status === "completed" ? "✓" : index + 1}
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: 8,
                              flexWrap: "wrap",
                            }}
                          >
                            <strong
                              style={{
                                color: "#45534b",
                                overflowWrap: "anywhere",
                              }}
                            >
                              {item.title}
                            </strong>

                            <span
                              style={{
                                padding: "4px 8px",
                                borderRadius: 20,
                                background: colors.background,
                                color: colors.color,
                                fontSize: 10,
                                fontWeight: 600,
                              }}
                            >
                              {statusLabel(item.status)}
                            </span>
                          </div>

                          {item.description && (
                            <p
                              style={{
                                color: "#78847e",
                                fontSize: 12,
                                margin: "6px 0",
                                whiteSpace: "pre-wrap",
                              }}
                            >
                              {item.description}
                            </p>
                          )}

                          <p
                            style={{
                              color: "#7c8b65",
                              fontSize: 11,
                              margin: "6px 0 10px",
                            }}
                          >
                            Target: {formatDate(item.target_date)}
                            {item.completed_at &&
                              ` · Completed ${formatDate(item.completed_at)}`}
                          </p>

                          <div
                            style={{
                              display: "flex",
                              gap: 6,
                              flexWrap: "wrap",
                            }}
                          >
                            <select
                              aria-label={`Status for ${item.title}`}
                              value={item.status}
                              onChange={(e) =>
                                updateMilestoneStatus(
                                  item,
                                  e.target.value as MilestoneStatus
                                )
                              }
                              style={{
                                ...inputStyle,
                                width: "auto",
                                padding: "6px 8px",
                                fontSize: 12,
                              }}
                            >
                              {milestoneStatuses.map((status) => (
                                <option
                                  key={status.value}
                                  value={status.value}
                                >
                                  {status.label}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => openMilestoneEdit(item)}
                              style={{
                                ...secondaryButton,
                                padding: "6px 10px",
                                fontSize: 12,
                              }}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => deleteMilestone(item)}
                              style={{
                                ...secondaryButton,
                                padding: "6px 10px",
                                fontSize: 12,
                                color: "#a3483d",
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Goal Modal */}
      {goalFormOpen && (
        <div
          style={modalOverlayStyle}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) resetGoalForm();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="goal-modal-title"
            style={modalStyle}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                marginBottom: 20,
                paddingBottom: 14,
                borderBottom: "1px solid #e9ece5",
              }}
            >
              <div>
                <p className="eyebrow">PERSONAL DEVELOPMENT</p>
                <h2
                  id="goal-modal-title"
                  style={{ color: "#45534b", margin: "5px 0 0" }}
                >
                  {editingGoal ? "Edit Goal" : "Add New Goal"}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close"
                disabled={saving}
                onClick={resetGoalForm}
                style={{
                  ...secondaryButton,
                  width: 36,
                  height: 36,
                  padding: 0,
                  fontSize: 20,
                  borderRadius: "50%",
                }}
              >
                ×
              </button>
            </div>

            {error && (
              <p style={{ color: "#a3483d", fontSize: 13 }}>{error}</p>
            )}

            <form
              onSubmit={saveGoal}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 14,
              }}
            >
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Goal Title *</label>
                <input
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="What do you want to achieve?"
                  required
                  style={inputStyle}
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Description</label>
                <textarea
                  value={goalDescription}
                  onChange={(e) => setGoalDescription(e.target.value)}
                  placeholder="Describe your goal..."
                  rows={3}
                  style={{ ...inputStyle, resize: "vertical" }}
                />
              </div>

              <div>
                <label style={labelStyle}>Belongs To *</label>
                <select
                  value={goalOwner}
                  onChange={(e) => setGoalOwner(e.target.value)}
                  style={inputStyle}
                >
                  {owners.map((owner) => (
                    <option key={owner} value={owner}>
                      {owner}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>Goal Year *</label>
                <input
                  type="number"
                  min="2000"
                  max="2100"
                  value={goalYear}
                  onChange={(e) => setGoalYear(e.target.value)}
                  required
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Target Date</label>
                <input
                  type="date"
                  value={goalTargetDate}
                  onChange={(e) => setGoalTargetDate(e.target.value)}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Status</label>
                <select
                  value={goalStatus}
                  onChange={(e) => setGoalStatus(e.target.value as GoalStatus)}
                  style={inputStyle}
                >
                  {goalStatuses.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>Progress (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={goalProgress}
                  onChange={(e) => setGoalProgress(e.target.value)}
                  style={inputStyle}
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Progress Remark</label>
                <textarea
                  value={goalRemark}
                  onChange={(e) => setGoalRemark(e.target.value)}
                  placeholder="Record your latest progress..."
                  rows={2}
                  style={{ ...inputStyle, resize: "vertical" }}
                />
              </div>

              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 8,
                  flexWrap: "wrap",
                  paddingTop: 8,
                  borderTop: "1px solid #e9ece5",
                }}
              >
                <button
                  type="button"
                  disabled={saving}
                  onClick={resetGoalForm}
                  style={secondaryButton}
                >
                  Cancel
                </button>

                <button type="submit" disabled={saving} style={primaryButton}>
                  {saving
                    ? "Saving..."
                    : editingGoal
                      ? "Save Changes"
                      : "Create Goal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Milestone Modal */}
      {milestoneFormOpen && (
        <div
          style={modalOverlayStyle}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) {
              resetMilestoneForm();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="milestone-modal-title"
            style={modalStyle}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                marginBottom: 20,
                paddingBottom: 14,
                borderBottom: "1px solid #e9ece5",
              }}
            >
              <div>
                <p className="eyebrow">GOAL MILESTONES</p>
                <h2
                  id="milestone-modal-title"
                  style={{ color: "#45534b", margin: "5px 0 0" }}
                >
                  {editingMilestone ? "Edit Milestone" : "Add New Milestone"}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close"
                disabled={saving}
                onClick={resetMilestoneForm}
                style={{
                  ...secondaryButton,
                  width: 36,
                  height: 36,
                  padding: 0,
                  fontSize: 20,
                  borderRadius: "50%",
                }}
              >
                ×
              </button>
            </div>

            {error && (
              <p style={{ color: "#a3483d", fontSize: 13 }}>{error}</p>
            )}

            <form
              onSubmit={saveMilestone}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 14,
              }}
            >
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Goal</label>
                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 10,
                    background: "#edf0e7",
                    color: "#657451",
                    fontSize: 13,
                  }}
                >
                  {selectedGoal?.title || "Selected Goal"}
                </div>
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Milestone Title *</label>
                <input
                  value={milestoneTitle}
                  onChange={(e) => setMilestoneTitle(e.target.value)}
                  placeholder="What is the next achievement?"
                  required
                  style={inputStyle}
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Description</label>
                <textarea
                  value={milestoneDescription}
                  onChange={(e) => setMilestoneDescription(e.target.value)}
                  placeholder="Optional details..."
                  rows={3}
                  style={{ ...inputStyle, resize: "vertical" }}
                />
              </div>

              <div>
                <label style={labelStyle}>Target Date</label>
                <input
                  type="date"
                  value={milestoneDate}
                  onChange={(e) => setMilestoneDate(e.target.value)}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Status</label>
                <select
                  value={milestoneStatus}
                  onChange={(e) =>
                    setMilestoneStatus(e.target.value as MilestoneStatus)
                  }
                  style={inputStyle}
                >
                  {milestoneStatuses.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </div>

              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 8,
                  flexWrap: "wrap",
                  paddingTop: 8,
                  borderTop: "1px solid #e9ece5",
                }}
              >
                <button
                  type="button"
                  disabled={saving}
                  onClick={resetMilestoneForm}
                  style={secondaryButton}
                >
                  Cancel
                </button>

                <button type="submit" disabled={saving} style={primaryButton}>
                  {saving
                    ? "Saving..."
                    : editingMilestone
                      ? "Save Changes"
                      : "Add Milestone"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Back to Top */}
      <button
        type="button"
        aria-label="Back to top"
        title="Back to Top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        style={{
          position: "fixed",
          right: 24,
          bottom: 24,
          zIndex: 900,
          width: 48,
          height: 48,
          borderRadius: "50%",
          border: "none",
          background: "#7c8b65",
          color: "#fff",
          fontSize: 24,
          fontWeight: 600,
          cursor: "pointer",
          boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        }}
      >
        ↑
      </button>
    </main>
  );
}
