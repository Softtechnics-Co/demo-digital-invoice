"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { ReportHeader, DateFilters, ReportTable, exportExcel, exportPdf, money, sumBy } from "./ReportKit";

const COLUMNS = [
  { key: "kind", label: "Type" },
  { key: "date", label: "Date" },
  { key: "number", label: "Document No." },
  { key: "party", label: "Party" },
  { key: "ntn", label: "NTN / CNIC" },
  { key: "value", label: "Value Excl. Tax", num: true },
  { key: "tax", label: "Sales Tax", num: true },
  { key: "further", label: "Further / Extra / FED", num: true },
  { key: "total", label: "Total", num: true },
];

export default function SaleTaxReport() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const show = async () => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({ from, to }).toString();
      const data = await apiFetch(`/api/reports/sale-tax?${q}`);
      setRows(data.rows);
      setSummary(data.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const footer = { value: sumBy(rows, "value"), tax: sumBy(rows, "tax"), further: sumBy(rows, "further"), total: sumBy(rows, "total") };
  const sub = `${from || "Start"} to ${to || "Today"}`;

  return (
    <div>
      <ReportHeader
        title="Sale Tax Report"
        disabled={rows.length === 0}
        onExcel={() => exportExcel("Sale Tax Report", COLUMNS, rows, footer)}
        onPdf={() => exportPdf("Sale Tax Report", COLUMNS, rows, footer, sub)}
      />
      <DateFilters from={from} to={to} setFrom={setFrom} setTo={setTo} onShow={show} />
      {error && <p className="text-sm text-ledger-accent2 mb-3">{error}</p>}

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
          {[
            ["Sales Value", summary.salesValue],
            ["Output Tax (Sales)", summary.outputTax],
            ["Purchase Value", summary.purchaseValue],
            ["Input Tax (Purchase)", summary.inputTax],
            ["Net Tax Payable", summary.netPayable],
          ].map(([l, v]) => (
            <div key={l} className="bg-white border border-ledger-line rounded-md p-3">
              <p className="text-xs text-gray-500">{l}</p>
              <p className="font-mono text-base text-ledger-ink">{money(v)}</p>
            </div>
          ))}
        </div>
      )}

      <ReportTable columns={COLUMNS} rows={rows} footer={footer} loading={loading} />
    </div>
  );
}
