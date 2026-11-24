
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type Row = Record<string, any>;
type TabId = "collection" | "wishlist" | "purchases";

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
  { id: "wishlist", label: "Wishlist", icon: "⭐" },
  { id: "purchases", label: "Purchases", icon: "🛍️" },
];

const tableNames = {
  collection: "hot_wheels_collection_items",
  models: "hot_wheels_models",
  series: "hot_wheels_series",
  wishlist: "hot_wheels_wishlist",
  purchases: "hot_wheels_purchases",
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
  collection: [
    {
      name: "model_name",
      label: "Model Name",
      required: true,
      placeholder: "Enter Hot Wheels model name",
    },
    { name: "series_id", label: "Series", type: "select" },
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
  purchases: [],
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
      values[field.name] = tab === "collection" ? "owned" : "want";
    } else if (field.name === "item_purpose") {
      values[field.name] = "own_collection";
    } else {
      values[field.name] = "";
    }
  });

  return values;
}

export default function HotWheelsPage() {
  const [activeTab, setActiveTab] = useState<TabId>("collection");
  const [data, setData] = useState<Record<string, Row[]>>({
    collection: [],
    models: [],
    series: [],
    wishlist: [],
    purchases: [],
  });
  const [householdId, setHouseholdId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [purchaseModelFilter, setPurchaseModelFilter] = useState("");
  const [purchaseSeriesFilter, setPurchaseSeriesFilter] = useState("");
  const [purchaseSellerFilter, setPurchaseSellerFilter] = useState("");
  const [purchaseSort, setPurchaseSort] = useState("date_desc");

  async function loadData() {
    const supabase = createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();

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

    const results = await Promise.all(
      Object.entries(tableNames).map(async ([key, table]) => {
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

    if (requestedTab && sections.some((section) => section.id === requestedTab)) {
      const tab = requestedTab as TabId;
      setActiveTab(tab);

      if (create === "1" && tab !== "purchases") {
        setFormValues(getDefaultValues(tab));
        setEditingId(null);
        setFormOpen(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!formOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) {
        closeForm();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [formOpen, saving]);

  const modelName = (id: string) =>
    data.models.find((model) => model.id === id)?.model_name || "Unknown Model";

  const seriesName = (id: string) =>
    data.series.find((series) => series.id === id)?.series_name || "—";

  const totalValue = data.collection
    .filter((item) => item.status !== "sold")
    .reduce((sum, item) => sum + Number(item.estimated_value || 0), 0);

  const totalSpent = data.purchases.reduce(
    (sum, item) => sum + Number(item.total_amount || 0),
    0
  );

  const purchaseSellers = useMemo(
    () =>
      Array.from(
        new Set(
          data.purchases
            .map((item) => String(item.seller || "").trim())
            .filter(Boolean)
        )
      ).sort(),
    [data.purchases]
  );

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    let rows = [...(data[activeTab] || [])];

    if (activeTab === "purchases") {
      if (purchaseModelFilter) {
        rows = rows.filter((row) => row.model_id === purchaseModelFilter);
      }

      if (purchaseSeriesFilter) {
        rows = rows.filter((row) => {
          const model = data.models.find((item) => item.id === row.model_id);
          return model?.series_id === purchaseSeriesFilter;
        });
      }

      if (purchaseSellerFilter) {
        rows = rows.filter((row) => row.seller === purchaseSellerFilter);
      }

      rows.sort((a, b) => {
        if (purchaseSort === "date_asc") {
          return String(a.purchase_date || "").localeCompare(
            String(b.purchase_date || "")
          );
        }
        if (purchaseSort === "unit_high") {
          return Number(b.unit_price || 0) - Number(a.unit_price || 0);
        }
        if (purchaseSort === "unit_low") {
          return Number(a.unit_price || 0) - Number(b.unit_price || 0);
        }
        if (purchaseSort === "total_high") {
          return Number(b.total_amount || 0) - Number(a.total_amount || 0);
        }
        if (purchaseSort === "total_low") {
          return Number(a.total_amount || 0) - Number(b.total_amount || 0);
        }
        return String(b.purchase_date || "").localeCompare(
          String(a.purchase_date || "")
        );
      });
    }

    if (!term) return rows;

    return rows.filter((row) => {
      const relatedModel = row.model_id ? modelName(row.model_id) : "";
      const relatedSeries = row.model_id
        ? seriesName(
            data.models.find((item) => item.id === row.model_id)?.series_id
          )
        : "";

      return [...Object.values(row), relatedModel, relatedSeries]
        .filter((value) => value !== null && value !== undefined)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [
    data,
    activeTab,
    search,
    purchaseModelFilter,
    purchaseSeriesFilter,
    purchaseSellerFilter,
    purchaseSort,
  ]);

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

      if (activeTab === "collection" && field.name === "series_id") {
        const model = data.models.find((item) => item.id === row.model_id);
        values[field.name] = model?.series_id || "";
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
    if (saving) return;

    setFormOpen(false);
    setEditingId(null);
    setFormValues(getDefaultValues(activeTab));
    setError("");
  }

  function buildPayload() {
    const payload: Record<string, any> = { household_id: householdId };

    fieldDefinitions[activeTab].forEach((field) => {
      if (
        (activeTab === "collection" || activeTab === "wishlist") &&
        field.name === "model_name"
      ) {
        return;
      }

      if (activeTab === "collection" && field.name === "series_id") return;

      const rawValue = formValues[field.name] ?? "";

      if (["quantity", "model_year", "series_year"].includes(field.name)) {
        payload[field.name] = rawValue === "" ? null : Number(rawValue);
      } else if (
        [
          "purchase_price",
          "estimated_value",
          "unit_price",
          "total_amount",
          "target_price",
          "selling_price",
        ].includes(field.name)
      ) {
        payload[field.name] = rawValue === "" ? null : Number(rawValue);
      } else {
        payload[field.name] =
          rawValue.trim() === "" ? null : rawValue.trim();
      }
    });

    if (activeTab === "collection" && !formValues.condition) {
      payload.condition = "very_good";
    }

    if (activeTab === "collection" && !formValues.packaging_status) {
      payload.packaging_status = "carded";
    }

    if (activeTab === "wishlist" && !formValues.status) {
      payload.status = "want";
    }

    if (activeTab === "collection" && formValues.status !== "sold") {
      payload.selling_date = null;
      payload.selling_price = null;
    }

    return payload;
  }

  async function findOrCreateModel(
    modelNameInput: string,
    seriesId: string
  ) {
    const enteredModelName = modelNameInput.trim();
    if (!enteredModelName) {
      throw new Error("Please enter a Model Name.");
    }

    const supabase = createClient();

    const matchedModel = data.models.find(
      (model) =>
        String(model.model_name || "").trim().toLowerCase() ===
        enteredModelName.toLowerCase()
    );

    if (matchedModel) {
      if (seriesId && matchedModel.series_id !== seriesId) {
        const { data: updatedModel, error: updateError } = await supabase
          .from("hot_wheels_models")
          .update({
            series_id: seriesId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", matchedModel.id)
          .eq("household_id", householdId)
          .select("*")
          .single();

        if (updateError) throw updateError;

        setData((previous) => ({
          ...previous,
          models: previous.models.map((item) =>
            item.id === matchedModel.id ? updatedModel : item
          ),
        }));

        return updatedModel;
      }

      return matchedModel;
    }

    const { data: newModel, error: modelError } = await supabase
      .from("hot_wheels_models")
      .insert({
        household_id: householdId,
        model_name: enteredModelName,
        series_id: seriesId || null,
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

  async function createLinkedPurchase(
    collectionPayload: Row,
    modelId: string
  ) {
    const supabase = createClient();
    const price = Number(collectionPayload.purchase_price || 0);

    const { data: purchase, error: purchaseError } = await supabase
      .from("hot_wheels_purchases")
      .insert({
        household_id: householdId,
        model_id: modelId,
        purchase_date: collectionPayload.purchase_date || null,
        quantity: 1,
        unit_price: price,
        total_amount: price,
        seller: collectionPayload.buy_from || null,
        notes: collectionPayload.notes || null,
      })
      .select("*")
      .single();

    if (purchaseError) throw purchaseError;
    return purchase;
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

    const nonNegativeFields = [
      "purchase_price",
      "estimated_value",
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

      const supabase = createClient();

      if (activeTab === "collection" || activeTab === "wishlist") {
        const matchedModel = await findOrCreateModel(
          formValues.model_name,
          activeTab === "collection" ? formValues.series_id || "" : ""
        );
        payload.model_id = matchedModel.id;
      }

      if (activeTab === "collection") {
        if (editingId) {
          const existingItem = data.collection.find(
            (item) => item.id === editingId
          );
          let purchaseId = existingItem?.purchase_id || null;

          if (purchaseId) {
            const price = Number(payload.purchase_price || 0);

            const { error: purchaseUpdateError } = await supabase
              .from("hot_wheels_purchases")
              .update({
                model_id: payload.model_id,
                purchase_date: payload.purchase_date || null,
                quantity: 1,
                unit_price: price,
                total_amount: price,
                seller: payload.buy_from || null,
                notes: payload.notes || null,
              })
              .eq("id", purchaseId)
              .eq("household_id", householdId);

            if (purchaseUpdateError) throw purchaseUpdateError;
          } else {
            const newPurchase = await createLinkedPurchase(
              payload,
              payload.model_id
            );
            purchaseId = newPurchase.id;
            payload.purchase_id = purchaseId;
          }

          payload.updated_at = new Date().toISOString();

          const { data: updatedItem, error: updateError } = await supabase
            .from("hot_wheels_collection_items")
            .update(payload)
            .eq("id", editingId)
            .eq("household_id", householdId)
            .select("*")
            .single();

          if (updateError) throw updateError;

          setData((previous) => ({
            ...previous,
            collection: previous.collection.map((item) =>
              item.id === editingId ? updatedItem : item
            ),
          }));
        } else {
          const newPurchase = await createLinkedPurchase(
            payload,
            payload.model_id
          );

          const { data: newItem, error: insertError } = await supabase
            .from("hot_wheels_collection_items")
            .insert({
              ...payload,
              purchase_id: newPurchase.id,
            })
            .select("*")
            .single();

          if (insertError) {
            await supabase
              .from("hot_wheels_purchases")
              .delete()
              .eq("id", newPurchase.id)
              .eq("household_id", householdId);

            throw insertError;
          }

          setData((previous) => ({
            ...previous,
            collection: [newItem, ...previous.collection],
            purchases: [newPurchase, ...previous.purchases],
          }));
        }
      } else {
        let result;

        if (editingId) {
          result = await supabase
            .from(tableNames[activeTab])
            .update({
              ...payload,
              updated_at: new Date().toISOString(),
            })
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
          const currentRows = previous[activeTab] || [];
          const updatedRows = editingId
            ? currentRows.map((row) =>
                row.id === editingId ? result.data : row
              )
            : [result.data, ...currentRows];

          return { ...previous, [activeTab]: updatedRows };
        });
      }

      await loadData();
      setFormOpen(false);
      setEditingId(null);
      setNotice(
        editingId
          ? "Record updated successfully."
          : "Record added successfully. Purchase linked automatically."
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
    if (activeTab === "purchases") {
      setError(
        "Purchases are linked to My Collection. Delete the item from My Collection instead."
      );
      return;
    }

    const title = row.model_name || modelName(row.model_id);

    if (
      !window.confirm(`Delete "${title}"? This action cannot be undone.`)
    ) {
      return;
    }

    try {
      setError("");
      setNotice("");

      const supabase = createClient();

      if (activeTab === "collection" && row.purchase_id) {
        const { error: purchaseDeleteError } = await supabase
          .from("hot_wheels_purchases")
          .delete()
          .eq("id", row.purchase_id)
          .eq("household_id", householdId);

        if (purchaseDeleteError) throw purchaseDeleteError;
      }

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
        ...(activeTab === "collection" && row.purchase_id
          ? {
              purchases: previous.purchases.filter(
                (item) => item.id !== row.purchase_id
              ),
            }
          : {}),
      }));

      setNotice("Record deleted successfully.");
    } catch (err) {
      console.error("Hot Wheels delete error:", err);
      setError(
        err instanceof Error ? err.message : "Unable to delete this record."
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
              {field.name === "series_id"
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

    if (activeTab === "collection") {
      title = modelName(row.model_id);
      const model = data.models.find((item) => item.id === row.model_id);

      const profitLoss =
        row.status === "sold" &&
        row.selling_price !== null &&
        row.selling_price !== undefined
          ? Number(row.selling_price) - Number(row.purchase_price || 0)
          : null;

      details = [
        `Series: ${
          model?.series_id ? seriesName(model.series_id) : "—"
        }`,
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
      const model = data.models.find((item) => item.id === row.model_id);
      const linkedItem = data.collection.find(
        (item) => item.purchase_id === row.id
      );

      title = modelName(row.model_id);
      details = [
        `Series: ${
          model?.series_id ? seriesName(model.series_id) : "—"
        }`,
        `Purchase Date: ${row.purchase_date || "—"}`,
        "Quantity: 1",
        `Unit Price: ${money(row.unit_price)}`,
        `Total: ${money(row.total_amount)}`,
        `Seller: ${row.seller || "—"}`,
        linkedItem ? "Linked to My Collection" : "Legacy purchase record",
      ];
    } else {
      title = modelName(row.model_id);
      details = [
        `Status: ${row.status || "want"}`,
        `Priority: ${row.priority || "—"}`,
        `Target Price: ${money(row.target_price)}`,
      ];
    }

    if (row.notes) {
      details.push(`Notes: ${row.notes}`);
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
            {details.map((detail, index) => (
              <p
                key={`${row.id}-${index}`}
                style={{ margin: "7px 0" }}
              >
                {detail}
              </p>
            ))}
          </div>

          {activeTab !== "purchases" && (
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
          )}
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
        Manage your Hot Wheels collection, wishlist and purchases.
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
                <h2>
                  {
                    data.collection.filter(
                      (item) => item.status !== "sold"
                    ).length
                  }
                </h2>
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

          {notice && (
            <section
              className="settings-card"
              style={{ borderLeft: "4px solid #6b8b76" }}
            >
              <p style={{ margin: 0, color: "#526d61" }}>{notice}</p>
            </section>
          )}

          {error && householdId && !formOpen && (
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

              {activeTab !== "purchases" ? (
                <button
                  type="button"
                  onClick={openAddForm}
                  style={primaryButton}
                >
                  + Add New
                </button>
              ) : (
                <p
                  style={{
                    margin: 0,
                    color: "#82776c",
                    fontSize: 13,
                  }}
                >
                  Purchases are automatically recorded from My Collection.
                </p>
              )}
            </div>

            {activeTab === "purchases" && (
              <div
                className="settings-card"
                style={{ marginBottom: 16 }}
              >
                <h3 style={{ marginTop: 0 }}>
                  Filter & Sort Purchases
                </h3>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 12,
                  }}
                >
                  <div>
                    <label style={labelStyle}>Model</label>
                    <select
                      value={purchaseModelFilter}
                      onChange={(event) =>
                        setPurchaseModelFilter(event.target.value)
                      }
                      style={inputStyle}
                    >
                      <option value="">All Models</option>
                      {data.models.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.model_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={labelStyle}>Series</label>
                    <select
                      value={purchaseSeriesFilter}
                      onChange={(event) =>
                        setPurchaseSeriesFilter(event.target.value)
                      }
                      style={inputStyle}
                    >
                      <option value="">All Series</option>
                      {data.series.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.series_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={labelStyle}>Seller</label>
                    <select
                      value={purchaseSellerFilter}
                      onChange={(event) =>
                        setPurchaseSellerFilter(event.target.value)
                      }
                      style={inputStyle}
                    >
                      <option value="">All Sellers</option>
                      {purchaseSellers.map((seller) => (
                        <option key={seller} value={seller}>
                          {seller}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={labelStyle}>Sort By</label>
                    <select
                      value={purchaseSort}
                      onChange={(event) =>
                        setPurchaseSort(event.target.value)
                      }
                      style={inputStyle}
                    >
                      <option value="date_desc">
                        Purchase Date: Newest First
                      </option>
                      <option value="date_asc">
                        Purchase Date: Oldest First
                      </option>
                      <option value="unit_high">
                        Unit Price: Highest First
                      </option>
                      <option value="unit_low">
                        Unit Price: Lowest First
                      </option>
                      <option value="total_high">
                        Total Amount: Highest First
                      </option>
                      <option value="total_low">
                        Total Amount: Lowest First
                      </option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPurchaseModelFilter("");
                    setPurchaseSeriesFilter("");
                    setPurchaseSellerFilter("");
                    setPurchaseSort("date_desc");
                  }}
                  style={{
                    ...secondaryButton,
                    marginTop: 14,
                  }}
                >
                  Reset Filters
                </button>
              </div>
            )}

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${
                sections.find((section) => section.id === activeTab)?.label
              }...`}
              style={{
                ...inputStyle,
                marginBottom: 18,
              }}
            />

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

      {/* Add / Edit Pop-up Modal */}
      {formOpen && (
        <div
          onClick={closeForm}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(35, 30, 25, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <form
            onSubmit={handleSave}
            className="settings-card"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 720,
              maxHeight: "85vh",
              overflowY: "auto",
              margin: 0,
              padding: 24,
              boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
              borderRadius: 16,
              background: "#fff",
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="hot-wheels-modal-title"
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                marginBottom: 16,
              }}
            >
              <h2
                id="hot-wheels-modal-title"
                style={{ margin: 0 }}
              >
                {editingId
                  ? "Edit Record"
                  : `Add ${
                      sections.find(
                        (section) => section.id === activeTab
                      )?.label
                    }`}
              </h2>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close"
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: 28,
                  lineHeight: 1,
                  color: "#82776c",
                  cursor: saving ? "not-allowed" : "pointer",
                  padding: "2px 6px",
                }}
              >
                ×
              </button>
            </div>

            {(activeTab === "collection" ||
              activeTab === "wishlist") && (
              <p
                style={{
                  color: "#82776c",
                  fontSize: 13,
                  marginBottom: 16,
                }}
              >
                Enter the model name. New models are added automatically.
                Select a Series if applicable.
              </p>
            )}

            {activeTab === "collection" && (
              <p
                style={{
                  color: "#82776c",
                  fontSize: 13,
                  marginBottom: 16,
                }}
              >
                Saving this item will automatically create one linked
                Purchase record (Quantity: 1). For sold items, enter the
                Selling Date and Selling Price to calculate Profit / Loss.
              </p>
            )}

            {error && (
              <div
                style={{
                  padding: 12,
                  marginBottom: 16,
                  borderRadius: 10,
                  background: "#fff1ef",
                  color: "#a3483d",
                  fontSize: 13,
                }}
              >
                {error}
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(220px, 1fr))",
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
                marginTop: 24,
                paddingTop: 16,
                borderTop: "1px solid #eee9e1",
              }}
            >
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                style={{
                  ...secondaryButton,
                  opacity: saving ? 0.6 : 1,
                }}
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
        </div>
      )}

      {/* Back to Top */}
      <button
        type="button"
        onClick={() =>
          window.scrollTo({
            top: 0,
            behavior: "smooth",
          })
        }
        aria-label="Back to top"
        title="Back to Top"
        style={{
          position: "fixed",
          right: 24,
          bottom: 24,
          zIndex: 900,
          width: 48,
          height: 48,
          border: "none",
          borderRadius: "50%",
          background: "#b66e4e",
          color: "#fff",
          fontSize: 22,
          fontWeight: 700,
          cursor: "pointer",
          boxShadow: "0 4px 14px rgba(0,0,0,0.18)",
        }}
      >
        ↑
      </button>
    </main>
  );
}
