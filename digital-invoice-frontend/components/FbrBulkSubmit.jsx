"use client";

import { Fragment, useMemo, useState } from "react";
import { API_URL } from "@/lib/api";

const todayISO = () => new Date().toISOString().slice(0, 10);
const plusDaysISO = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

// Accepts an Excel date cell as either a serial number or a text/date value
// and returns "YYYY-MM-DD", or "" if it can't be parsed.
function excelDate(v) {
  if (v === "" || v === null || v === undefined) return "";
  if (typeof v === "number") {
    const ms = Math.round((v - 25569) * 86400 * 1000);
    const d = new Date(ms);
    return isNaN(d) ? "" : d.toISOString().slice(0, 10);
  }
  const d = new Date(v);
  return isNaN(d) ? "" : d.toISOString().slice(0, 10);
}

const currencyFmt = (n) =>
  "Rs " + (isNaN(n) ? 0 : n).toLocaleString("en-PK", { maximumFractionDigits: 0 });

const rowTotal = (row) => row.items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);

const SAMPLE_ROWS = [
  {
    "Invoice Ref #": "INV-1001",
    "Invoice Date": "2026-09-01",
    "Seller Name": "Your Business Name",
    "Seller NTN/CNIC": "1234567",
    "Seller Province": "Sindh",
    "Seller Address": "Karachi",
    "Buyer Name": "Acme Traders",
    "Buyer NTN/CNIC": "7654321",
    "Buyer Province": "Punjab",
    "Buyer Address": "Lahore",
    "Buyer Registration Type": "Registered",
    "Item Description": "Cotton fabric roll",
    Qty: 10,
    Rate: 1200,
    "HS Code": "5208.1100",
    UoM: "Numbers, pieces, units",
    "Tax %": 18,
    "Sale Type": "Goods at Standard Rate (default)",
  },
  {
    "Invoice Ref #": "INV-1001",
    "Invoice Date": "2026-09-01",
    "Seller Name": "Your Business Name",
    "Seller NTN/CNIC": "1234567",
    "Seller Province": "Sindh",
    "Seller Address": "Karachi",
    "Buyer Name": "Acme Traders",
    "Buyer NTN/CNIC": "7654321",
    "Buyer Province": "Punjab",
    "Buyer Address": "Lahore",
    "Buyer Registration Type": "Registered",
    "Item Description": "Stitching charges",
    Qty: 1,
    Rate: 3000,
    "HS Code": "9988.0000",
    UoM: "Numbers, pieces, units",
    "Tax %": 18,
    "Sale Type": "Goods at Standard Rate (default)",
  },
];

function StatCard({ label, value, tone = "text-ledger-ink" }) {
  return (
    <div className="bg-white border border-ledger-line rounded-md p-4">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`text-xl font-serif mt-1 ${tone}`}>{value}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    not_submitted: "bg-gray-100 text-gray-600",
    submitted: "bg-ledger-accent/10 text-ledger-accent",
    failed: "bg-ledger-accent2/10 text-ledger-accent2",
  };
  const labels = {
    not_submitted: "Not submitted",
    submitted: "Submitted",
    failed: "Failed",
  };
  return (
    <span className={`inline-block text-xs font-medium px-2 py-1 rounded-full ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

// A small ledger-style document glyph for the empty state — kept in the
// app's own line-drawing vocabulary rather than a generic icon font.
function LedgerGlyph() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="mx-auto mb-3 text-ledger-line">
      <rect x="8" y="4" width="24" height="32" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <line x1="13" y1="13" x2="27" y2="13" stroke="currentColor" strokeWidth="1.5" />
      <line x1="13" y1="19" x2="27" y2="19" stroke="currentColor" strokeWidth="1.5" />
      <line x1="13" y1="25" x2="22" y2="25" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export default function FbrBulkSubmit() {
  const [rows, setRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [expanded, setExpanded] = useState(null); // invoice number currently expanded

  const grandTotal = useMemo(() => rows.reduce((sum, r) => sum + rowTotal(r), 0), [rows]);
  const submittedCount = rows.filter((r) => r.status === "submitted").length;
  const failedCount = rows.filter((r) => r.status === "failed").length;

  const handleDownloadSample = async () => {
    const { utils, writeFile } = await import("xlsx");
    const sheet = utils.json_to_sheet(SAMPLE_ROWS);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, sheet, "Invoices");
    writeFile(wb, "FBR_Bulk_Submit_Sample.xlsx");
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    try {
      const { read, utils } = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const jsonRows = utils.sheet_to_json(sheet, { defval: "" });

      const groups = new Map();
      for (const r of jsonRows) {
        const number = String(r["Invoice Ref #"] ?? r["Invoice Ref#"] ?? r["Invoice Number"] ?? "").trim();
        const desc = String(r["Item Description"] ?? r["Description"] ?? "").trim();
        if (!number || !desc) continue;

        if (!groups.has(number)) {
          groups.set(number, {
            number,
            date: excelDate(r["Invoice Date"]) || todayISO(),
            dueDate: excelDate(r["Due Date"]) || plusDaysISO(7),
            business: {
              name: String(r["Seller Name"] ?? "").trim(),
              ntn: String(r["Seller NTN/CNIC"] ?? r["Seller NTN"] ?? "").trim(),
              province: String(r["Seller Province"] ?? "").trim(),
              address: String(r["Seller Address"] ?? "").trim(),
            },
            client: {
              name: String(r["Buyer Name"] ?? "").trim(),
              ntn: String(r["Buyer NTN/CNIC"] ?? r["Buyer NTN"] ?? "").trim(),
              province: String(r["Buyer Province"] ?? "").trim(),
              address: String(r["Buyer Address"] ?? "").trim(),
              registrationType: String(r["Buyer Registration Type"] ?? "Unregistered").trim(),
            },
            items: [],
            taxPct: Number(r["Tax %"]) || 0,
            discountPct: Number(r["Discount %"]) || 0,
            status: "not_submitted",
            irn: "",
            qrCode: "",
            error: "",
          });
        }

        groups.get(number).items.push({
          desc,
          qty: Number(r["Qty"]) || 1,
          rate: Number(r["Rate"]) || 0,
          hsCode: String(r["HS Code"] ?? "").trim(),
          uom: String(r["UoM"] ?? "Numbers, pieces, units").trim(),
          taxRatePct: r["Tax %"] !== undefined && r["Tax %"] !== "" ? Number(r["Tax %"]) : null,
          saleType: String(r["Sale Type"] ?? "Goods at Standard Rate (default)").trim(),
        });
      }

      const parsed = Array.from(groups.values());
      if (!parsed.length) {
        alert(
          "No valid row found. The Excel file must have at least these columns: Invoice Ref #, Item Description, Seller Name, Buyer Name. Check the format using \"Download sample\"."
        );
        return;
      }
      setRows(parsed);
      setExpanded(null);
    } catch (err) {
      alert(err.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const handleClear = () => {
    setRows([]);
    setExpanded(null);
  };

  const handleSubmitAll = async () => {
    if (!rows.length) return;
    setSubmitting(true);
    try {
      const payload = {
        invoices: rows.map((r) => ({
          number: r.number,
          date: r.date,
          dueDate: r.dueDate,
          business: r.business,
          client: r.client,
          items: r.items.map((it) => ({
            desc: it.desc,
            qty: it.qty,
            rate: it.rate,
            amount: it.qty * it.rate,
            hsCode: it.hsCode,
            uom: it.uom,
            taxRatePct: it.taxRatePct,
            saleType: it.saleType,
          })),
          taxPct: r.taxPct,
          discountPct: r.discountPct,
          currency: "PKR",
          notes: "",
        })),
      };

      const res = await fetch(`${API_URL}/api/invoices/fbr-bulk-submit`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || "Bulk submit failed");

      const byNumber = new Map(result.data.map((row) => [row.number, row]));
      setRows((prev) =>
        prev.map((r) => {
          const found = byNumber.get(r.number);
          if (!found) return r;
          return found.success
            ? { ...r, status: "submitted", irn: found.irn, qrCode: found.qrCode || "", error: "" }
            : { ...r, status: "failed", error: [found.error, ...(found.missingFields || [])].filter(Boolean).join(" ") };
        })
      );
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportPdfs = async () => {
    const submitted = rows.filter((r) => r.status === "submitted");
    if (!submitted.length) {
      alert("First submit the invoices to FBR — only submitted invoices can be exported.");
      return;
    }
    setExporting(true);
    try {
      const { default: jsPDF } = await import("jspdf");
      await import("jspdf-autotable");
      const doc = new jsPDF();

      submitted.forEach((r, idx) => {
        if (idx > 0) doc.addPage();
        doc.setFontSize(14);
        doc.text(r.business.name || "Seller", 14, 15);
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text(`Invoice: ${r.number}   Date: ${r.date}`, 14, 22);
        doc.text(`Bill to: ${r.client.name || ""}  (${r.client.province || ""})`, 14, 27);
        doc.setTextColor(0);

        doc.autoTable({
          startY: 33,
          head: [["Description", "Qty", "Rate", "HS Code", "Amount"]],
          body: r.items.map((it) => [
            it.desc,
            it.qty,
            it.rate,
            it.hsCode,
            currencyFmt(it.qty * it.rate),
          ]),
          styles: { fontSize: 8 },
          headStyles: { fillColor: [124, 58, 237] },
        });

        const y = doc.lastAutoTable.finalY + 10;
        doc.setFontSize(9);
        doc.text(`FBR Reference (IRN): ${r.irn}`, 14, y);
        doc.setFontSize(8);
        doc.setTextColor(120);
        doc.text("Verify at fbr.gov.pk/online-invoice-verification", 14, y + 5);
        doc.setTextColor(0);

        if (r.qrCode) {
          const src = r.qrCode.startsWith("data:") ? r.qrCode : `data:image/png;base64,${r.qrCode}`;
          try {
            doc.addImage(src, "PNG", 165, y - 12, 28, 28);
          } catch {
            // ignore malformed QR data rather than failing the whole export
          }
        }
      });

      doc.save("FBR_Submitted_Invoices.pdf");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-serif text-ledger-ink">FBR Bulk Submit</h1>
        <p className="text-sm text-gray-500 mt-1 max-w-2xl">
          Import many invoices from Excel at once, submit them to FBR, then download the QR-code PDFs —
          in the same way as tools like Smart Invoice Desk do.
        </p>
      </div>

      {rows.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard label="Invoices imported" value={rows.length} />
          <StatCard label="Grand total" value={currencyFmt(grandTotal)} />
          <StatCard label="Submitted" value={submittedCount} tone="text-ledger-accent" />
          <StatCard label="Failed" value={failedCount} tone="text-ledger-accent2" />
        </div>
      )}

      <div className="bg-white border border-ledger-line rounded-md p-4 mb-6 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleDownloadSample}
            className="text-sm px-3 py-2 border border-ledger-line rounded-md hover:bg-ledger-bg transition"
          >
            Download sample Excel
          </button>
          <label className="text-sm px-3 py-2 border border-ledger-accent text-ledger-accent rounded-md hover:bg-ledger-accent hover:text-white transition cursor-pointer">
            {importing ? "Importing…" : "Import Excel File"}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleImport}
              disabled={importing}
            />
          </label>
          {rows.length > 0 && (
            <button onClick={handleClear} className="text-sm px-3 py-2 text-gray-500 hover:text-ledger-accent2 transition">
              Clear
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleSubmitAll}
            disabled={!rows.length || submitting}
            className="text-sm px-4 py-2 bg-ledger-hero text-white rounded-md hover:opacity-90 transition disabled:opacity-50 shadow-[0_4px_14px_rgba(124,58,237,0.3)]"
          >
            {submitting ? "Submitting…" : `Submit All to FBR (${rows.length})`}
          </button>
          <button
            onClick={handleExportPdfs}
            disabled={!submittedCount || exporting}
            className="text-sm px-4 py-2 bg-ledger-ink text-white rounded-md hover:opacity-90 transition disabled:opacity-50"
          >
            {exporting ? "Preparing…" : `Export PDF(s) (${submittedCount})`}
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="border border-dashed border-ledger-line rounded-md p-12 text-center bg-white/40">
          <LedgerGlyph />
          <p className="text-sm text-gray-500 max-w-md mx-auto">
            No Excel file has been imported yet. Check the format with "Download sample Excel" and fill in your invoices in the same
            structure: one row is one item, and rows with the same "Invoice Ref #" are grouped into one invoice automatically
            then click "Import Excel File".
          </p>
        </div>
      ) : (
        <div className="overflow-hidden border border-ledger-line rounded-md bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-ledger-bg text-left border-b border-ledger-line">
                <th className="p-3 font-medium w-10">#</th>
                <th className="p-3 font-medium">Invoice #</th>
                <th className="p-3 font-medium">Date</th>
                <th className="p-3 font-medium">Seller</th>
                <th className="p-3 font-medium">Buyer</th>
                <th className="p-3 font-medium text-right">Items</th>
                <th className="p-3 font-medium text-right">Total</th>
                <th className="p-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => (
                <Fragment key={r.number}>
                  <tr
                    onClick={() => setExpanded(expanded === r.number ? null : r.number)}
                    className="border-b border-gray-100 hover:bg-ledger-bg/50 transition cursor-pointer"
                  >
                    <td className="p-3 text-gray-400">{idx + 1}</td>
                    <td className="p-3 font-mono">{r.number}</td>
                    <td className="p-3 text-gray-600">{r.date}</td>
                    <td className="p-3">{r.business.name}</td>
                    <td className="p-3">{r.client.name}</td>
                    <td className="p-3 text-right">{r.items.length}</td>
                    <td className="p-3 text-right font-mono">{currencyFmt(rowTotal(r))}</td>
                    <td className="p-3">
                      <StatusBadge status={r.status} />
                    </td>
                  </tr>
                  {expanded === r.number && (
                    <tr className="bg-ledger-bg/40 border-b border-gray-100">
                      <td></td>
                      <td colSpan={7} className="p-4">
                        <div className="grid md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-gray-500 mb-2">Items</p>
                            <ul className="space-y-1">
                              {r.items.map((it, i) => (
                                <li key={i} className="text-xs text-gray-700 flex justify-between gap-4">
                                  <span>
                                    {it.desc}
                                    {it.hsCode && <span className="text-gray-400"> · HS {it.hsCode}</span>}
                                    {it.taxRatePct !== null && <span className="text-gray-400"> · {it.taxRatePct}% tax</span>}
                                  </span>
                                  <span className="font-mono shrink-0">
                                    {it.qty} × {currencyFmt(it.rate)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div className="text-xs text-gray-600 space-y-1">
                            {r.status === "submitted" && (
                              <>
                                <p>
                                  <span className="text-gray-500">FBR IRN: </span>
                                  <span className="font-mono text-ledger-accent">{r.irn}</span>
                                </p>
                                {r.qrCode && (
                                  <img
                                    src={r.qrCode.startsWith("data:") ? r.qrCode : `data:image/png;base64,${r.qrCode}`}
                                    alt="FBR QR code"
                                    className="w-16 h-16 mt-1"
                                  />
                                )}
                              </>
                            )}
                            {r.status === "failed" && <p className="text-ledger-accent2">{r.error}</p>}
                            {r.status === "not_submitted" && (
                              <p className="text-gray-400">Not yet submitted to FBR.</p>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-ledger-ink font-semibold">
                <td colSpan={6} className="p-3">
                  Grand total
                </td>
                <td className="p-3 text-right font-mono">{currencyFmt(grandTotal)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
