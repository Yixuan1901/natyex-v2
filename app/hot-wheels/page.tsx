
"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type Row = Record<string, any>;

const sections = [
  { id: "collection", label: "My Collection", icon: "🏎️" },
  { id: "models", label: "Models", icon: "🚗" },
  { id: "series", label: "Series", icon: "🏁" },
  { id: "wishlist", label: "Wishlist", icon: "⭐" },
  { id: "purchases", label: "Purchases", icon: "🛍️" },
  { id: "storage", label: "Storage", icon: "📦" },
];

const initialModelForm = {
  model_name: "",
  toy_number: "",
  model_year: "",
  scale: "",
  color: "",
  variation: "",
  series_id: "",
  notes: "",
};

export default function HotWheelsPage() {
  const [activeTab, setActiveTab] = useState("collection");
  const [loading, setLoading] = useState(true);
  const [savingModel, setSavingModel] = useState(false);
  const [showModelForm, setShowModelForm] = useState(false);
  const [modelForm, setModelForm] = useState(initialModelForm);
  const [error, setError] = useState("");
  const [householdId, setHouseholdId] = useState("");

  const [data, setData] = useState<Record<string, Row[]>>({
    collection: [],
    models: [],
    series: [],
    purchases: [],
    storage: [],
    wishlist: [],
  });

  useEffect(() => {
    async function loadData() {
      const supabase = createClient();

      try {
        setLoading(true);
        setError("");

        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          window.location.href = "/login";
          return;
        }

        const { data: membership, error: membershipError } = await supabase
          .from("household_members")
          .select("household_id")
          .eq("user_id", authData.user.id)
          .eq("status", "active")
          .limit(1)
          .maybeSingle();

        if (membershipError) throw membershipError;

        if (!membership?.household_id) {
          setError("No active household found for your account.");
          return;
        }

        const id = membership.household_id;
        setHouseholdId(id);

        const tables = [
          ["collection", "hot_wheels_collection_items"],
          ["models", "hot_wheels_models"],
          ["series", "hot_wheels_series"],
          ["purchases", "hot_wheels_purchases"],
          ["storage", "hot_wheels_storage_locations"],
          ["wishlist", "hot_wheels_wishlist"],
        ] as const;

        const results = await Promise.all(
          tables.map(async ([key, table]) => {
            const { data: rows, error: queryError } = await supabase
              .from(table)
              .select("*")
              .eq("household_id", id)
              .order("created_at", { ascending: false });

            if (queryError) throw queryError;

            return [key, rows || []] as const;
          })
        );

        setData(Object.fromEntries(results));
      } catch (err) {
        console.error("Hot Wheels loading error:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load Hot Wheels data."
        );
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const modelName = (id: string) =>
    data.models.find((model) => model.id === id)?.model_name || "Unknown Model";

  const totalValue = data.collection.reduce(
    (sum, item) => sum + Number(item.estimated_value || 0),
    0
  );

  const totalSpent = data.purchases.reduce(
    (sum, item) => sum + Number(item.total_amount || 0),
    0
  );

  async function handleAddModel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!modelForm.model_name.trim()) {
      setError("Please enter a model name.");
      return;
    }

    if (!householdId) {
      setError("Household information is missing. Please refresh the page.");
      return;
    }

    try {
      setSavingModel(true);
      setError("");

      const supabase = createClient();

      const { data: newModel, error: insertError } = await supabase
        .from("hot_wheels_models")
        .insert({
          household_id: householdId,
          model_name: modelForm.model_name.trim(),
          toy_number: modelForm.toy_number.trim() || null,
          model_year: modelForm.model_year
            ? Number(modelForm.model_year)
            : null,
          scale: modelForm.scale.trim() || null,
          color: modelForm.color.trim() || null,
          variation: modelForm.variation.trim() || null,
          series_id: modelForm.series_id || null,
          notes: modelForm.notes.trim() || null,
        })
        .select("*")
        .single();

      if (insertError) throw insertError;

      setData((previous) => ({
        ...previous,
        models: [newModel, ...previous.models],
      }));

      setModelForm(initialModelForm);
      setShowModelForm(false);
      setActiveTab("models");
    } catch (err) {
      console.error("Add Hot Wheels model error:", err);
      setError(
        err instanceof Error ? err.message : "Unable to add model."
      );
    } finally {
      setSavingModel(false);
    }
  }

  function renderRows() {
    const emptyMessage = "No records yet.";

    if (activeTab === "collection") {
      return data.collection.length ? (
        data.collection.map((item) => (
          <article className="settings-card" key={item.id}>
            <h2>{modelName(item.model_id)}</h2>
            <p>Condition: {item.condition || "Not specified"}</p>
            <p>Packaging: {item.packaging_status || "Not specified"}</p>
            <p>
              Purchase price: RM{" "}
              {Number(item.purchase_price || 0).toFixed(2)}
            </p>
            <p>
              Estimated value: RM{" "}
              {Number(item.estimated_value || 0).toFixed(2)}
            </p>
            {item.notes && <p>{item.notes}</p>}
          </article>
        ))
      ) : (
        <p>{emptyMessage}</p>
      );
    }

    if (activeTab === "models") {
      return data.models.length ? (
        data.models.map((item) => (
          <article className="settings-card" key={item.id}>
            <h2>{item.model_name}</h2>
            <p>Model year: {item.model_year || "—"}</p>
            <p>Toy number: {item.toy_number || "—"}</p>
            <p>Scale: {item.scale || "—"}</p>
            <p>Color: {item.color || "—"}</p>
            <p>Variation: {item.variation || "—"}</p>
            {item.series_id && (
              <p>
                Series:{" "}
                {data.series.find((series) => series.id === item.series_id)
                  ?.series_name || "—"}
              </p>
            )}
            {item.notes && <p>{item.notes}</p>}
          </article>
        ))
      ) : (
        <p>{emptyMessage}</p>
      );
    }

    if (activeTab === "series") {
      return data.series.length ? (
        data.series.map((item) => (
          <article className="settings-card" key={item.id}>
            <h2>{item.series_name}</h2>
            <p>Year: {item.series_year || "—"}</p>
            {item.description && <p>{item.description}</p>}
          </article>
        ))
      ) : (
        <p>{emptyMessage}</p>
      );
    }

    if (activeTab === "wishlist") {
      return data.wishlist.length ? (
        data.wishlist.map((item) => (
          <article className="settings-card" key={item.id}>
            <h2>{modelName(item.model_id)}</h2>
            <p>Status: {item.status || "Want"}</p>
            <p>Priority: {item.priority || "—"}</p>
            <p>
              Target price: RM {Number(item.target_price || 0).toFixed(2)}
            </p>
            {item.notes && <p>{item.notes}</p>}
          </article>
        ))
      ) : (
        <p>{emptyMessage}</p>
      );
    }

    if (activeTab === "purchases") {
      return data.purchases.length ? (
        data.purchases.map((item) => (
          <article className="settings-card" key={item.id}>
            <h2>{modelName(item.model_id)}</h2>
            <p>Date: {item.purchase_date || "—"}</p>
            <p>Quantity: {item.quantity || 0}</p>
            <p>Unit price: RM {Number(item.unit_price || 0).toFixed(2)}</p>
            <p>Total: RM {Number(item.total_amount || 0).toFixed(2)}</p>
            <p>Seller: {item.seller || "—"}</p>
          </article>
        ))
      ) : (
        <p>{emptyMessage}</p>
      );
    }

    if (activeTab === "storage") {
      return data.storage.length ? (
        data.storage.map((item) => (
          <article className="settings-card" key={item.id}>
            <h2>{item.location_name}</h2>
            {item.description && <p>{item.description}</p>}
            {item.notes && <p>{item.notes}</p>}
          </article>
        ))
      ) : (
        <p>{emptyMessage}</p>
      );
    }

    return null;
  }

  const fieldStyle: React.CSSProperties = {
    width: "100%",
    padding: "11px 13px",
    border: "1px solid #e2ded5",
    borderRadius: 10,
    background: "#fff",
    color: "#51483f",
    fontFamily: "inherit",
    fontSize: 14,
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    marginBottom: 7,
    color: "#51483f",
    fontSize: 13,
    fontWeight: 600,
  };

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

      <p className="eyebrow">HOT WHEELS COLLECTION</p>
      <h1>Hot Wheels</h1>
      <p className="settings-intro">
        Your personal collection, model catalogue and wishlist.
      </p>

      {loading ? (
        <section className="settings-card">
          <p>Loading your collection...</p>
        </section>
      ) : error && !householdId ? (
        <section className="settings-card">
          <p>{error}</p>
        </section>
      ) : (
        <>
          <section className="settings-card">
            <h2>Collection Overview</h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                gap: 16,
                marginTop: 18,
              }}
            >
              <div>
                <p className="eyebrow">COLLECTED</p>
                <h2>{data.collection.length}</h2>
              </div>
              <div>
                <p className="eyebrow">MODEL CATALOGUE</p>
                <h2>{data.models.length}</h2>
              </div>
              <div>
                <p className="eyebrow">WISHLIST</p>
                <h2>{data.wishlist.length}</h2>
              </div>
              <div>
                <p className="eyebrow">COLLECTION VALUE</p>
                <h2>RM {totalValue.toFixed(2)}</h2>
              </div>
              <div>
                <p className="eyebrow">TOTAL SPENT</p>
                <h2>RM {totalSpent.toFixed(2)}</h2>
              </div>
            </div>
          </section>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              margin: "24px 0",
            }}
          >
            {sections.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => {
                  setActiveTab(section.id);
                  setShowModelForm(false);
                  setError("");
                }}
                style={{
                  border: "1px solid #e2ded5",
                  borderRadius: 12,
                  padding: "11px 15px",
                  background:
                    activeTab === section.id ? "#b66e4e" : "#ffffff",
                  color:
                    activeTab === section.id ? "#ffffff" : "#51483f",
                  fontFamily: "inherit",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {section.icon} {section.label}
              </button>
            ))}
          </div>

          <section>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                marginBottom: 18,
              }}
            >
              <h2 style={{ margin: 0 }}>
                {sections.find((section) => section.id === activeTab)?.label}
              </h2>

              {activeTab === "models" && (
                <button
                  type="button"
                  onClick={() => {
                    setShowModelForm(!showModelForm);
                    setError("");
                  }}
                  style={{
                    border: "none",
                    borderRadius: 10,
                    padding: "10px 16px",
                    background: "#b66e4e",
                    color: "#fff",
                    fontFamily: "inherit",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {showModelForm ? "Cancel" : "+ Add New Model"}
                </button>
              )}
            </div>

            {error && (
              <section className="settings-card">
                <p style={{ color: "#b54735" }}>{error}</p>
              </section>
            )}

            {activeTab === "models" && showModelForm && (
              <form
                onSubmit={handleAddModel}
                className="settings-card"
                style={{ marginBottom: 20 }}
              >
                <h2 style={{ marginTop: 0 }}>Add New Model</h2>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 16,
                  }}
                >
                  <div>
                    <label style={labelStyle}>Model Name *</label>
                    <input
                      required
                      value={modelForm.model_name}
                      onChange={(event) =>
                        setModelForm({
                          ...modelForm,
                          model_name: event.target.value,
                        })
                      }
                      placeholder="e.g. Porsche 911 Carrera"
                      style={fieldStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Toy Number</label>
                    <input
                      value={modelForm.toy_number}
                      onChange={(event) =>
                        setModelForm({
                          ...modelForm,
                          toy_number: event.target.value,
                        })
                      }
                      placeholder="e.g. 125/250"
                      style={fieldStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Model Year</label>
                    <input
                      type="number"
                      min="1950"
                      max="2100"
                      value={modelForm.model_year}
                      onChange={(event) =>
                        setModelForm({
                          ...modelForm,
                          model_year: event.target.value,
                        })
                      }
                      placeholder="e.g. 2026"
                      style={fieldStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Scale</label>
                    <input
                      value={modelForm.scale}
                      onChange={(event) =>
                        setModelForm({
                          ...modelForm,
                          scale: event.target.value,
                        })
                      }
                      placeholder="e.g. 1:64"
                      style={fieldStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Color</label>
                    <input
                      value={modelForm.color}
                      onChange={(event) =>
                        setModelForm({
                          ...modelForm,
                          color: event.target.value,
                        })
                      }
                      placeholder="e.g. Red"
                      style={fieldStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Variation</label>
                    <input
                      value={modelForm.variation}
                      onChange={(event) =>
                        setModelForm({
                          ...modelForm,
                          variation: event.target.value,
                        })
                      }
                      placeholder="e.g. Regular, Treasure Hunt"
                      style={fieldStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Series</label>
                    <select
                      value={modelForm.series_id}
                      onChange={(event) =>
                        setModelForm({
                          ...modelForm,
                          series_id: event.target.value,
                        })
                      }
                      style={fieldStyle}
                    >
                      <option value="">No Series</option>
                      {data.series.map((series) => (
                        <option key={series.id} value={series.id}>
                          {series.series_name}
                          {series.series_year
                            ? ` (${series.series_year})`
                            : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={labelStyle}>Notes</label>
                    <textarea
                      value={modelForm.notes}
                      onChange={(event) =>
                        setModelForm({
                          ...modelForm,
                          notes: event.target.value,
                        })
                      }
                      placeholder="Additional model details..."
                      rows={3}
                      style={{
                        ...fieldStyle,
                        resize: "vertical",
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                    marginTop: 20,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowModelForm(false);
                      setModelForm(initialModelForm);
                      setError("");
                    }}
                    disabled={savingModel}
                    style={{
                      border: "1px solid #e2ded5",
                      borderRadius: 10,
                      padding: "10px 16px",
                      background: "#fff",
                      color: "#51483f",
                      fontFamily: "inherit",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={savingModel}
                    style={{
                      border: "none",
                      borderRadius: 10,
                      padding: "10px 18px",
                      background: "#b66e4e",
                      color: "#fff",
                      fontFamily: "inherit",
                      fontWeight: 600,
                      cursor: savingModel ? "wait" : "pointer",
                      opacity: savingModel ? 0.7 : 1,
                    }}
                  >
                    {savingModel ? "Saving..." : "Save Model"}
                  </button>
                </div>
              </form>
            )}

            {renderRows()}
          </section>
        </>
      )}
    </main>
  );
}
