"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Lbl } from "@/components/forms/FormKit";
import { ReportHeader, ReportTable, exportExcel, exportPdf, sumBy } from "./ReportKit";

const COLUMNS = [
  { key: "party", label: "Party" },
  { key: "mobile", label: "Mobile" },
  { key: "creditDays", label: "Credit Days" },
  { key: "invoices", label: "Invoices" },
  { key: "oldestDays", label: "Oldest (Days)" },
  { key: "outstanding", label: "Outstanding", num: true },
];

export default function OutstandingReport() {
  const [type, setType] = useState("customer");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiFetch(`/api/reports/outstanding?type=${type}`)
      .then((d) => setRows(d.rows))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [type]);

  const footer = { outstanding: sumBy(rows, "outstanding"), invoices: sumBy(rows, "invoices") };
  const title = `Outstanding Report - ${type === "customer" ? "Receivable" : "Payable"}`;

  return (
    <div>
      <ReportHeader
        title="Outstanding Report"
        disabled={rows.length === 0}
        onExcel={() => exportExcel(title, COLUMNS, rows, footer)}
        onPdf={() => exportPdf(title, COLUMNS, rows, footer)}
      />
      <div className="mb-5 no-print">
        <Lbl>Report For</Lbl>
        <div className="flex items-center gap-5 text-sm py-1">
          {[["customer", "Customer (Receivable)"], ["supplier", "Supplier (Payable)"]].map(([v, l]) => (
            <label key={v} className="flex items-center gap-2">
              <input type="radio" name="otype" checked={type === v} onChange={() => setType(v)} />
              {l}
            </label>
          ))}
        </div>
      </div>
      {error && <p className="text-sm text-ledger-accent2 mb-3">{error}</p>}
      <ReportTable columns={COLUMNS} rows={rows} footer={footer} loading={loading} empty="Nothing outstanding." />
    </div>
  );
}
