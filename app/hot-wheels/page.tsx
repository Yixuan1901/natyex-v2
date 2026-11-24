
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type Row = Record<string, any>;

type TabId =
  | "collection"
  | "models"
  | "series"
  | "wishlist"
  | "purchases";

type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "textarea" | "select";
  required?: boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
  min?: number;
  step?: string;
};

const sections: { id: TabId; label: string; icon: string }[] = [
  { id: "collection", label: "My Collection", icon: "🏎️" },
  { id: "models", label: "Models", icon: "🚗" },
  { id: "series", label: "Series", icon: "🏁" },
  { id: "wishlist", label: "Wishlist", icon: "⭐" },
  { id: "purchases", label: "Purchases", icon: "🛍️" },
];

const tableNames: Record<TabId, string> = {
  collection: "hot_wheels_collection_items",
  models: "hot_wheels_models",
  series: "hot_wheels_series",
  wishlist: "hot_wheels_wishlist",
  purchases: "hot_wheels_purchases",
};

const emptyData: Record<TabId, Row[]> = {
  collection: [],
  models: [],
  series: [],
  wishlist: [],
  purchases: [],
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

const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 7,
  color: "#51483f",
  fontSize: 13,
  fontWeight: 600,
};

const primaryButton: React.CSSProperties = {
  border: "none",
  borderRadius: 10,
  padding: "10px 16px",
  background: "#b66e4e",
  color: "#fff",
  fontFamily: "inherit",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryButton: React.CSSProperties = {
  border: "1px solid #e2ded5",
  borderRadius: 10,
  padding: "10px 16px",
  background: "#fff",
  color: "#51483f",
  fontFamily: "inherit",
  fontWeight: 600,
  cursor: "pointer",
};

const fieldDefinitions: Record<TabId, Field[]> = {
  models: [
    {
      name: "model_name",
      label: "Model Name",
      required: true,
      placeholder: "e.g. Porsche 911 Carrera",
    },
    {
      name: "toy_number",
      label: "Toy Number",
      placeholder: "e.g. 125/250",
    },
    {
      name: "model_year",
      label: "Model Year",
      type: "number",
      min: 1950,
      placeholder: "e.g. 2026",
    },
    { name: "scale", label: "Scale", placeholder: "e.g. 1:64" },
    { name: "color", label: "Color", placeholder: "e.g. Red" },
    {
      name: "variation",
      label: "Variation",
      placeholder: "e.g. Regular, Treasure Hunt",
    },
    { name: "series_id", label: "Series", type: "select" },
    { name: "notes", label: "Notes", type: "textarea" },
  ],
  series: [
    {
      name: "series_name",
      label: "Series Name",
      required: true,
      placeholder: "e.g. HW Exotics",
    },
    {
      name: "series_year",
      label: "Series Year",
      type: "number",
      min: 1950,
      placeholder: "e.g. 2026",
    },
    { name: "description", label: "Description", type: "textarea" },
  ],
  collection: [
    {
      name: "model_name",
      label: "Model Name",
      required: true,
      placeholder: "Enter Hot Wheels model name",
    },
    {
      name: "item_purpose",
      label: "Purpose",
      type: "select",
      required: true,
      options: [
        { value: "own_collection", label: "Own Collection" },
        { value: "for_resale", label: "For Resale" },
      ],
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      required: true,
      options: [
        { value: "owned", label: "Owned" },
        { value: "sold", label: "Sold" },
      ],
    },
    {
      name: "buy_from",
      label: "Buy From",
      type: "select",
      required: true,
      options: [
        { value: "Lotus", label: "Lotus" },
        { value: "99", label: "99" },
        { value: "Trade", label: "Trade" },
        { value: "Conv Store", label: "Conv Store" },
        { value: "PDD", label: "PDD" },
        { value: "Others", label: "Others" },
      ],
    },
    {
      name: "condition",
      label: "Condition",
      type: "select",
      options: [
        { value: "mint", label: "Mint" },
        { value: "very_good", label: "Very Good" },
        { value: "good", label: "Good" },
        { value: "fair", label: "Fair" },
        { value: "poor", label: "Poor" },
      ],
    },
    {
      name: "packaging_status",
      label: "Packaging Status",
      type: "select",
      options: [
        { value: "carded", label: "Carded" },
        { value: "loose", label: "Loose" },
        { value: "opened", label: "Opened" },
        { value: "damaged", label: "Damaged" },
      ],
    },
    { name: "purchase_date", label: "Purchase Date", type: "date" },
    {
      name: "purchase_price",
      label: "Purchase Price (RM)",
      type: "number",
      required: true,
      min: 0,
      step: "0.01",
    },
    {
      name: "estimated_value",
      label: "Estimated Value (RM)",
      type: "number",
      min: 0,
      step: "0.01",
    },
    { name: "selling_date", label: "Selling Date", type: "date" },
    {
      name: "selling_price",
      label: "Selling Price (RM)",
      type: "number",
      min: 0,
      step: "0.01",
    },
    { name: "notes", label: "Notes", type: "textarea" },
  ],
  purchases: [
    { name: "model_id", label: "Model", type: "select", required: true },
    { name: "purchase_date", label: "Purchase Date", type: "date" },
    {
      name: "quantity",
      label: "Quantity",
      type: "number",
      min: 1,
      step: "1",
    },
    {
      name: "unit_price",
      label: "Unit Price (RM)",
      type: "number",
      min: 0,
      step: "0.01",
    },
    {
      name: "total_amount",
      label: "Total Amount (RM)",
      type: "number",
      min: 0,
      step: "0.01",
    },
    {
      name: "seller",
      label: "Seller",
      placeholder: "e.g. Toy shop, online seller",
    },
    { name: "notes", label: "Notes", type: "textarea" },
  ],
  wishlist: [
    {
      name: "model_name",
      label: "Model",
      required: true,
      placeholder: "Enter Hot Wheels model name",
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: [
        { value: "want", label: "Want" },
        { value: "watching", label: "Watching" },
        { value: "found", label: "Found" },
        { value: "purchased", label: "Purchased" },
        { value: "cancelled", label: "Cancelled" },
      ],
    },
    {
      name: "priority",
      label: "Priority",
      type: "select",
      options: [
        { value: "low", label: "Low" },
        { value: "medium", label: "Medium" },
        { value: "high", label: "High" },
      ],
    },
    {
      name: "target_price",
      label: "Target Price (RM)",
      type: "number",
      min: 0,
      step: "0.01",
    },
    { name: "notes", label: "Notes", type: "textarea" },
  ],
};

function money(value: unknown) {
  return `RM ${Number(value || 0).toFixed(2)}`;
}

function getDefaultValues(tab: TabId): Record<string, string> {
  const values: Record<string, string> = {};

  fieldDefinitions[tab].forEach((field) => {
    if (field.name === "condition") values[field.name] = "very_good";
    else if (field.name === "packaging_status") values[field.name] = "carded";
    else if (field.name === "status") {
      values[field.name] =
        tab === "collection" ? "owned" : "want";
    } else if (field.name === "item_purpose") {
      values[field.name] = "own_collection";
    } else if (field.name === "quantity") {
      values[field.name] = "1";
    } else if (
      field.name === "unit_price" ||
      field.name === "total_amount"
    ) {
      values[field.name] = "0";
    } else {
      values[field.name] = "";
    }
  });

  return values;
}

export default function HotWheelsPage() {
  const [activeTab, setActiveTab] = useState<TabId>("collection");
  const [data, setData] = useState<Record<TabId, Row[]>>(emptyData);
  const [householdId, setHouseholdId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadData() {
    const supabase = createClient();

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
      throw new Error("No active household found for your account.");
    }

    const id = membership.household_id;
    setHouseholdId(id);

    const tabs = Object.keys(tableNames) as TabId[];

    const results = await Promise.all(
      tabs.map(async (tab) => {
        const { data: rows, error: queryError } = await supabase
          .from(tableNames[tab])
          .select("*")
          .eq("household_id", id)
          .order("created_at", { ascending: false });

        if (queryError) throw queryError;

        return [tab, rows || []] as const;
      })
    );

    setData(Object.fromEntries(results) as Record<TabId, Row[]>);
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
              : "Unable to load Hot Wheels data."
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

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    const create = params.get("create");

    if (
      requestedTab &&
      sections.some((section) => section.id === requestedTab)
    ) {
      const tab = requestedTab as TabId;
      setActiveTab(tab);

      if (create === "1") {
        setFormValues(getDefaultValues(tab));
        setEditingId(null);
        setFormOpen(true);
      }
    }
  }, []);

  const modelName = (id: string) =>
    data.models.find((model) => model.id === id)?.model_name || "Unknown Model";

  const seriesName = (id: string) =>
    data.series.find((series) => series.id === id)?.series_name || "—";

  const totalValue = data.collection
    .filter((item) => item.status !== "sold")
    .reduce(
      (sum, item) => sum + Number(item.estimated_value || 0),
      0
    );

  const totalSpent = data.purchases.reduce(
    (sum, item) => sum + Number(item.total_amount || 0),
    0
  );

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const rows = data[activeTab];

    if (!term) return rows;

    return rows.filter((row) => {
      const relatedModel = row.model_id ? modelName(row.model_id) : "";
      const relatedSeries = row.series_id ? seriesName(row.series_id) : "";

      const searchable = [
        ...Object.values(row),
        relatedModel,
        relatedSeries,
      ]
        .filter((value) => value !== null && value !== undefined)
        .join(" ")
        .toLowerCase();

      return searchable.includes(term);
    });
  }, [data, activeTab, search]);

  function openAddForm() {
    setError("");
    setNotice("");
    setEditingId(null);
    setFormValues(getDefaultValues(activeTab));
    setFormOpen(true);
  }

  function openEditForm(row: Row) {
    const values = getDefaultValues(activeTab);

    fieldDefinitions[activeTab].forEach((field) => {
      if (
        (activeTab === "collection" || activeTab === "wishlist") &&
        field.name === "model_name"
      ) {
        values[field.name] = modelName(row.model_id);
        return;
      }

      const value = row[field.name];
      values[field.name] =
        value === null || value === undefined ? "" : String(value);
    });

    setError("");
    setNotice("");
    setEditingId(row.id);
    setFormValues(values);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setFormValues(getDefaultValues(activeTab));
    setError("");
  }

  function buildPayload() {
    const payload: Record<string, any> = {
      household_id: householdId,
    };

    fieldDefinitions[activeTab].forEach((field) => {
      if (
        (activeTab === "collection" || activeTab === "wishlist") &&
        field.name === "model_name"
      ) {
        return;
      }

      const rawValue = formValues[field.name] ?? "";

      if (
        field.name === "model_year" ||
        field.name === "series_year" ||
        field.name === "quantity"
      ) {
        payload[field.name] = rawValue === "" ? null : Number(rawValue);
      } else if (
        field.name === "purchase_price" ||
        field.name === "estimated_value" ||
        field.name === "unit_price" ||
        field.name === "total_amount" ||
        field.name === "target_price" ||
        field.name === "selling_price"
      ) {
        payload[field.name] = rawValue === "" ? null : Number(rawValue);
      } else {
        payload[field.name] =
          rawValue.trim() === "" ? null : rawValue.trim();
      }
    });

    if (activeTab === "purchases") {
      const quantity = Number(payload.quantity || 1);
      const unitPrice = Number(payload.unit_price || 0);

      if (!formValues.total_amount || formValues.total_amount === "0") {
        payload.total_amount = quantity * unitPrice;
      }
    }

    if (activeTab === "collection" && !formValues.condition) {
      payload.condition = "very_good";
    }

    if (activeTab === "collection" && !formValues.packaging_status) {
      payload.packaging_status = "carded";
    }

    if (activeTab === "wishlist" && !formValues.status) {
      payload.status = "want";
    }

    if (
      activeTab === "collection" &&
      formValues.status !== "sold"
    ) {
      payload.selling_date = null;
      payload.selling_price = null;
    }

    return payload;
  }

  async function findOrCreateModel(modelNameInput: string) {
    const enteredModelName = modelNameInput.trim();

    if (!enteredModelName) {
      throw new Error("Please enter a Model Name.");
    }

    const matchedModel = data.models.find(
      (model) =>
        String(model.model_name || "").trim().toLowerCase() ===
        enteredModelName.toLowerCase()
    );

    if (matchedModel) return matchedModel;

    const supabase = createClient();

    const { data: newModel, error: modelError } = await supabase
      .from("hot_wheels_models")
      .insert({
        household_id: householdId,
        model_name: enteredModelName,
      })
      .select("*")
      .single();

    if (modelError) throw modelError;

    setData((previous) => ({
      ...previous,
      models: [newModel, ...previous.models],
    }));

    return newModel;
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!householdId) {
      setError("Household information is missing. Please refresh the page.");
      return;
    }

    if (
      (activeTab === "collection" || activeTab === "wishlist") &&
      !formValues.model_name?.trim()
    ) {
      setError("Please enter a Model Name.");
      return;
    }

    if (activeTab === "models" && formValues.series_id) {
      const seriesExists = data.series.some(
        (item) => item.id === formValues.series_id
      );

      if (!seriesExists) {
        setError("Please select a valid Series.");
        return;
      }
    }

    if (activeTab === "collection" && !formValues.buy_from) {
      setError("Please select where you bought this model.");
      return;
    }

    if (
      activeTab === "collection" &&
      (formValues.purchase_price === "" ||
        formValues.purchase_price === undefined)
    ) {
      setError("Purchase Price is required.");
      return;
    }

    if (
      activeTab === "collection" &&
      formValues.status === "sold" &&
      (!formValues.selling_date || formValues.selling_price === "")
    ) {
      setError("Selling Date and Selling Price are required for sold items.");
      return;
    }

    const payload = buildPayload();

    if (
      activeTab === "purchases" &&
      (!payload.quantity || payload.quantity <= 0)
    ) {
      setError("Quantity must be greater than zero.");
      return;
    }

    const nonNegativeFields = [
      "purchase_price",
      "estimated_value",
      "unit_price",
      "total_amount",
      "target_price",
      "selling_price",
    ];

    for (const field of nonNegativeFields) {
      if (payload[field] !== null && payload[field] < 0) {
        setError("Prices and values cannot be negative.");
        return;
      }
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");

      if (activeTab === "collection" || activeTab === "wishlist") {
        const matchedModel = await findOrCreateModel(formValues.model_name);
        payload.model_id = matchedModel.id;
      }

      let result;

      const supabase = createClient();

      if (editingId) {
        const updatePayload = { ...payload };

        if (activeTab !== "purchases") {
          updatePayload.updated_at = new Date().toISOString();
        }

        result = await supabase
          .from(tableNames[activeTab])
          .update(updatePayload)
          .eq("id", editingId)
          .eq("household_id", householdId)
          .select("*")
          .single();
      } else {
        result = await supabase
          .from(tableNames[activeTab])
          .insert(payload)
          .select("*")
          .single();
      }

      if (result.error) throw result.error;

      setData((previous) => {
        const currentRows = previous[activeTab];

        const updatedRows = editingId
          ? currentRows.map((row) =>
              row.id === editingId ? result.data : row
            )
          : [result.data, ...currentRows];

        return {
          ...previous,
          [activeTab]: updatedRows,
        };
      });

      setFormOpen(false);
      setEditingId(null);
      setNotice(
        editingId
          ? "Record updated successfully."
          : "Record added successfully."
      );
    } catch (err) {
      console.error("Hot Wheels save error:", err);
      setError(
        err instanceof Error ? err.message : "Unable to save this record."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(row: Row) {
    const title =
      row.model_name ||
      row.series_name ||
      modelName(row.model_id);

    if (!window.confirm(`Delete "${title}"? This action cannot be undone.`)) {
      return;
    }

    try {
      setError("");
      setNotice("");

      const supabase = createClient();

      const { error: deleteError } = await supabase
        .from(tableNames[activeTab])
        .delete()
        .eq("id", row.id)
        .eq("household_id", householdId);

      if (deleteError) throw deleteError;

      setData((previous) => ({
        ...previous,
        [activeTab]: previous[activeTab].filter(
          (item) => item.id !== row.id
        ),
      }));

      setNotice("Record deleted successfully.");
    } catch (err) {
      console.error("Hot Wheels delete error:", err);
      setError(
        "Unable to delete this record. It may still be linked to another record. Remove or update the linked records first."
      );
    }
  }

  function renderField(field: Field) {
    const value = formValues[field.name] ?? "";

    let options = field.options || [];

    if (field.name === "series_id") {
      options = data.series.map((item) => ({
        value: item.id,
        label: `${item.series_name}${
          item.series_year ? ` (${item.series_year})` : ""
        }`,
      }));
    }

    if (field.name === "model_id") {
      options = data.models.map((item) => ({
        value: item.id,
        label: item.model_name,
      }));
    }

    return (
      <div key={field.name} style={{ minWidth: 0 }}>
        <label style={labelStyle}>
          {field.label}
          {field.required ? " *" : ""}
        </label>

        {field.type === "textarea" ? (
          <textarea
            value={value}
            onChange={(event) =>
              setFormValues((previous) => ({
                ...previous,
                [field.name]: event.target.value,
              }))
            }
            placeholder={field.placeholder}
            rows={3}
            style={{ ...inputStyle, resize: "vertical" }}
          />
        ) : field.type === "select" ? (
          <select
            value={value}
            required={field.required}
            onChange={(event) =>
              setFormValues((previous) => ({
                ...previous,
                [field.name]: event.target.value,
              }))
            }
            style={inputStyle}
          >
            <option value="">
              {field.name === "model_id"
                ? "Select a model"
                : field.name === "series_id"
                  ? "No Series"
                  : field.name === "buy_from"
                    ? "Select where you bought it"
                    : "Select an option"}
            </option>

            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            type={field.type || "text"}
            value={value}
            required={field.required}
            min={field.min}
            step={field.step}
            placeholder={field.placeholder}
            onChange={(event) =>
              setFormValues((previous) => ({
                ...previous,
                [field.name]: event.target.value,
              }))
            }
            style={inputStyle}
          />
        )}
      </div>
    );
  }

  function renderCard(row: Row) {
    let title = "";
    let details: string[] = [];

    if (activeTab === "models") {
      title = row.model_name;
      details = [
        `Year: ${row.model_year || "—"}`,
        `Toy Number: ${row.toy_number || "—"}`,
        `Scale: ${row.scale || "—"}`,
        `Color: ${row.color || "—"}`,
        `Variation: ${row.variation || "—"}`,
        `Series: ${row.series_id ? seriesName(row.series_id) : "—"}`,
      ];
    } else if (activeTab === "series") {
      title = row.series_name;
      details = [
        `Year: ${row.series_year || "—"}`,
        row.description || "",
      ];
    } else if (activeTab === "collection") {
      title = modelName(row.model_id);

      const profitLoss =
        row.status === "sold" &&
        row.selling_price !== null &&
        row.selling_price !== undefined
          ? Number(row.selling_price) - Number(row.purchase_price || 0)
          : null;

      details = [
        `Purpose: ${
          row.item_purpose === "for_resale"
            ? "For Resale"
            : "Own Collection"
        }`,
        `Status: ${row.status === "sold" ? "Sold" : "Owned"}`,
        `Buy From: ${row.buy_from || "—"}`,
        `Condition: ${row.condition || "—"}`,
        `Packaging: ${row.packaging_status || "—"}`,
        `Purchase Date: ${row.purchase_date || "—"}`,
        `Purchase Price: ${money(row.purchase_price)}`,
        `Estimated Value: ${money(row.estimated_value)}`,
        ...(row.status === "sold"
          ? [
              `Selling Date: ${row.selling_date || "—"}`,
              `Selling Price: ${money(row.selling_price)}`,
              `Profit / Loss: ${
                profitLoss !== null
                  ? `${profitLoss >= 0 ? "+" : ""}${money(profitLoss)}`
                  : "—"
              }`,
            ]
          : []),
      ];
    } else if (activeTab === "purchases") {
      title = modelName(row.model_id);
      details = [
        `Date: ${row.purchase_date || "—"}`,
        `Quantity: ${row.quantity || "—"}`,
        `Unit Price: ${money(row.unit_price)}`,
        `Total: ${money(row.total_amount)}`,
        `Seller: ${row.seller || "—"}`,
      ];
    } else {
      title = modelName(row.model_id);
      details = [
        `Status: ${row.status || "want"}`,
        `Priority: ${row.priority || "—"}`,
        `Target Price: ${money(row.target_price)}`,
      ];
    }

    if (
      row.notes &&
      activeTab !== "collection" &&
      activeTab !== "purchases" &&
      activeTab !== "wishlist"
    ) {
      details.push(row.notes);
    }

    return (
      <article className="settings-card" key={row.id}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 14,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: "1 1 220px", minWidth: 0 }}>
            <h2 style={{ marginTop: 0 }}>{title}</h2>

            {details.filter(Boolean).map((detail, index) => (
              <p key={`${row.id}-${index}`} style={{ margin: "7px 0" }}>
                {detail}
              </p>
            ))}
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => openEditForm(row)}
              style={secondaryButton}
            >
              Edit
            </button>

            <button
              type="button"
              onClick={() => handleDelete(row)}
              style={{
                ...secondaryButton,
                color: "#a3483d",
                borderColor: "#e8c9c3",
              }}
            >
              Delete
            </button>
          </div>
        </div>
      </article>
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
                <h2>{data.collection.filter((item) => item.status !== "sold").length}</h2>
              </div>

              <div>
                <p className="eyebrow">MODEL CATALOGUE</p>
                <h2>{data.models.length}</h2>
              </div>

              <div>
                <p className="eyebrow">SERIES</p>
                <h2>{data.series.length}</h2>
              </div>

              <div>
                <p className="eyebrow">WISHLIST</p>
                <h2>{data.wishlist.length}</h2>
              </div>

              <div>
                <p className="eyebrow">COLLECTION VALUE</p>
                <h2>{money(totalValue)}</h2>
              </div>

              <div>
                <p className="eyebrow">TOTAL SPENT</p>
                <h2>{money(totalSpent)}</h2>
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
                  setSearch("");
                  setFormOpen(false);
                  setError("");
                  setNotice("");
                }}
                style={{
                  border: "1px solid #e2ded5",
                  borderRadius: 12,
                  padding: "11px 15px",
                  background:
                    activeTab === section.id ? "#b66e4e" : "#ffffff",
                  color: activeTab === section.id ? "#ffffff" : "#51483f",
                  fontFamily: "inherit",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {section.icon} {section.label}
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

          {error && (
            <section
              className="settings-card"
              style={{ borderLeft: "4px solid #b54735" }}
            >
              <p style={{ margin: 0, color: "#a3483d" }}>{error}</p>
            </section>
          )}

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

              <button
                type="button"
                onClick={openAddForm}
                style={primaryButton}
              >
                + Add New
              </button>
            </div>

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${
                sections.find((section) => section.id === activeTab)?.label
              }...`}
              style={{ ...inputStyle, marginBottom: 18 }}
            />

            {formOpen && (
              <form
                onSubmit={handleSave}
                className="settings-card"
                style={{ marginBottom: 20 }}
              >
                <h2 style={{ marginTop: 0 }}>
                  {editingId
                    ? "Edit Record"
                    : `Add ${
                        sections.find((section) => section.id === activeTab)
                          ?.label
                      }`}
                </h2>

                {(activeTab === "collection" || activeTab === "wishlist") && (
                  <p style={{ color: "#82776c", fontSize: 13 }}>
                    Enter the model name directly. If it does not exist in
                    Models yet, it will be created automatically when you save.
                  </p>
                )}

                {activeTab === "collection" && (
                  <p style={{ color: "#82776c", fontSize: 13 }}>
                    For sold items, select Sold and enter the Selling Date and
                    Selling Price to calculate your Profit / Loss.
                  </p>
                )}

                {activeTab === "models" && data.series.length === 0 && (
                  <p style={{ color: "#8a6a45", fontSize: 13 }}>
                    You can add a Series first, or leave this field empty.
                  </p>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 16,
                  }}
                >
                  {fieldDefinitions[activeTab].map(renderField)}
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    flexWrap: "wrap",
                    gap: 10,
                    marginTop: 20,
                  }}
                >
                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={saving}
                    style={secondaryButton}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    style={{
                      ...primaryButton,
                      opacity: saving ? 0.7 : 1,
                      cursor: saving ? "wait" : "pointer",
                    }}
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Save Changes"
                        : "Save Record"}
                  </button>
                </div>
              </form>
            )}

            {visibleRows.length ? (
              visibleRows.map(renderCard)
            ) : (
              <section className="settings-card">
                <p style={{ margin: 0, color: "#82776c" }}>
                  {search
                    ? "No matching records found."
                    : "No records yet. Select Add New to create your first record."}
                </p>
              </section>
            )}
          </section>
        </>
      )}
    </main>
  );
}
