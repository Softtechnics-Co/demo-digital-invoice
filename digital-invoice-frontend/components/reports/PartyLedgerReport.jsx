"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Lbl, inputCls } from "@/components/forms/FormKit";
import { ReportHeader, DateFilters, ReportTable, exportExcel, exportPdf } from "./ReportKit";

const COLUMNS = [
  { key: "date", label: "Date" },
  { key: "ref", label: "Document No." },
  { key: "desc", label: "Description" },
  { key: "debit", label: "Debit", num: true },
  { key: "credit", label: "Credit", num: true },
  { key: "balance", label: "Balance", num: true },
];

export default function PartyLedgerReport() {
  const [type, setType] = useState("customer");
  const [parties, setParties] = useState([]);
  const [party, setParty] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setParty("");
    setRows([]);
    setTotals(null);
    apiFetch(`/api/reports/parties?type=${type}`).then(setParties).catch(() => setParties([]));
  }, [type]);

  const show = async () => {
    if (!party) return alert("Please select a party");
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({ type, party, from, to }).toString();
      const data = await apiFetch(`/api/reports/party-ledger?${q}`);
      setRows(data.rows);
      setTotals(data.totals);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const footer = totals ? { debit: totals.debit, credit: totals.credit, balance: totals.balance } : undefined;
  const partyName = parties.find((p) => p.id === party)?.name || "";
  const title = "Party Ledger Report";
  const sub = `${partyName}  ·  ${from || "Start"} to ${to || "Today"}`;

  return (
    <div>
      <ReportHeader
        title={title}
        disabled={rows.length === 0}
        onExcel={() => exportExcel(`Ledger ${partyName}`.trim(), COLUMNS, rows, footer)}
        onPdf={() => exportPdf(title, COLUMNS, rows, footer, sub)}
      />
      <DateFilters from={from} to={to} setFrom={setFrom} setTo={setTo} onShow={show}>
        <div>
          <Lbl>Party Type</Lbl>
          <div className="flex items-center gap-5 text-sm py-2">
            {[["customer", "Customer"], ["supplier", "Supplier"]].map(([v, l]) => (
              <label key={v} className="flex items-center gap-2">
                <input type="radio" name="ptype" checked={type === v} onChange={() => setType(v)} />
                {l}
              </label>
            ))}
          </div>
        </div>
        <div className="min-w-[240px]">
          <Lbl req>{type === "customer" ? "Customer" : "Supplier"}</Lbl>
          <select className={inputCls} value={party} onChange={(e) => setParty(e.target.value)}>
            <option value=""></option>
            {parties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </DateFilters>
      {error && <p className="text-sm text-ledger-accent2 mb-3">{error}</p>}
      {partyName && rows.length > 0 && <p className="text-sm font-medium text-ledger-ink mb-2 hidden print:block">{partyName}</p>}
      <ReportTable columns={COLUMNS} rows={rows} footer={footer} loading={loading} empty="Select a party and press Show." />
    </div>
  );
}
