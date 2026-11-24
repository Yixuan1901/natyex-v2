
"use client";

import { useState } from "react";

const createOptions = [
  { name: "Finance", description: "Add a financial record", icon: "💰", href: "/finance" },
  { name: "Calendar", description: "Add an event or appointment", icon: "🗓️", href: "/calendar" },
  { name: "Household", description: "Add a household record", icon: "🏠", href: "/household" },
  { name: "Shopping", description: "Add a shopping item", icon: "🛒", href: "/shopping" },
  { name: "MBTS", description: "Add an MBTS record", icon: "📚", href: "/mbts" },
  { name: "Hot Wheels", description: "Add to your collection", icon: "🏎️", href: "/hot-wheels?tab=collection&create=1" },
  { name: "Goals", description: "Add a goal or milestone", icon: "🎯", href: "/goals" },
];

export default function DashboardCreateMenu() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div style={{ position: "relative", flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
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
        {isOpen ? "✕ Close" : "+ Create"}
      </button>

      {isOpen && (
        <>
          <div
            onClick={() => setIsOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1000,
              background: "transparent",
            }}
          />

          <div
            style={{
              position: "fixed",
              top: 90,
              right: 16,
              width: 280,
              maxWidth: "calc(100vw - 32px)",
              maxHeight: "calc(100dvh - 120px)",
              overflowY: "auto",
              WebkitOverflowScrolling: "touch",
              padding: 10,
              borderRadius: 16,
              background: "#ffffff",
              border: "1px solid #e6e7df",
              boxShadow: "0 12px 32px rgba(52, 67, 62, 0.14)",
              zIndex: 1001,
            }}
          >
            <p
              style={{
                margin: "8px 10px 12px",
                fontSize: 12,
                fontWeight: 700,
                color: "#78847e",
                letterSpacing: 1,
              }}
            >
              QUICK CREATE
            </p>

            {createOptions.map((item) => (
              <a
                key={item.name}
                href={item.href}
                onClick={() => setIsOpen(false)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "11px 10px",
                  borderRadius: 10,
                  color: "#34433e",
                  textDecoration: "none",
                }}
              >
                <span style={{ fontSize: 22 }}>{item.icon}</span>
                <span>
                  <strong style={{ display: "block", fontSize: 14 }}>
                    {item.name}
                  </strong>
                  <span style={{ fontSize: 12, color: "#78847e" }}>
                    {item.description}
                  </span>
                </span>
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
