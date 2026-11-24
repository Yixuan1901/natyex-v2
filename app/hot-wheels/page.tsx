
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

export default function HotWheelsPage() {
  const [activeTab, setActiveTab] = useState("collection");
  const [loading, setLoading] = useState(true);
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

  function renderRows() {
    const emptyMessage = "No records yet.";

    if (activeTab === "collection") {
      return data.collection.length ? (
        data.collection.map((item) => (
          <article className="settings-card" key={item.id}>
            <h2>{modelName(item.model_id)}</h2>
            <p>Condition: {item.condition || "Not specified"}</p>
            <p>Packaging: {item.packaging_status || "Not specified"}</p>
            <p>Purchase price: RM {Number(item.purchase_price || 0).toFixed(2)}</p>
            <p>Estimated value: RM {Number(item.estimated_value || 0).toFixed(2)}</p>
            {item.notes && <p>{item.notes}</p>}
          </article>
        ))
      ) : <p>{emptyMessage}</p>;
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
          </article>
        ))
      ) : <p>{emptyMessage}</p>;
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
      ) : <p>{emptyMessage}</p>;
    }

    if (activeTab === "wishlist") {
      return data.wishlist.length ? (
        data.wishlist.map((item) => (
          <article className="settings-card" key={item.id}>
            <h2>{modelName(item.model_id)}</h2>
            <p>Status: {item.status || "Want"}</p>
            <p>Priority: {item.priority || "—"}</p>
            <p>Target price: RM {Number(item.target_price || 0).toFixed(2)}</p>
            {item.notes && <p>{item.notes}</p>}
          </article>
        ))
      ) : <p>{emptyMessage}</p>;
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
      ) : <p>{emptyMessage}</p>;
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
      ) : <p>{emptyMessage}</p>;
    }

    return null;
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

      <p className="eyebrow">HOT WHEELS COLLECTION</p>
      <h1>Hot Wheels</h1>
      <p className="settings-intro">
        Your personal collection, model catalogue and wishlist.
      </p>

      {loading ? (
        <section className="settings-card">
          <p>Loading your collection...</p>
        </section>
      ) : error ? (
        <section className="settings-card">
          <p>{error}</p>
        </section>
      ) : (
        <>
          <section className="settings-card">
            <h2>Collection Overview</h2>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
              gap: 16,
              marginTop: 18
            }}>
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

          <div style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            margin: "24px 0"
          }}>
            {sections.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveTab(section.id)}
                style={{
                  border: "1px solid #e2ded5",
                  borderRadius: 12,
                  padding: "11px 15px",
                  background: activeTab === section.id ? "#b66e4e" : "#ffffff",
                  color: activeTab === section.id ? "#ffffff" : "#51483f",
                  fontFamily: "inherit",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                {section.icon} {section.label}
              </button>
            ))}
          </div>

          <section>
            <h2 style={{ marginBottom: 18 }}>
              {sections.find((section) => section.id === activeTab)?.label}
            </h2>
            {renderRows()}
          </section>
        </>
      )}
    </main>
  );
}
