"use client";

import { useEffect, useState } from "react";

const FINANCE_STORAGE_KEYS = [
  "natyex-finance-transactions",
  "natyex-finance-fixed-expenses",
  "natyex-finance-monthly-budgets",
  "natyex-finance-account-balances",
  "natyex-finance-savings",
  "natyex-finance-savings-goals",
  "natyex-finance-fixed-deposits",
  "natyex-finance-epf",
  "natyex-finance-epf-opening-balances",
  "natyex-finance-home-loan",
  "natyex-finance-home-loan-repayments",
  "natyex-finance-manual-assets-liabilities",
] as const;

export default function FinanceBackupPage() {
  const [storageStatus, setStorageStatus] = useState<"checking" | "ready" | "error">("checking");
  const [foundCount, setFoundCount] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      let found = 0;
      let bytes = 0;
      for (const key of FINANCE_STORAGE_KEYS) {
        const value = window.localStorage.getItem(key);
        if (value !== null) {
          found += 1;
          bytes += new Blob([value]).size;
        }
      }
      setFoundCount(found);
      setTotalBytes(bytes);
      setStorageStatus("ready");
    } catch {
      setStorageStatus("error");
    }
  }, []);

  function exportBackup() {
    try {
      const data: Record<string, string | null> = {};
      let found = 0;
      for (const key of FINANCE_STORAGE_KEYS) {
        const value = window.localStorage.getItem(key);
        data[key] = value;
        if (value !== null) found += 1;
      }

      const backup = {
        format: "NATYEX_FINANCE_BACKUP",
        version: 1,
        exportedAt: new Date().toISOString(),
        sourceOrigin: window.location.origin,
        storageType: "localStorage",
        keysExpected: FINANCE_STORAGE_KEYS,
        keysFound: found,
        data,
      };

      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      link.href = url;
      link.download = `NATYEX-Finance-Backup-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setMessage(`Backup exported. ${found} of ${FINANCE_STORAGE_KEYS.length} Finance storage items were found.`);
    } catch {
      setMessage("Export failed. Your existing data has not been changed. Please do not clear website data.");
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: "#f4f7f3", padding: "32px 16px", color: "#26352c", fontFamily: "Arial, sans-serif" }}>
      <section style={{ maxWidth: 620, margin: "0 auto", background: "#ffffff", border: "1px solid #dce6dc", borderRadius: 18, padding: 24, boxShadow: "0 8px 24px rgba(35, 65, 45, 0.06)" }}>
        <p style={{ margin: "0 0 8px", color: "#66806b", fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>NATYEX · DATA RECOVERY</p>
        <h1 style={{ margin: "0 0 10px", fontSize: 24 }}>Finance Backup</h1>
        <p style={{ margin: "0 0 22px", color: "#66736a", lineHeight: 1.6, fontSize: 14 }}>
          This page reads your Finance records from this installed NATYEX app and downloads a backup file. It does not edit, delete, or overwrite any stored data.
        </p>

        <div style={{ background: "#f5f8f4", border: "1px solid #e1e9df", borderRadius: 12, padding: 16, marginBottom: 18 }}>
          <div style={{ fontSize: 13, color: "#66736a", marginBottom: 8 }}>Storage check</div>
          {storageStatus === "checking" && <p style={{ margin: 0 }}>Checking this app's Finance storage…</p>}
          {storageStatus === "error" && <p style={{ margin: 0, color: "#a33b32" }}>Unable to read this app's local storage. No data has been changed.</p>}
          {storageStatus === "ready" && (
            <>
              <p style={{ margin: "0 0 5px", fontSize: 20, fontWeight: 700 }}>{foundCount} / {FINANCE_STORAGE_KEYS.length} storage items found</p>
              <p style={{ margin: 0, color: "#66736a", fontSize: 13 }}>Stored data size: {(totalBytes / 1024).toFixed(1)} KB</p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={exportBackup}
          disabled={storageStatus !== "ready" || foundCount === 0}
          style={{ width: "100%", border: 0, borderRadius: 11, padding: "15px 18px", background: storageStatus === "ready" && foundCount > 0 ? "#66856b" : "#aab8aa", color: "#ffffff", fontSize: 15, fontWeight: 700, cursor: storageStatus === "ready" && foundCount > 0 ? "pointer" : "not-allowed" }}
        >
          Export Finance Backup (.json)
        </button>

        {message && <p role="status" style={{ margin: "14px 0 0", color: "#3f6548", fontSize: 13, lineHeight: 1.5 }}>{message}</p>}

        <div style={{ marginTop: 22, borderTop: "1px solid #e7ece6", paddingTop: 16 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 700 }}>Important</p>
          <ul style={{ margin: 0, paddingLeft: 19, color: "#66736a", fontSize: 13, lineHeight: 1.7 }}>
            <li>Use this page inside the NATYEX Home Screen app on the iPhone where your Finance data is visible.</li>
            <li>Save the downloaded JSON file to the iPhone Files app.</li>
            <li>Do not use a Laptop backup to replace the iPhone data.</li>
            <li>This export includes only the 12 Finance storage keys listed by the current Finance code.</li>
          </ul>
        </div>

        <a href="/finance" style={{ display: "inline-block", marginTop: 22, color: "#54765a", fontSize: 14, fontWeight: 700, textDecoration: "none" }}>← Back to Finance</a>
      </section>
    </main>
  );
}
