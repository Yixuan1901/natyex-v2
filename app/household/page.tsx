
"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "../../lib/supabase/client";
import { FINANCE_ACCOUNTS, syncPurchaseExpense } from "../../lib/finance/syncPurchaseExpense";

type InventoryItem = {
  id: string;
  household_id: string;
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

type Transaction = {
  id: string;
  inventory_id: string;
  transaction_type: "purchase" | "consumption" | "adjustment";
  quantity: number;
  unit_price: number | null;
  notes: string | null;
  created_at: string;
};

const categories = [
  "Personal Care",
  "Cleaning Supplies",
  "Daily & Paper Essentials",
  "Food",
];

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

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
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function toDateInputValue(value: string) {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function dateInputToIso(value: string) {
  const [year, month, day] = value.split("-").map(Number);

  // Use local noon to avoid date shifting due to timezone conversion.
  return new Date(year, month - 1, day, 12, 0, 0).toISOString();
}

export default function HouseholdPage() {
  const [householdId, setHouseholdId] = useState("");
  const [userId, setUserId] = useState("");
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [unit, setUnit] = useState("pcs");
  const [currentStock, setCurrentStock] = useState("0");
  const [lowThreshold, setLowThreshold] = useState("0");
  const [targetStock, setTargetStock] = useState("0");
  const [notes, setNotes] = useState("");

  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [transactionDate, setTransactionDate] = useState("");
  const [transactionQuantity, setTransactionQuantity] = useState("");
  const [transactionPrice, setTransactionPrice] = useState("");
  const [transactionNotes, setTransactionNotes] = useState("");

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

    const [inventoryResult, transactionResult] = await Promise.all([
      supabase
        .from("household_inventory")
        .select("*")
        .eq("household_id", id)
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("household_inventory_transactions")
        .select("*")
        .eq("household_id", id)
        .order("created_at", { ascending: false }),
    ]);

    if (inventoryResult.error) throw inventoryResult.error;
    if (transactionResult.error) throw transactionResult.error;

    setInventory(inventoryResult.data || []);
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
            err instanceof Error ? err.message : "Unable to load Household."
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
          Number(item.current_stock) <= Number(item.low_stock_threshold)
      ),
    [inventory]
  );

  const resetForm = () => {
    setName("");
    setCategory("");
    setBrand("");
    setUnit("pcs");
    setCurrentStock("0");
    setLowThreshold("0");
    setTargetStock("0");
    setNotes("");
    setEditingItem(null);
    setFormOpen(false);
  };

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("create") === "1") {
      resetForm();
      setFormOpen(true);
    }
  }, []);

  function openEditForm(item: InventoryItem) {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category || "");
    setBrand(item.brand || "");
    setUnit(item.unit || "pcs");
    setCurrentStock(String(item.current_stock));
    setLowThreshold(String(item.low_stock_threshold));
    setTargetStock(String(item.target_stock));
    setNotes(item.notes || "");
    setFormOpen(true);
  }

  async function handleSaveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !category || !householdId) return;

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
        area_id: null,
        name: name.trim(),
        category,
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
          .insert({ ...values, created_by: userId });

        if (insertError) throw insertError;
        setNotice("Inventory item added.");
      }

      await loadData();
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save item.");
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
      setError(err instanceof Error ? err.message : "Unable to archive item.");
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
          ? Math.max(0, Number(item.target_stock) - Number(item.current_stock))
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
      const priceText = window.prompt("Unit price (RM):", "");
      if (priceText === null) return;
      if (priceText.trim() === "") {
        setError("Please enter the purchase unit price so it can be recorded in Finance.");
        return;
      }
      price = Number(priceText);
      if (!Number.isFinite(price) || price <= 0) {
        setError("Please enter a unit price greater than 0.");
        return;
      }
    }

    const noteText = window.prompt("Notes (optional):", "");
    if (noteText === null) return;

    let paidFrom = "";
    if (type === "purchase" && price !== null && price > 0) {
      const accountText = window.prompt(
        "Paid from which Finance account? Enter the exact account name:\n" + FINANCE_ACCOUNTS.join("\n"),
        ""
      );
      if (accountText === null) return;
      paidFrom = accountText.trim();
      if (!FINANCE_ACCOUNTS.includes(paidFrom as (typeof FINANCE_ACCOUNTS)[number])) {
        setError("Please enter an account name from the list.");
        return;
      }
    }

    try {
      setError("");
      setNotice("");

      const nextStock =
        type === "purchase"
          ? Number(item.current_stock) + quantity
          : Number(item.current_stock) - quantity;

      if (nextStock < 0) {
        setError("Consumption cannot exceed current stock.");
        return;
      }

      const supabase = createClient();

      const { error: transactionError } = await supabase
        .from("household_inventory_transactions")
        .insert({
          household_id: householdId,
          inventory_id: item.id,
          transaction_type: type,
          quantity,
          unit_price: price,
          notes: noteText.trim() || null,
          created_by: userId,
        });

      if (transactionError) throw transactionError;

      if (type === "purchase" && price !== null && price > 0) {
        await syncPurchaseExpense(supabase, {
          householdId,
          amount: price * quantity,
          category: "Groceries",
          account: paidFrom,
          date: localDateValue(),
          remark: `Household: ${item.name} x${quantity}`,
        });
      }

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

  function openTransactionEdit(transaction: Transaction) {
    if (transaction.transaction_type === "adjustment") return;

    setEditingTransaction(transaction);
    setTransactionDate(toDateInputValue(transaction.created_at));
    setTransactionQuantity(String(transaction.quantity));
    setTransactionPrice(
      transaction.unit_price === null ? "" : String(transaction.unit_price)
    );
    setTransactionNotes(transaction.notes || "");
    setError("");
    setNotice("");
  }

  function cancelTransactionEdit() {
    setEditingTransaction(null);
    setTransactionDate("");
    setTransactionQuantity("");
    setTransactionPrice("");
    setTransactionNotes("");
  }

  async function saveTransactionEdit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (!editingTransaction) return;

    const quantity = Number(transactionQuantity);
    const price =
      transactionPrice.trim() === "" ? null : Number(transactionPrice);

    if (!transactionDate) {
      setError("Please select a transaction date.");
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Quantity must be greater than 0.");
      return;
    }

    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      setError("Please enter a valid unit price.");
      return;
    }

    if (
      editingTransaction.transaction_type === "consumption" &&
      price !== null
    ) {
      setError("Consumption records cannot have a purchase price.");
      return;
    }

    const item = inventory.find(
      (entry) => entry.id === editingTransaction.inventory_id
    );

    if (!item) {
      setError("The inventory item for this transaction could not be found.");
      return;
    }

    const oldQuantity = Number(editingTransaction.quantity);
    const oldEffect =
      editingTransaction.transaction_type === "purchase"
        ? oldQuantity
        : -oldQuantity;
    const newEffect =
      editingTransaction.transaction_type === "purchase"
        ? quantity
        : -quantity;

    const nextStock = Number(item.current_stock) - oldEffect + newEffect;

    if (nextStock < 0) {
      setError("This change would make your stock negative.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();

      const { error: transactionError } = await supabase
        .from("household_inventory_transactions")
        .update({
          created_at: dateInputToIso(transactionDate),
          quantity,
          unit_price:
            editingTransaction.transaction_type === "purchase" ? price : null,
          notes: transactionNotes.trim() || null,
        })
        .eq("id", editingTransaction.id)
        .eq("household_id", householdId);

      if (transactionError) throw transactionError;

      const { error: stockError } = await supabase
        .from("household_inventory")
        .update({
          current_stock: nextStock,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (stockError) throw stockError;

      await loadData();
      cancelTransactionEdit();
      setNotice("Stock history updated and inventory recalculated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update stock history."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteTransaction(transaction: Transaction) {
    const item = inventory.find(
      (entry) => entry.id === transaction.inventory_id
    );

    const typeLabel =
      transaction.transaction_type === "purchase"
        ? "Purchase"
        : transaction.transaction_type === "consumption"
          ? "Consumption"
          : "Adjustment";

    if (
      !window.confirm(
        `Delete this ${typeLabel.toLowerCase()} history record? This cannot be undone.`
      )
    ) {
      return;
    }

    if (!item) {
      setError("The inventory item for this transaction could not be found.");
      return;
    }

    let nextStock = Number(item.current_stock);

    if (transaction.transaction_type === "purchase") {
      nextStock -= Number(transaction.quantity);
    } else if (transaction.transaction_type === "consumption") {
      nextStock += Number(transaction.quantity);
    }

    if (nextStock < 0) {
      setError(
        "This purchase has already been consumed or the stock has changed. The record cannot safely be deleted."
      );
      return;
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();

      const { error: deleteError } = await supabase
        .from("household_inventory_transactions")
        .delete()
        .eq("id", transaction.id)
        .eq("household_id", householdId);

      if (deleteError) throw deleteError;

      if (transaction.transaction_type !== "adjustment") {
        const { error: stockError } = await supabase
          .from("household_inventory")
          .update({
            current_stock: nextStock,
            updated_at: new Date().toISOString(),
          })
          .eq("id", item.id)
          .eq("household_id", householdId);

        if (stockError) throw stockError;
      }

      if (editingTransaction?.id === transaction.id) {
        cancelTransactionEdit();
      }

      await loadData();
      setNotice(`${typeLabel} history deleted.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete history."
      );
    } finally {
      setSaving(false);
    }
  }

  function renderInventoryItem(item: InventoryItem) {
    const lastPurchase = transactions.find(
      (transaction) =>
        transaction.inventory_id === item.id &&
        transaction.transaction_type === "purchase"
    );

    return (
      <div
        key={item.id}
        style={{
          aspectRatio: "1 / 1",
          minWidth: 0,
          padding: 12,
          border: "1px solid #e9e3d9",
          borderRadius: 15,
          background: "#fff",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          boxSizing: "border-box",
        }}
      >
        <div>
          <strong
            style={{
              display: "block",
              color: "#51483f",
              fontSize: 14,
              lineHeight: 1.4,
              overflowWrap: "anywhere",
            }}
          >
            {item.name}
            {item.brand ? ` (${item.brand})` : ""}
          </strong>

          <p style={{ margin: "5px 0", color: "#a58b61", fontSize: 12 }}>
            {lastPurchase?.unit_price !== null &&
            lastPurchase?.unit_price !== undefined
              ? `RM ${Number(lastPurchase.unit_price).toFixed(2)}`
              : "—"}
            {lastPurchase &&
              ` (${new Date(lastPurchase.created_at).toLocaleDateString(
                "en-GB",
                { day: "numeric", month: "short" }
              )})`}
          </p>

          <p style={{ margin: "8px 0 0", color: "#51483f", fontSize: 12 }}>
            {item.current_stock} {item.unit}
          </p>
        </div>

        <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
          <button
            type="button"
            aria-label={`Purchase ${item.name}`}
            onClick={() => recordTransaction(item, "purchase")}
            style={{
              flex: 1,
              border: "none",
              borderRadius: 9,
              padding: "9px 0",
              background: "#e5eee2",
              color: "#527052",
              fontSize: 20,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            +
          </button>

          <button
            type="button"
            aria-label={`Use ${item.name}`}
            onClick={() => recordTransaction(item, "consumption")}
            style={{
              flex: 1,
              border: "none",
              borderRadius: 9,
              padding: "9px 0",
              background: "#f5e9e1",
              color: "#a66d52",
              fontSize: 20,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            −
          </button>

          <button
            type="button"
            aria-label={`More options for ${item.name}`}
            onClick={() =>
              setOpenMenuId(openMenuId === item.id ? null : item.id)
            }
            style={{
              width: 36,
              border: "1px solid #e9e3d9",
              borderRadius: 9,
              padding: "9px 0",
              background: "#fff",
              color: "#82776c",
              fontSize: 18,
              cursor: "pointer",
            }}
          >
            ⋯
          </button>
        </div>

        {openMenuId === item.id && (
          <div
            style={{
              position: "absolute",
              right: 10,
              bottom: 55,
              zIndex: 10,
              width: 110,
              padding: 5,
              background: "#fff",
              border: "1px solid #e9e3d9",
              borderRadius: 10,
              boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                openEditForm(item);
              }}
              style={{
                ...secondaryButton,
                width: "100%",
                border: "none",
                textAlign: "left",
              }}
            >
              Edit
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                deleteItem(item);
              }}
              style={{
                ...secondaryButton,
                width: "100%",
                border: "none",
                color: "#a3483d",
                textAlign: "left",
              }}
            >
              Archive
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <main className="settings-page">
      <a href="/" className="module-back-button">← Back to Dashboard</a>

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
                onClick={() => {
                  setActiveTab(tab.id as typeof activeTab);
                  setOpenMenuId(null);
                }}
                style={{
                  ...primaryButton,
                  background: activeTab === tab.id ? "#a58b61" : "#fff",
                  color: activeTab === tab.id ? "#fff" : "#51483f",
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

          {formOpen && activeTab === "inventory" && createPortal((
            <div
              role="presentation"
              onClick={resetForm}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 1200,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 18,
                background: "rgba(35, 42, 37, 0.48)",
                backdropFilter: "blur(3px)",
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="household-item-form-title"
                onClick={(event) => event.stopPropagation()}
                style={{
                  width: "min(560px, calc(100vw - 32px))",
                  maxHeight: "calc(100dvh - 32px)",
                  boxSizing: "border-box",
                  overflowY: "auto",
                  overscrollBehavior: "contain",
                  padding: "clamp(16px, 4vw, 24px)",
                  borderRadius: 18,
                  background: "#fff",
                  boxShadow: "0 20px 60px rgba(0,0,0,0.22)",
                }}
              >
                  <form
                    onSubmit={handleSaveItem}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
                      gap: 14,
                    }}
                  >
                    <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <h3 id="household-item-form-title" style={{ margin: 0, color: "#51483f", fontSize: 19 }}>
                        {editingItem ? "Edit Inventory Item" : "New Inventory Item"}
                      </h3>
                      <button
                        type="button"
                        onClick={resetForm}
                        aria-label="Close form"
                        style={{ ...secondaryButton, width: 36, height: 36, padding: 0, fontSize: 20 }}
                      >
                        ×
                      </button>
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
                      <label style={labelStyle}>Category *</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        required
                        style={inputStyle}
                      >
                        <option value="">Select Category</option>
                        {categories.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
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
  
                    <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4, flexWrap: "wrap" }}>
                      <button type="submit" disabled={saving} style={primaryButton}>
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
              </div>
            </div>
          ), document.body)}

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
                    resetForm();
                    setFormOpen(true);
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
                <div
                  style={{
                    background: "#f3eee3",
                    padding: 14,
                    borderRadius: 12,
                  }}
                >
                  <p className="eyebrow">TOTAL ITEMS</p>
                  <h2 style={{ margin: "5px 0", color: "#a58b61" }}>
                    {inventory.length}
                  </h2>
                </div>

                <div
                  style={{
                    background: "#f7eee5",
                    padding: 14,
                    borderRadius: 12,
                  }}
                >
                  <p className="eyebrow">LOW STOCK</p>
                  <h2 style={{ margin: "5px 0", color: "#a66d42" }}>
                    {lowStockItems.length}
                  </h2>
                </div>
              </div>

              {inventory.length === 0 ? (
                <p style={{ color: "#82776c", marginTop: 22 }}>
                  No inventory items yet. Add your first household item.
                </p>
              ) : (
                <div style={{ marginTop: 20 }}>
                  {categories.map((categoryName) => {
                    const items = inventory.filter(
                      (item) => item.category === categoryName
                    );

                    if (items.length === 0) return null;

                    return (
                      <div key={categoryName} style={{ marginBottom: 26 }}>
                        <h3
                          style={{
                            color: "#71866c",
                            fontSize: 16,
                            marginBottom: 12,
                          }}
                        >
                          {categoryName}
                        </h3>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                            gap: 12,
                          }}
                        >
                          {items.map(renderInventoryItem)}
                        </div>
                      </div>
                    );
                  })}

                  {inventory.some(
                    (item) => !categories.includes(item.category || "")
                  ) && (
                    <div style={{ marginBottom: 26 }}>
                      <h3
                        style={{
                          color: "#71866c",
                          fontSize: 16,
                          marginBottom: 12,
                        }}
                      >
                        Other
                      </h3>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                          gap: 12,
                        }}
                      >
                        {inventory
                          .filter(
                            (item) =>
                              !categories.includes(item.category || "")
                          )
                          .map(renderInventoryItem)}
                      </div>
                    </div>
                  )}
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
                        <p
                          style={{
                            margin: "5px 0",
                            color: "#82776c",
                            fontSize: 12,
                          }}
                        >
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
                Review, edit or delete purchase and consumption records.
              </p>

              {editingTransaction && createPortal((
                <div
                  role="presentation"
                  onClick={cancelTransactionEdit}
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 1200,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 18,
                    background: "rgba(35, 42, 37, 0.48)",
                    backdropFilter: "blur(3px)",
                  }}
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="household-transaction-edit-title"
                    onClick={(event) => event.stopPropagation()}
                    style={{
                      width: "min(560px, calc(100vw - 32px))",
                      maxHeight: "calc(100dvh - 32px)",
                      overflowY: "auto",
                      overscrollBehavior: "contain",
                      boxSizing: "border-box",
                      padding: "clamp(16px, 4vw, 24px)",
                      borderRadius: 18,
                      background: "#fff",
                      boxShadow: "0 20px 60px rgba(0,0,0,0.22)",
                    }}
                  >
                <form
                  onSubmit={saveTransactionEdit}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 12,
                    margin: "18px 0",
                    padding: 16,
                    borderRadius: 12,
                    background: "#faf8f4",
                  }}
                >
                  <div style={{ gridColumn: "1 / -1" }}>
                    <h3 id="household-transaction-edit-title" style={{ margin: 0 }}>
                      Edit{" "}
                      {editingTransaction.transaction_type === "purchase"
                        ? "Purchase"
                        : "Consumption"}
                    </h3>
                  </div>

                  <div>
                    <label style={labelStyle}>Date *</label>
                    <input
                      type="date"
                      required
                      value={transactionDate}
                      onChange={(e) => setTransactionDate(e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Quantity *</label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={transactionQuantity}
                      onChange={(e) => setTransactionQuantity(e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  {editingTransaction.transaction_type === "purchase" && (
                    <div>
                      <label style={labelStyle}>Unit Price (RM)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={transactionPrice}
                        onChange={(e) => setTransactionPrice(e.target.value)}
                        placeholder="Leave blank if unknown"
                        style={inputStyle}
                      />
                    </div>
                  )}

                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={labelStyle}>Notes</label>
                    <input
                      value={transactionNotes}
                      onChange={(e) => setTransactionNotes(e.target.value)}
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
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelTransactionEdit}
                      style={secondaryButton}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
                  </div>
                </div>
              ), document.body)}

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
                      <div style={{ flex: 1, minWidth: 160 }}>
                        <strong style={{ color: "#51483f" }}>
                          {item?.name || "Inventory item"}
                        </strong>
                        <p
                          style={{
                            margin: "4px 0",
                            color: "#82776c",
                            fontSize: 12,
                          }}
                        >
                          {transaction.transaction_type} ·{" "}
                          {formatDate(transaction.created_at)}
                        </p>
                        {transaction.notes && (
                          <p
                            style={{
                              margin: "4px 0",
                              color: "#82776c",
                              fontSize: 12,
                            }}
                          >
                            {transaction.notes}
                          </p>
                        )}
                      </div>

                      <div style={{ textAlign: "right" }}>
                        <strong style={{ color: "#526d61" }}>
                          {transaction.transaction_type === "consumption"
                            ? "−"
                            : "+"}
                          {transaction.quantity} {item?.unit || ""}
                        </strong>

                        {transaction.unit_price !== null && (
                          <p
                            style={{
                              margin: "4px 0 0",
                              color: "#82776c",
                              fontSize: 12,
                            }}
                          >
                            RM {Number(transaction.unit_price).toFixed(2)} / unit
                          </p>
                        )}

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            gap: 6,
                            marginTop: 7,
                          }}
                        >
                          {transaction.transaction_type !== "adjustment" && (
                            <button
                              type="button"
                              onClick={() => openTransactionEdit(transaction)}
                              style={{
                                ...secondaryButton,
                                padding: "6px 10px",
                                fontSize: 12,
                              }}
                            >
                              Edit
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => deleteTransaction(transaction)}
                            style={{
                              ...secondaryButton,
                              padding: "6px 10px",
                              fontSize: 12,
                              color: "#a3483d",
                              borderColor: "#ead6d1",
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          )}
        </>
      )}

      
    </main>
  );
}
