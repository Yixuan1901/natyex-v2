
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type InventoryItem = {
  id: string;
  household_id: string;
  area_id: string | null;
  name: string;
  category: string | null;
  brand: string | null;
  unit: string;
  current_stock: number;
  low_stock_threshold: number;
  target_stock: number;
  notes: string | null;
  is_active: boolean;
  created_at: string;
};

type Area = {
  id: string;
  name: string;
};

type Transaction = {
  id: string;
  inventory_id: string;
  transaction_type: "purchase" | "consumption" | "adjustment";
  quantity: number;
  unit_price: number | null;
  notes: string | null;
  created_at: string;
};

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

function formatDate(value: string) {
  return new Date(value).toLocaleDateString();
}

export default function HouseholdPage() {
  const [householdId, setHouseholdId] = useState("");
  const [userId, setUserId] = useState("");

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [activeTab, setActiveTab] = useState<
    "inventory" | "low-stock" | "history"
  >("inventory");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [unit, setUnit] = useState("pcs");
  const [currentStock, setCurrentStock] = useState("0");
  const [lowThreshold, setLowThreshold] = useState("0");
  const [targetStock, setTargetStock] = useState("0");
  const [areaId, setAreaId] = useState("");
  const [notes, setNotes] = useState("");

  async function loadData() {
    const supabase = createClient();

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      window.location.href = "/login";
      return;
    }

    setUserId(authData.user.id);

    const { data: membership, error: membershipError } =
      await supabase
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

    const [inventoryResult, areaResult, transactionResult] =
      await Promise.all([
        supabase
          .from("household_inventory")
          .select("*")
          .eq("household_id", id)
          .eq("is_active", true)
          .order("name"),

        supabase
          .from("household_areas")
          .select("id, name")
          .eq("household_id", id)
          .eq("is_active", true)
          .order("sort_order"),

        supabase
          .from("household_inventory_transactions")
          .select("*")
          .eq("household_id", id)
          .order("created_at", { ascending: false }),
      ]);

    if (inventoryResult.error) throw inventoryResult.error;
    if (areaResult.error) throw areaResult.error;
    if (transactionResult.error) throw transactionResult.error;

    setInventory(inventoryResult.data || []);
    setAreas(areaResult.data || []);
    setTransactions(transactionResult.data || []);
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
            err instanceof Error
              ? err.message
              : "Unable to load Household."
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

  const lowStockItems = useMemo(
    () =>
      inventory.filter(
        (item) =>
          Number(item.current_stock) <=
          Number(item.low_stock_threshold)
      ),
    [inventory]
  );

  const totalItems = inventory.length;

  const resetForm = () => {
    setName("");
    setCategory("");
    setBrand("");
    setUnit("pcs");
    setCurrentStock("0");
    setLowThreshold("0");
    setTargetStock("0");
    setAreaId("");
    setNotes("");
    setEditingItem(null);
    setFormOpen(false);
  };

  function openEditForm(item: InventoryItem) {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category || "");
    setBrand(item.brand || "");
    setUnit(item.unit || "pcs");
    setCurrentStock(String(item.current_stock));
    setLowThreshold(String(item.low_stock_threshold));
    setTargetStock(String(item.target_stock));
    setAreaId(item.area_id || "");
    setNotes(item.notes || "");
    setFormOpen(true);
  }

  async function handleSaveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!name.trim() || !householdId) return;

    const current = Number(currentStock);
    const threshold = Number(lowThreshold);
    const target = Number(targetStock);

    if (
      !Number.isFinite(current) ||
      !Number.isFinite(threshold) ||
      !Number.isFinite(target) ||
      current < 0 ||
      threshold < 0 ||
      target < 0
    ) {
      setError("Stock quantities must be valid numbers of 0 or above.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();

      const values = {
        household_id: householdId,
        area_id: areaId || null,
        name: name.trim(),
        category: category.trim() || null,
        brand: brand.trim() || null,
        unit: unit.trim() || "pcs",
        current_stock: current,
        low_stock_threshold: threshold,
        target_stock: target,
        notes: notes.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (editingItem) {
        const { error: updateError } = await supabase
          .from("household_inventory")
          .update(values)
          .eq("id", editingItem.id)
          .eq("household_id", householdId);

        if (updateError) throw updateError;

        setNotice("Inventory item updated.");
      } else {
        const { error: insertError } = await supabase
          .from("household_inventory")
          .insert({
            ...values,
            created_by: userId,
          });

        if (insertError) throw insertError;

        setNotice("Inventory item added.");
      }

      await loadData();
      resetForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save item."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem(item: InventoryItem) {
    if (!window.confirm(`Archive "${item.name}" from inventory?`)) return;

    try {
      setError("");
      setNotice("");

      const supabase = createClient();

      const { error: updateError } = await supabase
        .from("household_inventory")
        .update({
          is_active: false,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (updateError) throw updateError;

      await loadData();
      setNotice("Inventory item archived.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to archive item."
      );
    }
  }

  async function recordTransaction(
    item: InventoryItem,
    type: "purchase" | "consumption"
  ) {
    const quantityText = window.prompt(
      `${type === "purchase" ? "Purchased" : "Consumed"} quantity for ${item.name}:`,
      String(
        type === "purchase"
          ? Math.max(
              0,
              Number(item.target_stock) - Number(item.current_stock)
            )
          : 1
      )
    );

    if (quantityText === null) return;

    const quantity = Number(quantityText);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Quantity must be greater than 0.");
      return;
    }

    let price: number | null = null;

    if (type === "purchase") {
      const priceText = window.prompt(
        "Unit price (RM), or leave blank:",
        ""
      );

      if (priceText === null) return;

      if (priceText.trim() !== "") {
        price = Number(priceText);

        if (!Number.isFinite(price) || price < 0) {
          setError("Please enter a valid unit price.");
          return;
        }
      }
    }

    try {
      setError("");
      setNotice("");

      const supabase = createClient();

      const nextStock =
        type === "purchase"
          ? Number(item.current_stock) + quantity
          : Number(item.current_stock) - quantity;

      if (nextStock < 0) {
        setError("Consumption cannot exceed current stock.");
        return;
      }

      const { error: transactionError } = await supabase
        .from("household_inventory_transactions")
        .insert({
          household_id: householdId,
          inventory_id: item.id,
          transaction_type: type,
          quantity,
          unit_price: price,
          created_by: userId,
        });

      if (transactionError) throw transactionError;

      const { error: updateError } = await supabase
        .from("household_inventory")
        .update({
          current_stock: nextStock,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (updateError) throw updateError;

      await loadData();
      setNotice(
        type === "purchase"
          ? `${item.name} stock updated after purchase.`
          : `${item.name} consumption recorded.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to record stock transaction."
      );
    }
  }

  function renderInventoryItem(item: InventoryItem) {
    const isLow =
      Number(item.current_stock) <= Number(item.low_stock_threshold);

    const toBuy = Math.max(
      0,
      Number(item.target_stock) - Number(item.current_stock)
    );

    const area = areas.find((area) => area.id === item.area_id);

    return (
      <div
        key={item.id}
        style={{
          padding: "16px 0",
          borderBottom: "1px solid #eee9e1",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div style={{ flex: 1, minWidth: 180 }}>
          <strong style={{ color: "#51483f", fontSize: 15 }}>
            {item.name}
          </strong>

          <p style={{ margin: "5px 0", color: "#82776c", fontSize: 12 }}>
            {[item.brand, item.category, area?.name]
              .filter(Boolean)
              .join(" · ") || "Household item"}
          </p>

          <div style={{ color: "#51483f", fontSize: 13 }}>
            Stock: <strong>{item.current_stock} {item.unit}</strong>
            {" · "}Low at {item.low_stock_threshold} {item.unit}
            {" · "}Target {item.target_stock} {item.unit}
          </div>

          {isLow && (
            <p style={{ margin: "6px 0 0", color: "#a66d42", fontSize: 12 }}>
              Low stock · Buy {toBuy} {item.unit} to reach target
            </p>
          )}
        </div>

        <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => recordTransaction(item, "purchase")}
            style={primaryButton}
          >
            + Purchase
          </button>

          <button
            type="button"
            onClick={() => recordTransaction(item, "consumption")}
            style={secondaryButton}
          >
            − Use
          </button>

          <button
            type="button"
            onClick={() => openEditForm(item)}
            style={secondaryButton}
          >
            Edit
          </button>

          <button
            type="button"
            onClick={() => deleteItem(item)}
            style={{ ...secondaryButton, color: "#a3483d" }}
          >
            Archive
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="settings-page">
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

      <p className="eyebrow">PERSONAL & HOME MANAGEMENT</p>
      <h1>Household</h1>
      <p className="settings-intro">
        Manage household inventory, monitor supplies and keep track of stock.
      </p>

      {loading ? (
        <section className="settings-card">
          <p>Loading Household...</p>
        </section>
      ) : error && !householdId ? (
        <section className="settings-card">
          <p style={{ color: "#a3483d" }}>{error}</p>
        </section>
      ) : (
        <>
          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              margin: "22px 0",
            }}
          >
            {[
              { id: "inventory", label: "📦 Inventory" },
              { id: "low-stock", label: "⚠️ Low Stock" },
              { id: "history", label: "🧾 Stock History" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setActiveTab(tab.id as typeof activeTab)
                }
                style={{
                  ...primaryButton,
                  background:
                    activeTab === tab.id ? "#a58b61" : "#fff",
                  color:
                    activeTab === tab.id ? "#fff" : "#51483f",
                  border: "1px solid #e2ded5",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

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

          {activeTab === "inventory" && (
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
                  <h2 style={{ margin: 0 }}>Household Inventory</h2>
                  <p style={{ color: "#82776c", fontSize: 13 }}>
                    Your household supplies and their current quantities.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (formOpen) {
                      resetForm();
                    } else {
                      setEditingItem(null);
                      setFormOpen(true);
                    }
                  }}
                  style={primaryButton}
                >
                  + Add Item
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                  gap: 12,
                  marginTop: 20,
                }}
              >
                <div style={{ background: "#f3eee3", padding: 14, borderRadius: 12 }}>
                  <p className="eyebrow">TOTAL ITEMS</p>
                  <h2 style={{ margin: "5px 0", color: "#a58b61" }}>
                    {totalItems}
                  </h2>
                </div>

                <div style={{ background: "#f7eee5", padding: 14, borderRadius: 12 }}>
                  <p className="eyebrow">LOW STOCK</p>
                  <h2 style={{ margin: "5px 0", color: "#a66d42" }}>
                    {lowStockItems.length}
                  </h2>
                </div>
              </div>

              {formOpen && (
                <form
                  onSubmit={handleSaveItem}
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
                    <h3 style={{ margin: 0 }}>
                      {editingItem ? "Edit Inventory Item" : "New Inventory Item"}
                    </h3>
                  </div>

                  <div>
                    <label style={labelStyle}>Item Name *</label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Eggs"
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Category</label>
                    <input
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="e.g. Groceries"
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Brand</label>
                    <input
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="Optional"
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Storage Area</label>
                    <select
                      value={areaId}
                      onChange={(e) => setAreaId(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">Not specified</option>
                      {areas.map((area) => (
                        <option key={area.id} value={area.id}>
                          {area.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={labelStyle}>Unit *</label>
                    <input
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="pcs, tray, pack..."
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Current Stock</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={currentStock}
                      onChange={(e) => setCurrentStock(e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Low Stock Threshold</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={lowThreshold}
                      onChange={(e) => setLowThreshold(e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Target Stock</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={targetStock}
                      onChange={(e) => setTargetStock(e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={labelStyle}>Notes</label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Optional notes"
                      style={inputStyle}
                    />
                  </div>

                  <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8 }}>
                    <button
                      type="submit"
                      disabled={saving}
                      style={primaryButton}
                    >
                      {saving
                        ? "Saving..."
                        : editingItem
                          ? "Save Changes"
                          : "Add to Inventory"}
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

              {inventory.length === 0 ? (
                <p style={{ color: "#82776c", marginTop: 22 }}>
                  No inventory items yet. Add your first household item.
                </p>
              ) : (
                <div style={{ marginTop: 12 }}>
                  {inventory.map(renderInventoryItem)}
                </div>
              )}
            </section>
          )}

          {activeTab === "low-stock" && (
            <section className="settings-card">
              <h2>Low Stock</h2>
              <p style={{ color: "#82776c", fontSize: 13 }}>
                Items at or below their low-stock threshold.
              </p>

              {lowStockItems.length === 0 ? (
                <p style={{ color: "#82776c" }}>
                  All household supplies are sufficiently stocked.
                </p>
              ) : (
                lowStockItems.map((item) => {
                  const toBuy = Math.max(
                    0,
                    Number(item.target_stock) - Number(item.current_stock)
                  );

                  return (
                    <div
                      key={item.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 12,
                        padding: "14px 0",
                        borderBottom: "1px solid #eee9e1",
                      }}
                    >
                      <div>
                        <strong style={{ color: "#51483f" }}>
                          {item.name}
                        </strong>
                        <p style={{ margin: "5px 0", color: "#82776c", fontSize: 12 }}>
                          Current: {item.current_stock} {item.unit}
                          {" · "}Threshold: {item.low_stock_threshold} {item.unit}
                        </p>
                        <strong style={{ color: "#a66d42", fontSize: 13 }}>
                          To Buy: {toBuy} {item.unit}
                        </strong>
                      </div>

                      <button
                        type="button"
                        onClick={() => recordTransaction(item, "purchase")}
                        style={primaryButton}
                      >
                        Record Purchase
                      </button>
                    </div>
                  );
                })
              )}
            </section>
          )}

          {activeTab === "history" && (
            <section className="settings-card">
              <h2>Stock History</h2>
              <p style={{ color: "#82776c", fontSize: 13 }}>
                Recorded purchases and consumption.
              </p>

              {transactions.length === 0 ? (
                <p style={{ color: "#82776c" }}>
                  No stock transactions recorded yet.
                </p>
              ) : (
                transactions.map((transaction) => {
                  const item = inventory.find(
                    (entry) => entry.id === transaction.inventory_id
                  );

                  return (
                    <div
                      key={transaction.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 12,
                        padding: "13px 0",
                        borderBottom: "1px solid #eee9e1",
                      }}
                    >
                      <div>
                        <strong style={{ color: "#51483f" }}>
                          {item?.name || "Inventory item"}
                        </strong>
                        <p style={{ margin: "4px 0", color: "#82776c", fontSize: 12 }}>
                          {transaction.transaction_type} · {formatDate(transaction.created_at)}
                        </p>
                      </div>

                      <div style={{ textAlign: "right" }}>
                        <strong style={{ color: "#526d61" }}>
                          {transaction.transaction_type === "consumption" ? "−" : "+"}
                          {transaction.quantity} {item?.unit || ""}
                        </strong>
                        {transaction.unit_price !== null && (
                          <p style={{ margin: "4px 0 0", color: "#82776c", fontSize: 12 }}>
                            RM {Number(transaction.unit_price).toFixed(2)} / unit
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          )}
        </>
      )}
    <button
  type="button"
  aria-label="Back to top"
  title="Back to Top"
  onClick={() =>
    window.scrollTo({ top: 0, behavior: "smooth" })
  }
  style={{
    position: "fixed",
    right: 24,
    bottom: 24,
    zIndex: 900,
    width: 48,
    height: 48,
    borderRadius: "50%",
    border: "none",
    background: "#b66e4e",
    color: "#fff",
    fontSize: 24,
    fontWeight: 600,
    cursor: "pointer",
    boxShadow: "0 4px 12px rgba(0,0,0,0.18)",
  }}
>
  ↑
</button>
    </main>
  );
}

