"use client";

import { useState } from "react";

const createOptions = [
  { name: "Finance", description: "Add income, expense or transfer", icon: "💰", href: "/finance?create=1&type=Expense" },
  { name: "Calendar", description: "Add an event or appointment", icon: "🗓️", href: "/calendar?create=1" },
  { name: "Household", description: "Add a household inventory item", icon: "🏠", href: "/household?create=1" },
  { name: "Shopping", description: "Add a shopping item", icon: "🛒", href: "/shopping?create=1" },
  { name: "Hot Wheels", description: "Add to your collection", icon: "🏎️", href: "/hot-wheels?tab=collection&create=1" },
  { name: "Goals", description: "Add a goal or milestone", icon: "🎯", href: "/goals?create=1" },
];

export default function DashboardCreateMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<(typeof createOptions)[number] | null>(null);

  function closeModal() {
    setIsOpen(false);
    setSelected(null);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        style={{
          border: "none",
          borderRadius: 12,
          padding: "12px 20px",
          background: "#718b83",
          color: "#ffffff",
          fontFamily: "inherit",
          fontSize: 14,
          fontWeight: 700,
          cursor: "pointer",
          whiteSpace: "nowrap",
        }}
      >
        + Create
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selected ? `Create ${selected.name}` : "Quick create"}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 14,
            background: "rgba(35, 45, 41, 0.48)",
            backdropFilter: "blur(3px)",
          }}
        >
          <section
            style={{
              position: "relative",
              width: selected ? "min(1100px, 100%)" : "min(560px, 100%)",
              height: selected ? "min(88dvh, 850px)" : "auto",
              maxHeight: "92dvh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              borderRadius: 18,
              background: "#f7f6f0",
              border: "1px solid #e6e7df",
              boxShadow: "0 24px 70px rgba(20, 30, 26, 0.24)",
            }}
          >
            <header
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "17px 20px",
                background: "#fff",
                borderBottom: "1px solid #e6e7df",
              }}
            >
              <div>
                <strong style={{ display: "block", color: "#34433e", fontSize: 17 }}>
                  {selected ? `Create · ${selected.name}` : "Quick Create"}
                </strong>
                <span style={{ color: "#78847e", fontSize: 12 }}>
                  {selected ? "Add a new record without leaving the dashboard" : "Choose what you want to add"}
                </span>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close"
                style={{
                  width: 34,
                  height: 34,
                  border: "1px solid #e6e7df",
                  borderRadius: 9,
                  background: "#fff",
                  color: "#52635b",
                  fontSize: 21,
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </header>

            {selected ? (
              <iframe
                key={selected.href}
                src={selected.href}
                title={`Create ${selected.name}`}
                style={{ width: "100%", flex: 1, minHeight: 0, border: 0, background: "#f7f6f0" }}
              />
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: 12,
                  padding: 18,
                  overflowY: "auto",
                }}
              >
                {createOptions.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setSelected(item)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 13,
                      padding: "16px 14px",
                      border: "1px solid #e6e7df",
                      borderRadius: 13,
                      background: "#fff",
                      color: "#34433e",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ fontSize: 27 }}>{item.icon}</span>
                    <span>
                      <strong style={{ display: "block", fontSize: 14 }}>{item.name}</strong>
                      <span style={{ display: "block", marginTop: 3, color: "#78847e", fontSize: 11 }}>
                        {item.description}
                      </span>
                    </span>
                    <span style={{ marginLeft: "auto", color: "#91a49a", fontSize: 18 }}>›</span>
                  </button>
                ))}
                <p style={{ gridColumn: "1 / -1", margin: "2px 3px 0", color: "#8a938d", fontSize: 11 }}>
                  MBTS quick create will be added when its page is available.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
