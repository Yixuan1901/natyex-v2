
"use client";

import { useState, type ChangeEvent } from "react";
import {
  downloadFinanceBackup,
  mergeFinanceSnapshots,
  parseFinanceBackup,
  type FinanceBackupSnapshot,
  type FinanceDevice,
  type FinanceMergePreview,
} from "./financeWorkspaceSync";

const panelStyle = {
  background: "#ffffff",
  border: "1px solid #e5e9e4",
  borderRadius: 14,
  padding: 18,
  marginTop: 18,
  color: "#35443d",
} as const;

const buttonStyle = {
  border: "1px solid #dce3dc",
  background: "#f7f8f5",
  color: "#526d61",
  borderRadius: 8,
  padding: "9px 13px",
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 600,
} as const;

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-MY", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function displayValue(value: unknown) {
  if (value === undefined) return "(Missing)";
  if (value === null) return "(Empty)";

  const text = JSON.stringify(value, null, 2);

  if (text.length > 1200) {
    return `${text.slice(0, 1200)}\n... (truncated)`;
  }

  return text;
}

export default function FinanceSyncPanel() {
  const [laptop, setLaptop] = useState<FinanceBackupSnapshot | null>(null);
  const [iphone, setIphone] = useState<FinanceBackupSnapshot | null>(null);
  const [preview, setPreview] = useState<FinanceMergePreview | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [expandedConflict, setExpandedConflict] = useState<number | null>(
    null
  );

  async function importBackup(
    event: ChangeEvent<HTMLInputElement>,
    device: FinanceDevice
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setMessage("");
    setPreview(null);

    try {
      const content = await file.text();
      const snapshot = parseFinanceBackup(content, device);

      if (device === "Laptop") {
        setLaptop(snapshot);
      } else {
        setIphone(snapshot);
      }

      setMessage(`${device} backup imported successfully.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to import this backup."
      );
    }

    // Allow the same file to be selected again if needed.
    event.target.value = "";
  }

  function createPreview() {
    setError("");
    setMessage("");
    setPreview(null);

    if (!laptop || !iphone) {
      setError("Please import both Laptop and iPhone backups first.");
      return;
    }

    try {
      const result = mergeFinanceSnapshots(laptop, iphone);
      setPreview(result);
      setMessage("Merge preview generated. No data has been changed.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate merge preview."
      );
    }
  }

  function downloadPreview() {
    if (!preview || !laptop || !iphone) return;

    const exportData = {
      app: "NATYEX",
      module: "Finance",
      type: "MERGE_PREVIEW_ONLY",
      createdAt: new Date().toISOString(),
      sourceBackups: {
        laptop: {
          createdAt: laptop.createdAt,
          device: laptop.device,
        },
        iphone: {
          createdAt: iphone.createdAt,
          device: iphone.device,
        },
      },
      summary: preview.summary,
      conflicts: preview.conflicts,
      proposedData: preview.data,
      warning:
        "This is a preview only. It has not been approved or written to Supabase.",
    };

    const blob = new Blob(
      [JSON.stringify(exportData, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `NATYEX-Finance-Merge-Preview-${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  function resetImports() {
    setLaptop(null);
    setIphone(null);
    setPreview(null);
    setError("");
    setMessage("");
    setExpandedConflict(null);
  }

  return (
    <section style={panelStyle}>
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
          <div
            style={{
              fontSize: 10,
              letterSpacing: 1.3,
              fontWeight: 700,
              color: "#829188",
            }}
          >
            DEVICE DATA MANAGEMENT
          </div>

          <h2 style={{ fontSize: 17, margin: "5px 0" }}>
            Finance Device Sync
          </h2>

          <p
            style={{
              fontSize: 12,
              color: "#78847e",
              margin: 0,
              lineHeight: 1.6,
            }}
          >
            Prepare and compare both device backups before enabling shared
            Finance data.
          </p>
        </div>

        <span
          style={{
            background: "#f5f0e4",
            color: "#967b43",
            borderRadius: 20,
            padding: "6px 10px",
            fontSize: 10,
            fontWeight: 700,
          }}
        >
          PREVIEW MODE
        </span>
      </div>

      <div
        style={{
          background: "#f7f8f5",
          borderRadius: 10,
          padding: 13,
          marginTop: 16,
          fontSize: 11,
          lineHeight: 1.7,
          color: "#66766d",
        }}
      >
        Import the original backup from each device. Keep both original files
        safely stored. This process does not overwrite your current Finance
        records or upload anything to Supabase.
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 12,
          marginTop: 16,
        }}
      >
        <div
          style={{
            border: "1px solid #e5e9e4",
            borderRadius: 10,
            padding: 14,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700 }}>Laptop</div>

          <div
            style={{
              fontSize: 11,
              color: "#78847e",
              marginTop: 5,
              minHeight: 34,
            }}
          >
            {laptop
              ? `Imported: ${formatDate(laptop.createdAt)}`
              : "No Laptop backup imported yet."}
          </div>

          <label
            style={{
              ...buttonStyle,
              display: "inline-block",
              marginTop: 10,
            }}
          >
            Import Laptop Backup
            <input
              type="file"
              accept=".json,application/json"
              style={{ display: "none" }}
              onChange={(event) => importBackup(event, "Laptop")}
            />
          </label>

          <div style={{ marginTop: 10 }}>
            <button
              type="button"
              style={buttonStyle}
              onClick={() => {
                try {
                  downloadFinanceBackup("Laptop");
                  setError("");
                  setMessage("Laptop backup downloaded.");
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Unable to download Laptop backup."
                  );
                }
              }}
            >
              Download Current Laptop Backup
            </button>
          </div>
        </div>

        <div
          style={{
            border: "1px solid #e5e9e4",
            borderRadius: 10,
            padding: 14,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700 }}>iPhone</div>

          <div
            style={{
              fontSize: 11,
              color: "#78847e",
              marginTop: 5,
              minHeight: 34,
            }}
          >
            {iphone
              ? `Imported: ${formatDate(iphone.createdAt)}`
              : "No iPhone backup imported yet."}
          </div>

          <label
            style={{
              ...buttonStyle,
              display: "inline-block",
              marginTop: 10,
            }}
          >
            Import iPhone Backup
            <input
              type="file"
              accept=".json,application/json"
              style={{ display: "none" }}
              onChange={(event) => importBackup(event, "iPhone")}
            />
          </label>

          <div style={{ marginTop: 10 }}>
            <button
              type="button"
              style={buttonStyle}
              onClick={() => {
                try {
                  downloadFinanceBackup("iPhone");
                  setError("");
                  setMessage("iPhone backup downloaded.");
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Unable to download iPhone backup."
                  );
                }
              }}
            >
              Download Current iPhone Backup
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            marginTop: 14,
            padding: 11,
            borderRadius: 8,
            background: "#fbefec",
            color: "#a45e52",
            fontSize: 12,
          }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            marginTop: 14,
            padding: 11,
            borderRadius: 8,
            background: "#eef4ef",
            color: "#526d61",
            fontSize: 12,
          }}
        >
          {message}
        </div>
      )}

      <div
        style={{
          display: "flex",
          gap: 9,
          flexWrap: "wrap",
          marginTop: 17,
        }}
      >
        <button
          type="button"
          style={{
            ...buttonStyle,
            background: "#526d61",
            borderColor: "#526d61",
            color: "#ffffff",
            opacity: laptop && iphone ? 1 : 0.5,
          }}
          disabled={!laptop || !iphone}
          onClick={createPreview}
        >
          Generate Merge Preview
        </button>

        <button
          type="button"
          style={buttonStyle}
          onClick={resetImports}
        >
          Reset Imported Backups
        </button>
      </div>

      {preview && (
        <div style={{ marginTop: 22 }}>
          <h3 style={{ fontSize: 14, margin: "0 0 12px" }}>
            Merge Preview Summary
          </h3>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
              gap: 9,
            }}
          >
            {[
              {
                label: "Storage Keys",
                value: preview.summary.keysCompared,
              },
              {
                label: "Keys With Data",
                value: preview.summary.keysWithData,
              },
              {
                label: "Conflicts",
                value: preview.summary.conflictCount,
              },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  background: "#f7f8f5",
                  borderRadius: 9,
                  padding: 12,
                }}
              >
                <div style={{ fontSize: 10, color: "#78847e" }}>
                  {item.label}
                </div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 700,
                    marginTop: 5,
                  }}
                >
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          {preview.conflicts.length > 0 ? (
            <div style={{ marginTop: 18 }}>
              <h3 style={{ fontSize: 13, margin: "0 0 8px" }}>
                Conflicts Requiring Review
              </h3>

              <p
                style={{
                  fontSize: 11,
                  color: "#78847e",
                  lineHeight: 1.6,
                }}
              >
                These fields differ between the two devices. The proposed
                value is provisional only. No conflict is considered
                approved.
              </p>

              <div style={{ display: "grid", gap: 8 }}>
                {preview.conflicts.map((conflict, index) => (
                  <div
                    key={`${conflict.path}-${index}`}
                    style={{
                      border: "1px solid #e8e5dc",
                      borderRadius: 9,
                      padding: 11,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedConflict(
                          expandedConflict === index ? null : index
                        )
                      }
                      style={{
                        width: "100%",
                        border: 0,
                        background: "transparent",
                        padding: 0,
                        textAlign: "left",
                        cursor: "pointer",
                        color: "#526d61",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 10,
                        }}
                      >
                        <strong
                          style={{
                            fontSize: 11,
                            overflowWrap: "anywhere",
                          }}
                        >
                          {conflict.path}
                        </strong>

                        <span style={{ fontSize: 11 }}>
                          {expandedConflict === index ? "−" : "+"}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: 10,
                          color: "#8a8c83",
                          marginTop: 5,
                        }}
                      >
                        {conflict.reason}
                      </div>
                    </button>

                    {expandedConflict === index && (
                      <div
                        style={{
                          display: "grid",
                          gap: 9,
                          marginTop: 12,
                        }}
                      >
                        <div>
                          <div
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              marginBottom: 5,
                            }}
                          >
                            Laptop value
                          </div>
                          <pre
                            style={{
                              whiteSpace: "pre-wrap",
                              overflowWrap: "anywhere",
                              background: "#f7f8f5",
                              padding: 9,
                              borderRadius: 7,
                              fontSize: 10,
                            }}
                          >
                            {displayValue(conflict.laptopValue)}
                          </pre>
                        </div>

                        <div>
                          <div
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              marginBottom: 5,
                            }}
                          >
                            iPhone value
                          </div>
                          <pre
                            style={{
                              whiteSpace: "pre-wrap",
                              overflowWrap: "anywhere",
                              background: "#f7f8f5",
                              padding: 9,
                              borderRadius: 7,
                              fontSize: 10,
                            }}
                          >
                            {displayValue(conflict.iphoneValue)}
                          </pre>
                        </div>

                        <div>
                          <div
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              marginBottom: 5,
                            }}
                          >
                            Provisional value
                          </div>
                          <pre
                            style={{
                              whiteSpace: "pre-wrap",
                              overflowWrap: "anywhere",
                              background: "#f5f0e4",
                              padding: 9,
                              borderRadius: 7,
                              fontSize: 10,
                            }}
                          >
                            {displayValue(conflict.proposedValue)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p
              style={{
                fontSize: 12,
                color: "#526d61",
                marginTop: 16,
              }}
            >
              No field-level conflicts were detected by this preview.
            </p>
          )}

          <button
            type="button"
            style={{ ...buttonStyle, marginTop: 16 }}
            onClick={downloadPreview}
          >
            Export Merge Preview JSON
          </button>

          <p
            style={{
              fontSize: 10,
              color: "#8a8c83",
              lineHeight: 1.6,
              marginTop: 12,
            }}
          >
            Exporting this preview does not approve it. Deletion history and
            records without stable IDs still require careful review.
          </p>
        </div>
      )}

      <div
        style={{
          borderTop: "1px solid #edf0eb",
          marginTop: 20,
          paddingTop: 13,
          fontSize: 10,
          color: "#8a8c83",
          lineHeight: 1.7,
        }}
      >
        Safety: No Supabase reads or writes are performed by this panel.
        No Finance localStorage values are changed by importing or previewing
        backups.
      </div>
    </section>
  );
}
