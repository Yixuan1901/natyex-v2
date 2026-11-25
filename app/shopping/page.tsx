"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type Row = Record<string, any>;
type Purpose = "personal" | "work_claim" | "buy_for_others";
type LogisticsStatus = "china" | "sea" | "malaysia" | "received";

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 13px",
  border: "1px solid #e2ded5",
  borderRadius: 10,
  background: "#fff",
  color: "#51483f",
  fontFamily: "inherit",
  fontSize: 14,
};

const primaryButton: React.CSSProperties = {
  border: "none",
  borderRadius: 10,
  padding: "10px 16px",
  background: "#a58b61",
  color: "#fff",
  fontFamily: "inherit",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryButton: React.CSSProperties = {
  border: "1px solid #e2ded5",
  borderRadius: 10,
  padding: "8px 12px",
  background: "#fff",
  color: "#51483f",
  fontFamily: "inherit",
  fontWeight: 600,
  cursor: "pointer",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 7,
  color: "#51483f",
  fontSize: 13,
  fontWeight: 600,
};

const statusLabels: Record<LogisticsStatus, string> = {
  china: "China",
  sea: "Sea",
  malaysia: "Malaysia",
  received: "Received",
};

const purposeLabels: Record<Purpose, string> = {
  personal: "Personal Use",
  work_claim: "Work Claim",
  buy_for_others: "Buy for Others",
};

const statusOrder: LogisticsStatus[] = [
  "china",
  "sea",
  "malaysia",
  "received",
];

function money(value: unknown) {
  return `RM ${Number(value || 0).toFixed(2)}`;
}

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ShoppingPage() {
  const [householdId, setHouseholdId] = useState("");
  const [userId, setUserId] = useState("");
  const [shoppingListId, setShoppingListId] = useState("");

  const [items, setItems] = useState<Row[]>([]);
  const [statusHistory, setStatusHistory] = useState<Row[]>([]);

  const [activeTab, setActiveTab] = useState<
    "items" | "logistics" | "monthly"
  >("items");

  const [purposeFilter, setPurposeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(localDateValue());
  const [purpose, setPurpose] = useState<Purpose>("personal");
  const [itemNotes, setItemNotes] = useState("");

  const [selectedMonth, setSelectedMonth] = useState(
    localDateValue().slice(0, 7)
  );

  async function loadData() {
    const supabase = createClient();

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      window.location.href = "/login";
      return;
    }

    const currentUserId = authData.user.id;
    setUserId(currentUserId);

    const { data: membership, error: membershipError } = await supabase
      .from("household_members")
      .select("household_id")
      .eq("user_id", currentUserId)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();

    if (membershipError) throw membershipError;

    if (!membership?.household_id) {
      throw new Error("No active household found for your account.");
    }

    const currentHouseholdId = membership.household_id;
    setHouseholdId(currentHouseholdId);

    // Keep using the existing shopping list as the parent record.
    const { data: lists, error: listError } = await supabase
      .from("shopping_lists")
      .select("id")
      .eq("household_id", currentHouseholdId)
      .order("created_at", { ascending: true })
      .limit(1);

    if (listError) throw listError;

    let listId = lists?.[0]?.id;

    // Create a default PDD list only if no list exists.
    if (!listId) {
      const { data: newList, error: createListError } = await supabase
        .from("shopping_lists")
        .insert({
          household_id: currentHouseholdId,
          name: "PDD Purchases",
          description: "Pinduoduo purchase and logistics records",
          list_type: "pdd",
          status: "active",
          created_by: currentUserId,
        })
        .select("id")
        .single();

      if (createListError) throw createListError;
      listId = newList.id;
    }

    setShoppingListId(listId);

    const [itemResult, historyResult] = await Promise.all([
      supabase
        .from("shopping_list_items")
        .select("*")
        .eq("household_id", currentHouseholdId)
        .order("purchased_at", { ascending: false }),

      supabase
        .from("shopping_item_status_history")
        .select("*")
        .eq("household_id", currentHouseholdId)
        .order("created_at", { ascending: false }),
    ]);

    if (itemResult.error) throw itemResult.error;
    if (historyResult.error) throw historyResult.error;

    setItems(itemResult.data || []);
    setStatusHistory(historyResult.data || []);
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
            err instanceof Error ? err.message : "Unable to load Shopping."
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

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesPurpose =
        purposeFilter === "all" || item.purpose === purposeFilter;
      const matchesStatus =
        statusFilter === "all" ||
        (item.logistics_status || "china") === statusFilter;

      return matchesPurpose && matchesStatus;
    });
  }, [items, purposeFilter, statusFilter]);

  const personalItems = items.filter(
    (item) => item.purpose === "personal"
  );

  const monthlyPersonalItems = personalItems.filter((item) => {
    const date = item.purchased_at || item.created_at;
    return date && date.slice(0, 7) === selectedMonth;
  });

  const monthlyPersonalTotal = monthlyPersonalItems.reduce(
    (sum, item) => sum + Number(item.actual_price || 0),
    0
  );

  const totalPersonalSpent = personalItems.reduce(
    (sum, item) => sum + Number(item.actual_price || 0),
    0
  );

  const pendingCount = items.filter(
    (item) => item.logistics_status !== "received"
  ).length;

  const receivedCount = items.filter(
    (item) => item.logistics_status === "received"
  ).length;

  function resetForm() {
    setItemName("");
    setItemPrice("");
    setPurchaseDate(localDateValue());
    setPurpose("personal");
    setItemNotes("");
    setFormOpen(false);
  }

  async function handleAddItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!itemName.trim() || !shoppingListId || !householdId) return;

    const price = Number(itemPrice);

    if (itemPrice.trim() === "" || !Number.isFinite(price) || price < 0) {
      setError("Please enter a valid purchase amount.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();

      const { error: insertError } = await supabase
        .from("shopping_list_items")
        .insert({
          household_id: householdId,
          shopping_list_id: shoppingListId,
          name: itemName.trim(),
          actual_price: price,
          purchased_at: new Date(
            `${purchaseDate}T12:00:00`
          ).toISOString(),
          purpose,
          notes: itemNotes.trim() || null,
          is_purchased: true,
          logistics_status: "china",
          created_by: userId,
        });

      if (insertError) throw insertError;

      await loadData();
      resetForm();
      setNotice("Purchase record added.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add purchase."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateLogistics(
    item: Row,
    nextStatus: LogisticsStatus
  ) {
    const currentStatus = (item.logistics_status ||
      "china") as LogisticsStatus;

    if (currentStatus === nextStatus) return;

    const quantityInput = window.prompt(
      `Quantity for "${item.name}" at ${statusLabels[nextStatus]}:`,
      ""
    );

    if (quantityInput === null) return;

    const quantity = Number(quantityInput);

    if (
      quantityInput.trim() === "" ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setError("Please enter a quantity greater than 0.");
      return;
    }

    let condition: string | null = item.condition || null;

    if (nextStatus === "received") {
      const enteredCondition = window.prompt(
        `Condition after receiving "${item.name}":\n(e.g. Good, Damaged, Missing parts)`,
        condition || "Good"
      );

      if (enteredCondition === null) return;
      condition = enteredCondition.trim() || "Not specified";
    }

    try {
      setError("");
      setNotice("");

      const supabase = createClient();

      // Record each status update and its quantity.
      const { error: historyError } = await supabase
        .from("shopping_item_status_history")
        .insert({
          household_id: householdId,
          shopping_item_id: item.id,
          logistics_status: nextStatus,
          quantity,
          updated_by: userId,
        });

      if (historyError) throw historyError;

      const updateValues: Row = {
        logistics_status: nextStatus,
        updated_at: new Date().toISOString(),
      };

      if (nextStatus === "received") {
        updateValues.condition = condition;
      }

      const { error: updateError } = await supabase
        .from("shopping_list_items")
        .update(updateValues)
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (updateError) throw updateError;

      await loadData();
      setNotice(
        `${item.name}: logistics updated to ${statusLabels[nextStatus]}.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update logistics."
      );
    }
  }

  async function updateCondition(item: Row) {
    const entered = window.prompt(
      `Condition for "${item.name}":`,
      item.condition || "Good"
    );

    if (entered === null) return;

    try {
      setError("");
      const supabase = createClient();

      const { error: updateError } = await supabase
        .from("shopping_list_items")
        .update({
          condition: entered.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (updateError) throw updateError;

      await loadData();
      setNotice("Received condition updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update condition."
      );
    }
  }

  async function updatePrice(item: Row) {
    const entered = window.prompt(
      `Purchase amount for "${item.name}" (RM):`,
      String(item.actual_price ?? "")
    );

    if (entered === null) return;

    const price = Number(entered);

    if (entered.trim() === "" || !Number.isFinite(price) || price < 0) {
      setError("Please enter a valid amount.");
      return;
    }

    try {
      setError("");
      const supabase = createClient();

      const { error: updateError } = await supabase
        .from("shopping_list_items")
        .update({
          actual_price: price,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (updateError) throw updateError;

      await loadData();
      setNotice("Purchase amount updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update amount."
      );
    }
  }

  async function updatePurpose(item: Row, nextPurpose: Purpose) {
    try {
      setError("");
      const supabase = createClient();

      const { error: updateError } = await supabase
        .from("shopping_list_items")
        .update({
          purpose: nextPurpose,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (updateError) throw updateError;

      await loadData();
      setNotice("Purchase purpose updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update purpose."
      );
    }
  }

  async function deleteItem(item: Row) {
    if (!window.confirm(`Delete "${item.name}" and its status history?`)) {
      return;
    }

    try {
      setError("");
      const supabase = createClient();

      const { error: deleteError } = await supabase
        .from("shopping_list_items")
        .delete()
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (deleteError) throw deleteError;

      await loadData();
      setNotice("Purchase record deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete purchase."
      );
    }
  }

  function renderItem(item: Row) {
    const currentStatus = (item.logistics_status ||
      "china") as LogisticsStatus;

    const itemHistory = statusHistory.filter(
      (entry) => entry.shopping_item_id === item.id
    );

    return (
      <article
        key={item.id}
        style={{
          padding: 16,
          border: "1px solid #e9e3d9",
          borderRadius: 14,
          background: "#fff",
          marginTop: 12,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: 1, minWidth: 180 }}>
            <strong style={{ color: "#51483f", fontSize: 16 }}>
              {item.name}
            </strong>

            <p style={{ color: "#82776c", fontSize: 12, margin: "5px 0" }}>
              Purchased: {formatDate(item.purchased_at || item.created_at)}
            </p>

            <span
              style={{
                display: "inline-block",
                marginTop: 4,
                padding: "4px 9px",
                borderRadius: 20,
                background:
                  item.purpose === "personal"
                    ? "#e8eee9"
                    : item.purpose === "work_claim"
                    ? "#e9edf2"
                    : "#f3eee7",
                color: "#62594e",
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              {purposeLabels[item.purpose as Purpose] || "Personal Use"}
            </span>
          </div>

          <div style={{ textAlign: "right" }}>
            <strong style={{ color: "#526d61", fontSize: 16 }}>
              {money(item.actual_price)}
            </strong>
            <div style={{ marginTop: 6 }}>
              <button
                type="button"
                onClick={() => updatePrice(item)}
                style={secondaryButton}
              >
                Edit Price
              </button>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <label style={labelStyle}>Purpose</label>
          <select
            value={item.purpose || "personal"}
            onChange={(event) =>
              updatePurpose(item, event.target.value as Purpose)
            }
            style={{ ...inputStyle, maxWidth: 280 }}
          >
            <option value="personal">Personal Use</option>
            <option value="work_claim">Work Claim</option>
            <option value="buy_for_others">Buy for Others</option>
          </select>
        </div>

        <div style={{ marginTop: 16 }}>
          <label style={labelStyle}>Logistics Status</label>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
              gap: 5,
            }}
          >
            {statusOrder.map((status, index) => {
              const isCurrent = currentStatus === status;
              const isPast =
                statusOrder.indexOf(currentStatus) >= index;

              return (
                <div key={status} style={{ textAlign: "center" }}>
                  <div
                    style={{
                      height: 5,
                      borderRadius: 5,
                      marginBottom: 7,
                      background: isPast ? "#829987" : "#e9e3d9",
                    }}
                  />
                  <span
                    style={{
                      fontSize: 11,
                      color: isCurrent ? "#526d61" : "#82776c",
                      fontWeight: isCurrent ? 700 : 400,
                    }}
                  >
                    {statusLabels[status]}
                  </span>
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: 12 }}>
            <select
              value={currentStatus}
              onChange={(event) =>
                updateLogistics(item, event.target.value as LogisticsStatus)
              }
              style={inputStyle}
            >
              <option value="china">China</option>
              <option value="sea">Sea</option>
              <option value="malaysia">Malaysia</option>
              <option value="received">Received</option>
            </select>
            <p style={{ color: "#9a9084", fontSize: 11, margin: "6px 0 0" }}>
              Select a new status. You can enter the quantity for that update.
            </p>
          </div>
        </div>

        {currentStatus === "received" && (
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 10,
              background: "#e8eee9",
            }}
          >
            <div style={{ color: "#526d61", fontWeight: 600, fontSize: 13 }}>
              Received Condition
            </div>
            <p style={{ margin: "5px 0 8px", color: "#62594e", fontSize: 13 }}>
              {item.condition || "No condition recorded"}
            </p>
            <button
              type="button"
              onClick={() => updateCondition(item)}
              style={secondaryButton}
            >
              Edit Condition
            </button>
          </div>
        )}

        {itemHistory.length > 0 && (
          <details style={{ marginTop: 14 }}>
            <summary
              style={{
                cursor: "pointer",
                color: "#82776c",
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              Status Update History ({itemHistory.length})
            </summary>

            <div style={{ marginTop: 8 }}>
              {itemHistory.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "8px 0",
                    borderBottom: "1px solid #eee9e1",
                    fontSize: 12,
                    color: "#82776c",
                  }}
                >
                  <span>
                    {statusLabels[entry.logistics_status as LogisticsStatus] ||
                      entry.logistics_status}
                    {" · "}
                    {formatDate(entry.created_at)}
                  </span>
                  <strong style={{ color: "#51483f" }}>
                    Qty: {entry.quantity}
                  </strong>
                </div>
              ))}
            </div>
          </details>
        )}

        <div style={{ marginTop: 14, textAlign: "right" }}>
          <button
            type="button"
            onClick={() => deleteItem(item)}
            style={{ ...secondaryButton, color: "#a3483d" }}
          >
            Delete Record
          </button>
        </div>
      </article>
    );
  }

  return (
    <main className="settings-page">
      <a
        href="/"
        className="back-link"
        style={{ marginBottom: 16, display: "inline-block" }}
      >
        ← Dashboard
      </a>

      <p className="eyebrow">SHOPPING · PDD TRACKER</p>
      <h1>Shopping</h1>
      <p className="settings-intro">
        Track your PDD purchases, logistics, received condition and monthly
        personal spending.
      </p>

      {loading ? (
        <section className="settings-card">
          <p>Loading Shopping...</p>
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
              style={{ borderLeft: "4px solid #6b8b76" }}
            >
              <p style={{ margin: 0, color: "#526d61" }}>{notice}</p>
            </section>
          )}

          {error && householdId && (
            <section
              className="settings-card"
              style={{ borderLeft: "4px solid #b54735" }}
            >
              <p style={{ margin: 0, color: "#a3483d" }}>{error}</p>
            </section>
          )}

          <section
            className="settings-card"
            style={{ marginTop: 18 }}
          >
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
                <h2 style={{ margin: 0 }}>PDD Purchases</h2>
                <p style={{ color: "#82776c", fontSize: 13 }}>
                  Each product is tracked separately.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setFormOpen(!formOpen)}
                style={primaryButton}
              >
                + Add Purchase
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
                gap: 10,
                marginTop: 18,
              }}
            >
              <div style={{ background: "#f3eee7", padding: 13, borderRadius: 12 }}>
                <p className="eyebrow">TOTAL ITEMS</p>
                <h2 style={{ margin: "5px 0", color: "#a58b61" }}>
                  {items.length}
                </h2>
              </div>

              <div style={{ background: "#f3eee7", padding: 13, borderRadius: 12 }}>
                <p className="eyebrow">IN TRANSIT</p>
                <h2 style={{ margin: "5px 0", color: "#a58b61" }}>
                  {pendingCount}
                </h2>
              </div>

              <div style={{ background: "#e8eee9", padding: 13, borderRadius: 12 }}>
                <p className="eyebrow">RECEIVED</p>
                <h2 style={{ margin: "5px 0", color: "#526d61" }}>
                  {receivedCount}
                </h2>
              </div>

              <div style={{ background: "#e8eee9", padding: 13, borderRadius: 12 }}>
                <p className="eyebrow">PERSONAL SPENT</p>
                <h2 style={{ margin: "5px 0", color: "#526d61", fontSize: 19 }}>
                  {money(totalPersonalSpent)}
                </h2>
              </div>
            </div>

            {formOpen && (
              <form
                onSubmit={handleAddItem}
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 12,
                  marginTop: 20,
                  padding: 16,
                  borderRadius: 12,
                  background: "#faf8f4",
                }}
              >
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={labelStyle}>Product Name *</label>
                  <input
                    value={itemName}
                    onChange={(event) => setItemName(event.target.value)}
                    placeholder="Enter product name"
                    required
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Purchase Amount (RM) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={itemPrice}
                    onChange={(event) => setItemPrice(event.target.value)}
                    placeholder="0.00"
                    required
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Purchase Date *</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(event) => setPurchaseDate(event.target.value)}
                    required
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Purpose *</label>
                  <select
                    value={purpose}
                    onChange={(event) =>
                      setPurpose(event.target.value as Purpose)
                    }
                    style={inputStyle}
                  >
                    <option value="personal">Personal Use</option>
                    <option value="work_claim">Work Claim</option>
                    <option value="buy_for_others">Buy for Others</option>
                  </select>
                </div>

                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={labelStyle}>Notes</label>
                  <input
                    value={itemNotes}
                    onChange={(event) => setItemNotes(event.target.value)}
                    placeholder="Optional notes"
                    style={inputStyle}
                  />
                </div>

                <div
                  style={{
                    gridColumn: "1 / -1",
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="submit"
                    disabled={saving}
                    style={primaryButton}
                  >
                    {saving ? "Saving..." : "Save Purchase"}
                  </button>
                  <button
                    type="button"
                    onClick={resetForm}
                    style={secondaryButton}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>

          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              margin: "20px 0",
            }}
          >
            {[
              { id: "items", label: "All Purchases" },
              { id: "logistics", label: "Logistics" },
              { id: "monthly", label: "Monthly Spending" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setActiveTab(tab.id as "items" | "logistics" | "monthly")
                }
                style={{
                  ...secondaryButton,
                  background: activeTab === tab.id ? "#a58b61" : "#fff",
                  color: activeTab === tab.id ? "#fff" : "#51483f",
                  borderColor: activeTab === tab.id ? "#a58b61" : "#e2ded5",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "items" && (
            <section className="settings-card">
              <h2>All Purchases ({filteredItems.length})</h2>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: 10,
                  marginTop: 14,
                }}
              >
                <div>
                  <label style={labelStyle}>Purpose</label>
                  <select
                    value={purposeFilter}
                    onChange={(event) => setPurposeFilter(event.target.value)}
                    style={inputStyle}
                  >
                    <option value="all">All Purposes</option>
                    <option value="personal">Personal Use</option>
                    <option value="work_claim">Work Claim</option>
                    <option value="buy_for_others">Buy for Others</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Logistics</label>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    style={inputStyle}
                  >
                    <option value="all">All Statuses</option>
                    <option value="china">China</option>
                    <option value="sea">Sea</option>
                    <option value="malaysia">Malaysia</option>
                    <option value="received">Received</option>
                  </select>
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <p style={{ color: "#82776c", marginTop: 20 }}>
                  No purchase records found.
                </p>
              ) : (
                filteredItems.map(renderItem)
              )}
            </section>
          )}

          {activeTab === "logistics" && (
            <section className="settings-card">
              <h2>Logistics Tracking</h2>
              <p style={{ color: "#82776c", fontSize: 13 }}>
                Update each product's status manually as it moves through
                delivery.
              </p>

              {items.length === 0 ? (
                <p style={{ color: "#82776c" }}>No purchases to track yet.</p>
              ) : (
                items.map(renderItem)
              )}
            </section>
          )}

          {activeTab === "monthly" && (
            <section className="settings-card">
              <h2>Monthly Personal Spending</h2>
              <p style={{ color: "#82776c", fontSize: 13 }}>
                Only Personal Use purchases are included. Work Claim and Buy
                for Others are excluded.
              </p>

              <div style={{ marginTop: 18, maxWidth: 260 }}>
                <label style={labelStyle}>Select Month</label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  style={inputStyle}
                />
              </div>

              <div
                style={{
                  marginTop: 18,
                  padding: 18,
                  borderRadius: 12,
                  background: "#e8eee9",
                }}
              >
                <p className="eyebrow">PERSONAL SPENDING</p>
                <h1 style={{ color: "#526d61", margin: "6px 0" }}>
                  {money(monthlyPersonalTotal)}
                </h1>
                <p style={{ color: "#82776c", fontSize: 12, margin: 0 }}>
                  {monthlyPersonalItems.length} purchase(s) in {selectedMonth}
                </p>
              </div>

              <h3 style={{ marginTop: 24 }}>Purchase Breakdown</h3>

              {monthlyPersonalItems.length === 0 ? (
                <p style={{ color: "#82776c" }}>
                  No Personal Use purchases recorded for this month.
                </p>
              ) : (
                monthlyPersonalItems.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      padding: "13px 0",
                      borderBottom: "1px solid #eee9e1",
                    }}
                  >
                    <div>
                      <strong style={{ color: "#51483f" }}>{item.name}</strong>
                      <p
                        style={{
                          margin: "4px 0 0",
                          color: "#82776c",
                          fontSize: 12,
                        }}
                      >
                        {formatDate(item.purchased_at || item.created_at)}
                      </p>
                    </div>
                    <strong style={{ color: "#526d61" }}>
                      {money(item.actual_price)}
                    </strong>
                  </div>
                ))
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
