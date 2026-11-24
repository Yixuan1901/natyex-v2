
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type Row = Record<string, any>;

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
  background: "#b59a70",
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

function money(value: unknown) {
  return `RM ${Number(value || 0).toFixed(2)}`;
}

export default function ShoppingPage() {
  const [householdId, setHouseholdId] = useState("");
  const [userId, setUserId] = useState("");

  const [lists, setLists] = useState<Row[]>([]);
  const [items, setItems] = useState<Row[]>([]);
  const [selectedListId, setSelectedListId] = useState("");

  const [activeTab, setActiveTab] = useState<"lists" | "history">("lists");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [listFormOpen, setListFormOpen] = useState(false);
  const [itemFormOpen, setItemFormOpen] = useState(false);

  const [listName, setListName] = useState("");
  const [listDescription, setListDescription] = useState("");

  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("");
  const [category, setCategory] = useState("");
  const [estimatedPrice, setEstimatedPrice] = useState("");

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

    const [listResult, itemResult] = await Promise.all([
      supabase
        .from("shopping_lists")
        .select("*")
        .eq("household_id", id)
        .order("created_at", { ascending: false }),

      supabase
        .from("shopping_list_items")
        .select("*")
        .eq("household_id", id)
        .order("created_at", { ascending: false }),
    ]);

    if (listResult.error) throw listResult.error;
    if (itemResult.error) throw itemResult.error;

    const nextLists = listResult.data || [];
    setLists(nextLists);
    setItems(itemResult.data || []);

    setSelectedListId((current) => {
      if (current && nextLists.some((list) => list.id === current)) {
        return current;
      }
      return nextLists[0]?.id || "";
    });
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
              : "Unable to load Shopping."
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

  const selectedList = lists.find(
    (list) => list.id === selectedListId
  );

  const listItems = useMemo(
    () => items.filter((item) => item.shopping_list_id === selectedListId),
    [items, selectedListId]
  );

  const pendingItems = listItems.filter(
    (item) => !item.is_purchased
  );

  const purchasedItems = listItems.filter(
    (item) => item.is_purchased
  );

  const historyItems = items
    .filter((item) => item.is_purchased)
    .sort(
      (a, b) =>
        new Date(b.purchased_at || b.created_at).getTime() -
        new Date(a.purchased_at || a.created_at).getTime()
    );

  const estimatedTotal = listItems.reduce(
    (sum, item) => sum + Number(item.estimated_price || 0),
    0
  );

  const actualTotal = purchasedItems.reduce(
    (sum, item) => sum + Number(item.actual_price || 0),
    0
  );

  function resetListForm() {
    setListName("");
    setListDescription("");
    setListFormOpen(false);
  }

  function resetItemForm() {
    setItemName("");
    setQuantity("1");
    setUnit("");
    setCategory("");
    setEstimatedPrice("");
    setItemFormOpen(false);
  }

  async function handleCreateList(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!listName.trim() || !householdId) return;

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();

      const { data, error: insertError } = await supabase
        .from("shopping_lists")
        .insert({
          household_id: householdId,
          name: listName.trim(),
          description: listDescription.trim() || null,
          list_type: "general",
          status: "active",
          created_by: userId,
        })
        .select("*")
        .single();

      if (insertError) throw insertError;

      await loadData();
      setSelectedListId(data.id);
      resetListForm();
      setNotice("Shopping list created successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create list."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAddItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!itemName.trim() || !selectedListId || !householdId) return;

    const itemQuantity = Number(quantity || 1);
    const price =
      estimatedPrice.trim() === "" ? null : Number(estimatedPrice);

    if (!Number.isFinite(itemQuantity) || itemQuantity <= 0) {
      setError("Quantity must be greater than 0.");
      return;
    }

    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      setError("Estimated price cannot be negative.");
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
          shopping_list_id: selectedListId,
          name: itemName.trim(),
          quantity: itemQuantity,
          unit: unit.trim() || null,
          category: category.trim() || null,
          estimated_price: price,
          is_purchased: false,
          created_by: userId,
        });

      if (insertError) throw insertError;

      await loadData();
      resetItemForm();
      setNotice("Item added successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add item."
      );
    } finally {
      setSaving(false);
    }
  }

  async function togglePurchased(item: Row) {
    try {
      setError("");
      setNotice("");

      const supabase = createClient();
      const nextPurchased = !item.is_purchased;

      const { error: updateError } = await supabase
        .from("shopping_list_items")
        .update({
          is_purchased: nextPurchased,
          purchased_at: nextPurchased
            ? new Date().toISOString()
            : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("household_id", householdId);

      if (updateError) throw updateError;

      await loadData();
      setNotice(
        nextPurchased
          ? "Item marked as purchased."
          : "Item moved back to shopping list."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update item."
      );
    }
  }

  async function updateActualPrice(item: Row) {
    const current = item.actual_price ?? "";
    const entered = window.prompt(
      `Actual price for ${item.name} (RM):`,
      String(current)
    );

    if (entered === null) return;

    const price = Number(entered);

    if (entered.trim() === "" || !Number.isFinite(price) || price < 0) {
      setError("Please enter a valid price of 0 or above.");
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
      setNotice("Actual price updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update price."
      );
    }
  }

  async function deleteItem(item: Row) {
    if (!window.confirm(`Delete "${item.name}"?`)) return;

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
      setNotice("Item deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete item."
      );
    }
  }

  function renderItem(item: Row) {
    return (
      <div
        key={item.id}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          padding: "14px 0",
          borderBottom: "1px solid #eee9e1",
        }}
      >
        <div style={{ display: "flex", gap: 12, flex: 1, minWidth: 180 }}>
          <input
            type="checkbox"
            checked={Boolean(item.is_purchased)}
            onChange={() => togglePurchased(item)}
            style={{
              width: 18,
              height: 18,
              marginTop: 3,
              accentColor: "#a58b61",
              flexShrink: 0,
            }}
          />

          <div style={{ minWidth: 0 }}>
            <strong
              style={{
                display: "block",
                color: item.is_purchased ? "#948b80" : "#51483f",
                textDecoration: item.is_purchased ? "line-through" : "none",
              }}
            >
              {item.name}
            </strong>

            <span style={{ color: "#82776c", fontSize: 12 }}>
              {item.quantity ?? 1} {item.unit || ""}
              {item.category ? ` · ${item.category}` : ""}
            </span>

            {item.notes && (
              <p style={{ margin: "4px 0 0", color: "#82776c", fontSize: 12 }}>
                {item.notes}
              </p>
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ textAlign: "right" }}>
            <div style={{ color: "#82776c", fontSize: 11 }}>
              Estimated
            </div>
            <strong style={{ color: "#a58b61", fontSize: 13 }}>
              {money(item.estimated_price)}
            </strong>

            {item.is_purchased && (
              <>
                <div style={{ color: "#82776c", fontSize: 11, marginTop: 5 }}>
                  Actual
                </div>
                <strong style={{ color: "#526d61", fontSize: 13 }}>
                  {money(item.actual_price)}
                </strong>
              </>
            )}
          </div>

          {item.is_purchased && (
            <button
              type="button"
              onClick={() => updateActualPrice(item)}
              style={secondaryButton}
            >
              Price
            </button>
          )}

          <button
            type="button"
            onClick={() => deleteItem(item)}
            style={{
              ...secondaryButton,
              color: "#a3483d",
            }}
          >
            Delete
          </button>
        </div>
      </div>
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

      <p className="eyebrow">SHOPPING & HOUSEHOLD</p>
      <h1>Shopping</h1>
      <p className="settings-intro">
        Manage shared shopping lists and track household purchases.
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
          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              margin: "22px 0",
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab("lists")}
              style={{
                ...primaryButton,
                background: activeTab === "lists" ? "#a58b61" : "#fff",
                color: activeTab === "lists" ? "#fff" : "#51483f",
                border: "1px solid #e2ded5",
              }}
            >
              🛒 Shopping Lists
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("history")}
              style={{
                ...primaryButton,
                background: activeTab === "history" ? "#a58b61" : "#fff",
                color: activeTab === "history" ? "#fff" : "#51483f",
                border: "1px solid #e2ded5",
              }}
            >
              🧾 Shopping History
            </button>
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

          {activeTab === "lists" ? (
            <>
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
                    <h2 style={{ margin: 0 }}>Shopping Lists</h2>
                    <p style={{ color: "#82776c", fontSize: 13 }}>
                      Shared with your household members.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setListFormOpen(!listFormOpen)}
                    style={primaryButton}
                  >
                    + New List
                  </button>
                </div>

                {listFormOpen && (
                  <form
                    onSubmit={handleCreateList}
                    style={{
                      display: "grid",
                      gap: 12,
                      marginTop: 18,
                      padding: 16,
                      borderRadius: 12,
                      background: "#faf8f4",
                    }}
                  >
                    <div>
                      <label style={labelStyle}>List Name *</label>
                      <input
                        value={listName}
                        onChange={(e) => setListName(e.target.value)}
                        placeholder="e.g. Weekly Groceries"
                        required
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Description</label>
                      <input
                        value={listDescription}
                        onChange={(e) => setListDescription(e.target.value)}
                        placeholder="Optional description"
                        style={inputStyle}
                      />
                    </div>

                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="submit"
                        disabled={saving}
                        style={primaryButton}
                      >
                        {saving ? "Creating..." : "Create List"}
                      </button>
                      <button
                        type="button"
                        onClick={resetListForm}
                        style={secondaryButton}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {lists.length === 0 ? (
                  <p style={{ color: "#82776c", marginTop: 20 }}>
                    No shopping lists yet. Create your first list.
                  </p>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      flexWrap: "wrap",
                      marginTop: 20,
                    }}
                  >
                    {lists.map((list) => {
                      const count = items.filter(
                        (item) =>
                          item.shopping_list_id === list.id &&
                          !item.is_purchased
                      ).length;

                      return (
                        <button
                          key={list.id}
                          type="button"
                          onClick={() => setSelectedListId(list.id)}
                          style={{
                            padding: "12px 15px",
                            borderRadius: 12,
                            border:
                              selectedListId === list.id
                                ? "2px solid #a58b61"
                                : "1px solid #e2ded5",
                            background:
                              selectedListId === list.id ? "#f5f0e6" : "#fff",
                            color: "#51483f",
                            textAlign: "left",
                            cursor: "pointer",
                            minWidth: 130,
                          }}
                        >
                          <strong style={{ display: "block" }}>
                            {list.name}
                          </strong>
                          <span style={{ color: "#82776c", fontSize: 12 }}>
                            {count} item(s) remaining
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {selectedList && (
                <>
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
                        <p className="eyebrow">CURRENT LIST</p>
                        <h2 style={{ margin: "5px 0" }}>
                          {selectedList.name}
                        </h2>
                        {selectedList.description && (
                          <p style={{ color: "#82776c", fontSize: 13 }}>
                            {selectedList.description}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setItemFormOpen(!itemFormOpen)}
                        style={primaryButton}
                      >
                        + Add Item
                      </button>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(130px, 1fr))",
                        gap: 12,
                        marginTop: 20,
                      }}
                    >
                      <div style={{ background: "#f5f0e6", padding: 14, borderRadius: 12 }}>
                        <p className="eyebrow">ITEMS LEFT</p>
                        <h2 style={{ margin: "5px 0", color: "#a58b61" }}>
                          {pendingItems.length}
                        </h2>
                      </div>

                      <div style={{ background: "#e8eee9", padding: 14, borderRadius: 12 }}>
                        <p className="eyebrow">PURCHASED</p>
                        <h2 style={{ margin: "5px 0", color: "#526d61" }}>
                          {purchasedItems.length}
                        </h2>
                      </div>

                      <div style={{ background: "#f3eee7", padding: 14, borderRadius: 12 }}>
                        <p className="eyebrow">ESTIMATED TOTAL</p>
                        <h2 style={{ margin: "5px 0", color: "#a58b61", fontSize: 20 }}>
                          {money(estimatedTotal)}
                        </h2>
                      </div>

                      <div style={{ background: "#f3eee7", padding: 14, borderRadius: 12 }}>
                        <p className="eyebrow">ACTUAL SPENT</p>
                        <h2 style={{ margin: "5px 0", color: "#526d61", fontSize: 20 }}>
                          {money(actualTotal)}
                        </h2>
                      </div>
                    </div>

                    {itemFormOpen && (
                      <form
                        onSubmit={handleAddItem}
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fit, minmax(180px, 1fr))",
                          gap: 12,
                          marginTop: 20,
                          padding: 16,
                          borderRadius: 12,
                          background: "#faf8f4",
                        }}
                      >
                        <div style={{ gridColumn: "1 / -1" }}>
                          <label style={labelStyle}>Item Name *</label>
                          <input
                            value={itemName}
                            onChange={(e) => setItemName(e.target.value)}
                            placeholder="e.g. Eggs"
                            required
                            style={inputStyle}
                          />
                        </div>

                        <div>
                          <label style={labelStyle}>Quantity</label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                            style={inputStyle}
                          />
                        </div>

                        <div>
                          <label style={labelStyle}>Unit</label>
                          <input
                            value={unit}
                            onChange={(e) => setUnit(e.target.value)}
                            placeholder="e.g. pcs, kg, pack"
                            style={inputStyle}
                          />
                        </div>

                        <div>
                          <label style={labelStyle}>Category</label>
                          <input
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            placeholder="e.g. Food, Cleaning"
                            style={inputStyle}
                          />
                        </div>

                        <div>
                          <label style={labelStyle}>Estimated Price (RM)</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={estimatedPrice}
                            onChange={(e) => setEstimatedPrice(e.target.value)}
                            placeholder="0.00"
                            style={inputStyle}
                          />
                        </div>

                        <div
                          style={{
                            gridColumn: "1 / -1",
                            display: "flex",
                            gap: 8,
                          }}
                        >
                          <button
                            type="submit"
                            disabled={saving}
                            style={primaryButton}
                          >
                            {saving ? "Adding..." : "Add Item"}
                          </button>
                          <button
                            type="button"
                            onClick={resetItemForm}
                            style={secondaryButton}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}

                    <div style={{ marginTop: 22 }}>
                      <h3>To Buy ({pendingItems.length})</h3>
                      {pendingItems.length ? (
                        pendingItems.map(renderItem)
                      ) : (
                        <p style={{ color: "#82776c" }}>
                          All items have been purchased.
                        </p>
                      )}
                    </div>

                    {purchasedItems.length > 0 && (
                      <div style={{ marginTop: 24 }}>
                        <h3>Purchased ({purchasedItems.length})</h3>
                        {purchasedItems.map(renderItem)}
                      </div>
                    )}
                  </section>
                </>
              )}
            </>
          ) : (
            <section className="settings-card">
              <h2>Shopping History</h2>
              <p style={{ color: "#82776c", fontSize: 13 }}>
                All items marked as purchased across your shopping lists.
              </p>

              {historyItems.length === 0 ? (
                <p style={{ color: "#82776c" }}>
                  No purchased items yet.
                </p>
              ) : (
                historyItems.map((item) => {
                  const relatedList = lists.find(
                    (list) => list.id === item.shopping_list_id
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
                        <p style={{ margin: "4px 0", color: "#82776c", fontSize: 12 }}>
                          {relatedList?.name || "Shopping List"}
                          {" · "}
                          {item.purchased_at
                            ? new Date(item.purchased_at).toLocaleDateString()
                            : "Date not recorded"}
                        </p>
                        <span style={{ color: "#82776c", fontSize: 12 }}>
                          {item.quantity ?? 1} {item.unit || ""}
                        </span>
                      </div>

                      <div style={{ textAlign: "right" }}>
                        <strong style={{ color: "#526d61" }}>
                          {money(item.actual_price)}
                        </strong>
                        <div>
                          <button
                            type="button"
                            onClick={() => updateActualPrice(item)}
                            style={{ ...secondaryButton, marginTop: 6 }}
                          >
                            Edit Price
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
