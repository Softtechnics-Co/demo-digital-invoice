"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { ReportHeader, DateFilters, ReportTable, exportExcel, exportPdf, sumBy } from "./ReportKit";

const COLUMNS = [
  { key: "type", label: "Type" },
  { key: "party", label: "Party" },
  { key: "opening", label: "Opening Balance", num: true },
  { key: "debit", label: "Debit", num: true },
  { key: "credit", label: "Credit", num: true },
  { key: "closing", label: "Closing Balance", num: true },
];

export default function LedgerReport() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const show = async () => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({ from, to }).toString();
      const data = await apiFetch(`/api/reports/ledger?${q}`);
      setRows(data.rows);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const footer = { opening: sumBy(rows, "opening"), debit: sumBy(rows, "debit"), credit: sumBy(rows, "credit"), closing: sumBy(rows, "closing") };
  const sub = `${from || "Start"} to ${to || "Today"}`;

  return (
    <div>
      <ReportHeader
        title="Ledger Report"
        disabled={rows.length === 0}
        onExcel={() => exportExcel("Ledger Report", COLUMNS, rows, footer)}
        onPdf={() => exportPdf("Ledger Report", COLUMNS, rows, footer, sub)}
      />
      <DateFilters from={from} to={to} setFrom={setFrom} setTo={setTo} onShow={show} />
      {error && <p className="text-sm text-ledger-accent2 mb-3">{error}</p>}
      <ReportTable columns={COLUMNS} rows={rows} footer={footer} loading={loading} />
      <p className="text-xs text-gray-400 mt-3">
        Customer balance = Debit − Credit (receivable). Supplier balance = Credit − Debit (payable).
      </p>
    </div>
  );
}
