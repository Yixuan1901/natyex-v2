
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";
import { FINANCE_ACCOUNTS, syncPurchaseExpense, syncHotWheelsResaleIncome } from "../../lib/finance/syncPurchaseExpense";

type Row = Record<string, any>;
type TabId = "collection" | "resell" | "purchases";
type CollectionTabId = "collection" | "resell";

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
  { id: "resell", label: "For Resell", icon: "💰" },
  { id: "purchases", label: "Purchases", icon: "🛍️" },
];

const tableNames = {
  collection: "hot_wheels_collection_items",
  models: "hot_wheels_models",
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
  padding: "8px 12px",
  background: "#fff",
  color: "#51483f",
  fontFamily: "inherit",
  fontWeight: 600,
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const fieldDefinitions: Record<CollectionTabId, Field[]> = {
  collection: [
    {
      name: "model_name",
      label: "Model Name",
      required: true,
      placeholder: "Enter Hot Wheels model name",
    },
    {
      name: "rarity",
      label: "Rarity",
      type: "select",
      required: true,
      options: [
        { value: "main_line", label: "Main" },
        { value: "premium", label: "Premium" },
      ],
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
    { name: "purchase_date", label: "Purchase Date", type: "date" },
    {
      name: "purchase_price",
      label: "Purchase Price (RM)",
      type: "number",
      required: true,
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
  resell: [],
};

function money(value: unknown) {
  return `RM ${Number(value || 0).toFixed(2)}`;
}

function getLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getCurrentMonth() {
  return getLocalDateString().slice(0, 7);
}

function getDefaultValues(tab: CollectionTabId): Record<string, string> {
  const values: Record<string, string> = {};

  fieldDefinitions.collection.forEach((field) => {
    if (field.name === "status") {
      values[field.name] = "owned";
    } else if (field.name === "item_purpose") {
      values[field.name] =
        tab === "resell" ? "for_resale" : "own_collection";
    } else if (field.name === "purchase_date") {
      values[field.name] = getLocalDateString();
    } else {
      values[field.name] = "";
    }
  });

  return values;
}

function getRarity(notes: unknown) {
  const value = String(notes || "");
  if (value.startsWith("[[Rarity:main_line]]")) return "main_line";
  if (value.startsWith("[[Rarity:premium]]")) return "premium";
  return "";
}

function getVisibleNotes(notes: unknown) {
  const value = String(notes || "");
  if (value.startsWith("[[Rarity:main_line]]")) return value.slice("[[Rarity:main_line]]".length).trimStart();
  if (value.startsWith("[[Rarity:premium]]")) return value.slice("[[Rarity:premium]]".length).trimStart();
  return value;
}

function withRarity(notes: unknown, rarity: string) {
  const cleanNotes = getVisibleNotes(notes).trim();
  return [`[[Rarity:${rarity}]]`, cleanNotes].filter(Boolean).join("\n");
}

function isResale(item: Row) {
  return item.item_purpose === "for_resale";
}

function isOwnCollection(item: Row) {
  return item.item_purpose !== "for_resale";
}

export default function HotWheelsPage() {
  const [activeTab, setActiveTab] = useState<TabId>("collection");
  const [data, setData] = useState<Record<string, Row[]>>({
    collection: [],
    models: [],
    purchases: [],
  });
  const [householdId, setHouseholdId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [paidFrom, setPaidFrom] = useState<string>("");
  const [receivedTo, setReceivedTo] = useState<string>("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [purchaseSort, setPurchaseSort] = useState("date_desc");
  const [collectionSort, setCollectionSort] = useState("date_desc");

  // Monthly Spending
  const [monthlySpendingMonth, setMonthlySpendingMonth] =
    useState(getCurrentMonth);
  const [selectedMonthlyPurchaseIds, setSelectedMonthlyPurchaseIds] =
    useState<string[]>([]);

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

    if (
      requestedTab &&
      sections.some((section) => section.id === requestedTab)
    ) {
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
      if (event.key === "Escape" && !saving) closeForm();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [formOpen, saving]);

  const modelName = (id: string) =>
    data.models.find((model) => model.id === id)?.model_name || "Unknown Model";

  const totalCollectionCount = data.collection.filter(isOwnCollection).length;

  const totalResellProfitLoss = data.collection
    .filter((item) =>
      isResale(item) &&
      item.status === "sold" &&
      item.selling_price !== null &&
      item.selling_price !== undefined
    )
    .reduce(
      (sum, item) =>
        sum + Number(item.selling_price) - Number(item.purchase_price || 0),
      0
    );

  // Total spent: own-collection purchase costs, minus resale profit or plus resale loss.
  const totalSpent =
    data.collection
      .filter(isOwnCollection)
      .reduce(
        (sum, item) => sum + Number(item.purchase_price || 0),
        0
      ) - totalResellProfitLoss;

  // All purchases in the selected month, independent of search and sorting.
  const monthlyPurchases = useMemo(
    () =>
      data.purchases.filter(
        (item) =>
          String(item.purchase_date || "").slice(0, 7) ===
          monthlySpendingMonth
      ),
    [data.purchases, monthlySpendingMonth]
  );

  const monthlyTotal = monthlyPurchases.reduce(
    (sum, item) => sum + Number(item.total_amount || 0),
    0
  );

  const selectedMonthlyPurchases = monthlyPurchases.filter((item) =>
    selectedMonthlyPurchaseIds.includes(item.id)
  );

  const selectedMonthlyTotal = selectedMonthlyPurchases.reduce(
    (sum, item) => sum + Number(item.total_amount || 0),
    0
  );

  function toggleMonthlyPurchase(id: string) {
    setSelectedMonthlyPurchaseIds((previous) =>
      previous.includes(id)
        ? previous.filter((itemId) => itemId !== id)
        : [...previous, id]
    );
  }

  function handleMonthlyMonthChange(month: string) {
    setMonthlySpendingMonth(month);
    setSelectedMonthlyPurchaseIds([]);
  }

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    let rows: Row[] = [];

    if (activeTab === "collection") {
      rows = data.collection.filter(isOwnCollection);
    } else if (activeTab === "resell") {
      rows = data.collection.filter(isResale);
    } else {
      rows = [...data.purchases];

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

    if (activeTab !== "purchases") {
      rows.sort((a, b) => {
        if (collectionSort === "name_asc") {
          return modelName(a.model_id).localeCompare(modelName(b.model_id));
        }
        if (collectionSort === "date_asc") {
          return String(a.purchase_date || "").localeCompare(String(b.purchase_date || ""));
        }
        if (collectionSort === "price_high") {
          return Number(b.purchase_price || 0) - Number(a.purchase_price || 0);
        }
        if (collectionSort === "price_low") {
          return Number(a.purchase_price || 0) - Number(b.purchase_price || 0);
        }
        return String(b.purchase_date || "").localeCompare(String(a.purchase_date || ""));
      });
    }

    if (!term) return rows;

    return rows.filter((row) => {
      const relatedModel = row.model_id ? modelName(row.model_id) : "";
      const linkedItem =
        activeTab === "purchases"
          ? data.collection.find((item) => item.purchase_id === row.id)
          : row;

      const purpose = linkedItem
        ? isResale(linkedItem)
          ? "for resale"
          : "own collection"
        : "";

      return `${Object.values(row).join(" ")} ${relatedModel} ${purpose}`
        .toLowerCase()
        .includes(term);
    });
  }, [data, activeTab, search, purchaseSort, collectionSort]);

  function openAddForm() {
    if (activeTab === "purchases") return;

    setError("");
    setNotice("");
    setEditingId(null);
    setPaidFrom("");
    setReceivedTo("");
    setFormValues(getDefaultValues(activeTab));
    setFormOpen(true);
  }

  function openEditForm(row: Row) {
    const values = getDefaultValues(
      isResale(row) ? "resell" : "collection"
    );

    fieldDefinitions.collection.forEach((field) => {
      if (field.name === "model_name") {
        values[field.name] = modelName(row.model_id);
        return;
      }

      if (field.name === "rarity") {
        values[field.name] = getRarity(row.notes);
        return;
      }
      const value = row[field.name];
      values[field.name] =
        value === null || value === undefined
          ? ""
          : field.name === "notes"
            ? getVisibleNotes(value)
            : String(value);
    });

    setError("");
    setNotice("");
    setEditingId(row.id);
    setReceivedTo("");
    setFormValues(values);
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;

    setFormOpen(false);
    setEditingId(null);
    setPaidFrom("");
    setReceivedTo("");
    setFormValues(
      getDefaultValues(activeTab === "resell" ? "resell" : "collection")
    );
    setError("");
  }

  function buildPayload() {
    const payload: Record<string, any> = {
      household_id: householdId,
    };

    fieldDefinitions.collection.forEach((field) => {
      if (field.name === "model_name" || field.name === "rarity") return;

      const rawValue = formValues[field.name] ?? "";

      if (["purchase_price", "selling_price"].includes(field.name)) {
        payload[field.name] =
          rawValue === "" ? null : Number(rawValue);
      } else {
        payload[field.name] =
          rawValue.trim() === "" ? null : rawValue.trim();
      }
    });

    if (!payload.item_purpose) {
      payload.item_purpose =
        activeTab === "resell" ? "for_resale" : "own_collection";
    }

    const hasSellingDate = Boolean(payload.selling_date);
    const hasSellingPrice =
      payload.selling_price !== null && payload.selling_price !== undefined;

    // Entering both sale details marks the resale item as sold automatically.
    if (hasSellingDate && hasSellingPrice) {
      payload.status = "sold";
    } else if (!hasSellingDate && !hasSellingPrice) {
      payload.status = "owned";
    }

    if (!payload.status) payload.status = "owned";
    payload.notes = withRarity(payload.notes, formValues.rarity || "");

    if (payload.status !== "sold") {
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

    const supabase = createClient();

    const matchedModel = data.models.find(
      (model) =>
        String(model.model_name || "").trim().toLowerCase() ===
        enteredModelName.toLowerCase()
    );

    if (matchedModel) return matchedModel;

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
        seller: null,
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

    if (!formValues.model_name?.trim()) {
      setError("Please enter a Model Name.");
      return;
    }

    if (!formValues.rarity) {
      setError("Please select a Rarity: Main or Premium.");
      return;
    }

    if (
      formValues.purchase_price === "" ||
      formValues.purchase_price === undefined
    ) {
      setError("Purchase Price is required.");
      return;
    }

    const hasSellingDate = Boolean(formValues.selling_date);
    const hasSellingPrice =
      formValues.selling_price !== "" &&
      formValues.selling_price !== undefined;

    if (
      hasSellingDate !== hasSellingPrice ||
      (formValues.status === "sold" && (!hasSellingDate || !hasSellingPrice))
    ) {
      setError("Please enter both Selling Date and Selling Price, or leave both empty.");
      return;
    }

    if (formValues.item_purpose === "for_resale" && hasSellingDate && hasSellingPrice && !receivedTo) {
      setError("Please choose the Finance account that received this sale.");
      return;
    }

    const payload = buildPayload();

    for (const field of ["purchase_price", "selling_price"]) {
      if (payload[field] !== null && payload[field] < 0) {
        setError("Prices cannot be negative.");
        return;
      }
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");

      const supabase = createClient();
      const matchedModel = await findOrCreateModel(formValues.model_name);
      payload.model_id = matchedModel.id;

      let savedItemId = editingId;

      if (editingId) {
        const existingItem = data.collection.find(
          (item) => item.id === editingId
        );
        let purchaseId = existingItem?.purchase_id || null;
        const price = Number(payload.purchase_price || 0);

        if (purchaseId) {
          const { error: purchaseUpdateError } = await supabase
            .from("hot_wheels_purchases")
            .update({
              model_id: payload.model_id,
              purchase_date: payload.purchase_date || null,
              quantity: 1,
              unit_price: price,
              total_amount: price,
              seller: null,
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

        const { error: updateError } = await supabase
          .from("hot_wheels_collection_items")
          .update(payload)
          .eq("id", editingId)
          .eq("household_id", householdId);

        if (updateError) throw updateError;
      } else {
        const newPurchase = await createLinkedPurchase(
          payload,
          payload.model_id
        );

        if (payload.item_purpose === "own_collection" && !paidFrom) {
          await supabase.from("hot_wheels_purchases").delete()
            .eq("id", newPurchase.id).eq("household_id", householdId);
          throw new Error("Please choose the Finance account used for this purchase.");
        }

        if (payload.item_purpose === "own_collection") {
          try {
            await syncPurchaseExpense(supabase, {
              householdId,
              amount: Number(payload.purchase_price || 0),
              category: "Entertainment",
              account: paidFrom,
              date: payload.purchase_date || getLocalDateString(),
              remark: `Hot Wheels: ${formValues.model_name.trim()}`,
            });
          } catch (syncError) {
            await supabase.from("hot_wheels_purchases").delete()
              .eq("id", newPurchase.id).eq("household_id", householdId);
            throw syncError;
          }
        }

        const { data: insertedItem, error: insertError } = await supabase
          .from("hot_wheels_collection_items")
          .insert({
            ...payload,
            purchase_id: newPurchase.id,
          })
          .select("id")
          .single();

        if (insertError) {
          await supabase
            .from("hot_wheels_purchases")
            .delete()
            .eq("id", newPurchase.id)
            .eq("household_id", householdId);

          throw insertError;
        }
        savedItemId = insertedItem.id;
      }

      const wasResale = savedItemId
        ? data.collection.some((item) => item.id === savedItemId && isResale(item))
        : false;
      if (savedItemId && (payload.item_purpose === "for_resale" || wasResale)) {
        await syncHotWheelsResaleIncome(supabase, {
          householdId,
          itemId: savedItemId,
          modelName: formValues.model_name.trim(),
          amount: payload.selling_price,
          account: receivedTo,
          date: payload.selling_date,
          sold: payload.item_purpose === "for_resale" && payload.status === "sold",
        });
      }

      await loadData();
      setSelectedMonthlyPurchaseIds([]);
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
    if (activeTab === "purchases") return;

    const title = modelName(row.model_id);

    if (
      !window.confirm(`Delete "${title}"? This action cannot be undone.`)
    ) {
      return;
    }

    try {
      setError("");
      setNotice("");

      const supabase = createClient();

      // Delete the collection/resale record first because it references the purchase row.
      const { error: deleteError } = await supabase
        .from("hot_wheels_collection_items")
        .delete()
        .eq("id", row.id)
        .eq("household_id", householdId);

      if (deleteError) throw deleteError;

      // A purchase may be linked to more than one collection item. Keep it while
      // another item still references it; otherwise remove the now-orphaned purchase.
      if (isResale(row)) {
        await syncHotWheelsResaleIncome(supabase, {
          householdId,
          itemId: row.id,
          modelName: title,
          amount: null,
          account: "",
          date: null,
          sold: false,
        });
      }

      if (row.purchase_id) {
        const hasOtherLinkedItems = data.collection.some(
          (item) => item.id !== row.id && item.purchase_id === row.purchase_id
        );

        if (!hasOtherLinkedItems) {
          const { error: purchaseDeleteError } = await supabase
            .from("hot_wheels_purchases")
            .delete()
            .eq("id", row.purchase_id)
            .eq("household_id", householdId);

          if (purchaseDeleteError) throw purchaseDeleteError;
        }
      }

      await loadData();
      setSelectedMonthlyPurchaseIds([]);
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

    return (
      <>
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
              <option value="">Select an option</option>
              {(field.options || []).map((option) => (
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
        {field.name === "selling_price" &&
          formValues.item_purpose === "for_resale" &&
          Boolean(formValues.selling_date) &&
          Boolean(formValues.selling_price) && (
            <div key="received-to-finance-account" style={{ minWidth: 0 }}>
              <label style={labelStyle}>Received To (Finance Account) *</label>
              <select value={receivedTo} onChange={(event) => setReceivedTo(event.target.value)} required style={inputStyle}>
                <option value="">Choose account</option>
                {FINANCE_ACCOUNTS.map((accountName) => <option key={accountName} value={accountName}>{accountName}</option>)}
              </select>
            </div>
          )}
        {field.name === "purchase_price" &&
          formValues.item_purpose === "own_collection" && (
            <div key="paid-from-finance-account" style={{ minWidth: 0 }}>
              <label style={labelStyle}>Paid From (Finance Account)</label>
              <select
                value={paidFrom}
                onChange={(event) => setPaidFrom(event.target.value)}
                required
                style={inputStyle}
              >
                <option value="">Choose account</option>
                {FINANCE_ACCOUNTS.map((accountName) => (
                  <option key={accountName} value={accountName}>
                    {accountName}
                  </option>
                ))}
              </select>
            </div>
          )}
      </>
    );
  }

  function renderCollectionTable(rows: Row[]) {
    const isResellTab = activeTab === "resell";

    return (
      <div style={{ overflowX: "auto", width: "100%" }}>
        <table
          style={{
            width: "100%",
            minWidth: isResellTab ? 760 : 620,
            borderCollapse: "collapse",
            background: "#fff",
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          <thead>
            <tr style={{ background: "#f3eee7", textAlign: "left" }}>
              {[
                "Model",
                "Rarity",
                "Purchase Details",
                ...(isResellTab ? ["Status", "Selling Price", "Profit / Loss"] : []),
                "Notes",
                "Actions",
              ].map((heading) => (
                <th
                  key={heading}
                  style={{
                    padding: "13px 14px",
                    color: "#51483f",
                    fontSize: 12,
                    whiteSpace: "nowrap",
                    borderBottom: "1px solid #e8e1d7",
                  }}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const profitLoss =
                row.status === "sold" &&
                row.selling_price !== null &&
                row.selling_price !== undefined
                  ? Number(row.selling_price) -
                    Number(row.purchase_price || 0)
                  : null;

              return (
                <tr key={row.id}>
                  <td style={tableCellStyle}>
                    <strong>{modelName(row.model_id)}</strong>
                  </td>
                  <td style={tableCellStyle}>{getRarity(row.notes) === "main_line" ? "Main" : getRarity(row.notes) === "premium" ? "Premium" : "—"}</td>
                  <td style={{ ...tableCellStyle, whiteSpace: "normal", minWidth: 130 }}>
                    <div style={{ display: "grid", gap: 4 }}>
                      <span style={{ color: "#82776c", fontSize: 12 }}>
                        {row.purchase_date || "No date"}
                      </span>
                      <strong style={{ color: "#a85f40" }}>
                        {money(row.purchase_price)}
                      </strong>
                    </div>
                  </td>
                  {isResellTab && (
                    <>
                      <td style={tableCellStyle}>
                        <span
                          style={{
                            padding: "4px 9px",
                            borderRadius: 20,
                            background:
                              row.status === "sold" ? "#f7e7e3" : "#e8eee9",
                            color:
                              row.status === "sold" ? "#a3483d" : "#526d61",
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          {row.status === "sold" ? "Sold" : "Owned"}
                        </span>
                      </td>
                      <td style={tableCellStyle}>
                        {row.status === "sold"
                          ? money(row.selling_price)
                          : "—"}
                      </td>
                      <td style={tableCellStyle}>
                        {profitLoss === null ? (
                          "—"
                        ) : (
                          <strong
                            style={{
                              color: profitLoss >= 0 ? "#526d61" : "#a3483d",
                            }}
                          >
                            {profitLoss >= 0 ? "+" : ""}
                            {money(profitLoss)}
                          </strong>
                        )}
                      </td>
                    </>
                  )}
                  <td
                    style={{
                      ...tableCellStyle,
                      maxWidth: 180,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                    title={getVisibleNotes(row.notes)}
                  >
                    {getVisibleNotes(row.notes) || "—"}
                  </td>
                  <td style={tableCellStyle}>
                    <div style={{ display: "flex", gap: 7 }}>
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
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
              </div>
    );
  }

  function renderPurchasesTable(rows: Row[]) {
    return (
      <div style={{ overflowX: "auto", width: "100%" }}>
        <table
          style={{
            width: "100%",
            minWidth: 680,
            borderCollapse: "collapse",
            background: "#fff",
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          <thead>
            <tr style={{ background: "#f3eee7", textAlign: "left" }}>
              {[
                "Model",
                "Purpose",
                "Purchase Date",
                "Quantity",
                "Unit Price",
                "Total",
              ].map((heading) => (
                <th
                  key={heading}
                  style={{
                    padding: "13px 14px",
                    color: "#51483f",
                    fontSize: 12,
                    whiteSpace: "nowrap",
                    borderBottom: "1px solid #e8e1d7",
                  }}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const linkedItem = data.collection.find(
                (item) => item.purchase_id === row.id
              );
              const purpose = linkedItem
                ? isResale(linkedItem)
                  ? "For Resale"
                  : "Own Collection"
                : "Unassigned";

              return (
                <tr key={row.id}>
                  <td style={tableCellStyle}>
                    <strong>{modelName(row.model_id)}</strong>
                  </td>
                  <td style={tableCellStyle}>{purpose}</td>
                  <td style={tableCellStyle}>{row.purchase_date || "—"}</td>
                  <td style={tableCellStyle}>1</td>
                  <td style={tableCellStyle}>{money(row.unit_price)}</td>
                  <td style={tableCellStyle}>
                    <strong style={{ color: "#a85f40" }}>
                      {money(row.total_amount)}
                    </strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  function renderMonthlySpending() {
    const sortedMonthlyPurchases = monthlyPurchases
      .slice()
      .sort((a, b) =>
        String(b.purchase_date || "").localeCompare(
          String(a.purchase_date || "")
        )
      );

    return (
      <section className="settings-card" style={{ marginBottom: 18 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>Monthly Spending</h3>
            <p
              style={{
                margin: "5px 0 0",
                color: "#82776c",
                fontSize: 13,
              }}
            >
              Review monthly purchases and select cars to calculate a subtotal.
            </p>
          </div>

          <div style={{ width: 170 }}>
            <label style={labelStyle}>Select Month</label>
            <input
              type="month"
              value={monthlySpendingMonth}
              onChange={(event) =>
                handleMonthlyMonthChange(event.target.value)
              }
              style={inputStyle}
            />
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
            marginTop: 20,
          }}
        >
          <div
            style={{
              padding: 16,
              borderRadius: 12,
              background: "#f3eee7",
            }}
          >
            <p className="eyebrow" style={{ margin: 0 }}>
              MONTHLY TOTAL
            </p>
            <h2 style={{ margin: "8px 0 0", color: "#a85f40" }}>
              {money(monthlyTotal)}
            </h2>
            <p
              style={{
                margin: "5px 0 0",
                color: "#82776c",
                fontSize: 12,
              }}
            >
              {monthlyPurchases.length} car(s) purchased
            </p>
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 12,
              background: "#e8eee9",
            }}
          >
            <p className="eyebrow" style={{ margin: 0 }}>
              SELECTED TOTAL
            </p>
            <h2 style={{ margin: "8px 0 0", color: "#526d61" }}>
              {money(selectedMonthlyTotal)}
            </h2>
            <p
              style={{
                margin: "5px 0 0",
                color: "#6d7e72",
                fontSize: 12,
              }}
            >
              {selectedMonthlyPurchases.length} car(s) selected
            </p>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            marginTop: 22,
            marginBottom: 10,
          }}
        >
          <h4 style={{ margin: 0, color: "#51483f" }}>
            Purchases in {monthlySpendingMonth}
          </h4>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() =>
                setSelectedMonthlyPurchaseIds(
                  monthlyPurchases.map((item) => item.id)
                )
              }
              style={secondaryButton}
              disabled={monthlyPurchases.length === 0}
            >
              Select All
            </button>

            <button
              type="button"
              onClick={() => setSelectedMonthlyPurchaseIds([])}
              style={secondaryButton}
              disabled={selectedMonthlyPurchaseIds.length === 0}
            >
              Clear Selection
            </button>
          </div>
        </div>

        {sortedMonthlyPurchases.length === 0 ? (
          <p
            style={{
              margin: 0,
              padding: 14,
              borderRadius: 10,
              background: "#faf8f4",
              color: "#82776c",
              fontSize: 13,
            }}
          >
            No purchases recorded for this month.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {sortedMonthlyPurchases.map((item) => {
              const linkedItem = data.collection.find(
                (collectionItem) => collectionItem.purchase_id === item.id
              );
              const purpose = linkedItem
                ? isResale(linkedItem)
                  ? "For Resale"
                  : "Own Collection"
                : "Unassigned";

              const checked = selectedMonthlyPurchaseIds.includes(item.id);

              return (
                <label
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 14px",
                    border: checked
                      ? "1px solid #9caf9f"
                      : "1px solid #e8e1d7",
                    borderRadius: 10,
                    background: checked ? "#f0f4f0" : "#fff",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleMonthlyPurchase(item.id)}
                    style={{
                      width: 17,
                      height: 17,
                      accentColor: "#6b8b76",
                      flexShrink: 0,
                    }}
                  />

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flex: 1,
                      flexWrap: "wrap",
                      gap: 8,
                      minWidth: 0,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <strong
                        style={{
                          display: "block",
                          color: "#51483f",
                          fontSize: 13,
                        }}
                      >
                        {modelName(item.model_id)}
                      </strong>
                      <span
                        style={{
                          color: "#82776c",
                          fontSize: 12,
                        }}
                      >
                        {item.purchase_date || "No date"} · {purpose}
                      </span>
                    </div>

                    <strong
                      style={{
                        color: "#a85f40",
                        fontSize: 14,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {money(item.total_amount)}
                    </strong>
                  </div>
                </label>
              );
            })}
          </div>
        )}

        <p
          style={{
            margin: "12px 0 0",
            color: "#82776c",
            fontSize: 12,
          }}
        >
          Selection is temporary and will reset when you leave and reopen this page.
        </p>
      </section>
    );
  }

  return (
    <main className="settings-page">
      <a href="/" className="module-back-button">← Back to Dashboard</a>

      <p className="eyebrow">HOT WHEELS COLLECTION</p>
      <h1>Hot Wheels</h1>
      <p className="settings-intro">
        Manage your Hot Wheels collection, resale items and purchases.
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
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: 16,
                marginTop: 18,
              }}
            >
              <div>
                <p className="eyebrow">TOTAL CARS</p>
                <h2>{totalCollectionCount}</h2>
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
                  Purchases are automatically recorded from collection items.
                </p>
              )}
            </div>

            {activeTab === "collection" && (
              <section
                className="settings-card"
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  marginBottom: 16,
                }}
              >
                <div style={{ minWidth: 220, textAlign: "right" }}>
                  <p className="eyebrow" style={{ margin: 0 }}>
                    TOTAL PURCHASE PRICE
                  </p>
                  <h2 style={{ margin: "8px 0 0", color: "#a85f40" }}>
                    {money(
                      data.collection
                        .filter(isOwnCollection)
                        .reduce(
                          (sum, item) => sum + Number(item.purchase_price || 0),
                          0
                        )
                    )}
                  </h2>
                </div>
              </section>
            )}

            {activeTab !== "purchases" && (
              <div className="settings-card" style={{ marginBottom: 16 }}>
                <h3 style={{ marginTop: 0 }}>Sort Records</h3>
                <div style={{ maxWidth: 320 }}>
                  <label style={labelStyle}>Sort By</label>
                  <select value={collectionSort} onChange={(event) => setCollectionSort(event.target.value)} style={inputStyle}>
                    <option value="date_desc">Purchase Date: Newest First</option>
                    <option value="date_asc">Purchase Date: Oldest First</option>
                    <option value="name_asc">Name: A to Z</option>
                    <option value="price_high">Purchase Price: Highest First</option>
                    <option value="price_low">Purchase Price: Lowest First</option>
                  </select>
                </div>
              </div>
            )}

            {activeTab === "purchases" && (
              <>
                {renderMonthlySpending()}

                <div className="settings-card" style={{ marginBottom: 16 }}>
                  <h3 style={{ marginTop: 0 }}>Sort Purchases</h3>

                  <div style={{ maxWidth: 320 }}>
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

                  <button
                    type="button"
                    onClick={() => setPurchaseSort("date_desc")}
                    style={{ ...secondaryButton, marginTop: 14 }}
                  >
                    Reset Sort
                  </button>
                </div>
              </>
            )}

            {activeTab === "resell" && (
              <section
                className="settings-card"
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  marginBottom: 16,
                }}
              >
                <div style={{ minWidth: 220, textAlign: "right" }}>
                  <p className="eyebrow" style={{ margin: 0 }}>
                    TOTAL PROFIT / LOSS
                  </p>
                  <h2
                    style={{
                      margin: "8px 0 0",
                      color: totalResellProfitLoss >= 0 ? "#526d61" : "#a3483d",
                    }}
                  >
                    {totalResellProfitLoss >= 0 ? "+" : ""}
                    {money(totalResellProfitLoss)}
                  </h2>
                </div>
              </section>
            )}

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${
                sections.find((section) => section.id === activeTab)?.label
              }...`}
              style={{ ...inputStyle, marginBottom: 18 }}
            />

            {visibleRows.length ? (
              activeTab === "purchases"
                ? renderPurchasesTable(visibleRows)
                : renderCollectionTable(visibleRows)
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
              <h2 id="hot-wheels-modal-title" style={{ margin: 0 }}>
                {editingId
                  ? "Edit Record"
                  : `Add ${
                      sections.find((section) => section.id === activeTab)
                        ?.label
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

            <p
              style={{
                color: "#82776c",
                fontSize: 13,
                marginBottom: 16,
              }}
            >
              Enter the model name. New models are added automatically.
              Saving creates one linked Purchase record (Quantity: 1).
              Purchase Date defaults to today for new records. For sold items,
              enter Selling Date and Selling Price to calculate Profit / Loss.
            </p>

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
              {fieldDefinitions.collection.map(renderField)}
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
                  padding: "10px 16px",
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

      
    </main>
  );
}

const tableCellStyle: React.CSSProperties = {
  padding: "13px 14px",
  borderBottom: "1px solid #eee9e1",
  color: "#51483f",
  fontSize: 13,
  whiteSpace: "nowrap",
  verticalAlign: "middle",
};
