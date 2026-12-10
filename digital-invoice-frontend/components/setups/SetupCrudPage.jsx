"use client";

import { useEffect, useState, useCallback } from "react";
import { apiFetch } from "@/lib/api";

// Plain-text value for a column, used by Export (Excel/PDF) since c.render
// returns JSX. Falls back to the raw field, converting booleans/objects.
function getExportValue(col, row) {
  if (col.exportValue) return col.exportValue(row);
  const raw = row[col.key];
  if (typeof raw === "boolean") return raw ? "Yes" : "No";
  if (raw && typeof raw === "object") return raw.name || raw._id || "";
  return raw ?? "";
}

// Loosely parses Excel cell values ("Yes"/"No"/"TRUE"/1) into booleans,
// used when Import maps a cell back onto a boolean form field.
function boolify(v) {
  if (typeof v === "boolean") return v;
  const s = String(v).trim().toLowerCase();
  return s === "yes" || s === "true" || s === "1";
}

/**
 * Generic list + add/edit/delete manager for a Setups module.
 *
 * Props:
 *  - title: string
 *  - apiPath: "/api/company" etc.
 *  - columns: [{ key, label, render?(row), exportValue?(row) }]
 *  - emptyForm: default form state for "add"
 *  - renderForm: (form, setForm) => JSX  — the modal's field inputs
 *  - toFormValues: (row) => form state used when editing (optional, defaults to row)
 *
 * Also ships generic Import Excel / Export Excel / Export PDF buttons,
 * driven entirely by `columns` + `emptyForm` — no per-module wiring needed.
 */
export default function SetupCrudPage({
  title,
  apiPath,
  columns,
  emptyForm,
  renderForm,
  toFormValues,
  rowActions,
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch(apiPath);
      setRows(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiPath]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row._id);
    setForm(toFormValues ? toFormValues(row) : { ...emptyForm, ...row });
    setModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this record?")) return;
    try {
      await apiFetch(`${apiPath}/${id}`, { method: "DELETE" });
      setRows((prev) => prev.filter((r) => r._id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const updated = await apiFetch(`${apiPath}/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(form),
        });
        setRows((prev) => prev.map((r) => (r._id === editingId ? updated : r)));
      } else {
        const created = await apiFetch(apiPath, {
          method: "POST",
          body: JSON.stringify(form),
        });
        setRows((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleExportExcel = async () => {
    const { utils, writeFile } = await import("xlsx");
    const exportCols = columns.filter((c) => c.label);
    const data = rows.map((row) => {
      const obj = {};
      exportCols.forEach((c) => {
        obj[c.label] = getExportValue(c, row);
      });
      return obj;
    });
    const sheet = utils.json_to_sheet(data);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, sheet, title.slice(0, 31) || "Data");
    writeFile(wb, `${title.replace(/\s+/g, "_")}.xlsx`);
  };

  const handleExportPdf = async () => {
    const { default: jsPDF } = await import("jspdf");
    await import("jspdf-autotable");
    const exportCols = columns.filter((c) => c.label);
    const doc = new jsPDF({ orientation: exportCols.length > 5 ? "landscape" : "portrait" });
    doc.setFontSize(14);
    doc.text(title, 14, 15);
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`Created by Soft Technix  ·  ${new Date().toLocaleDateString("en-PK")}`, 14, 21);
    doc.autoTable({
      startY: 26,
      head: [exportCols.map((c) => c.label)],
      body: rows.map((row) => exportCols.map((c) => String(getExportValue(c, row) ?? ""))),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [124, 58, 237] },
    });
    doc.save(`${title.replace(/\s+/g, "_")}.pdf`);
  };

  const handleImportExcel = async (e) => {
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

      const headerToKey = {};
      columns.forEach((c) => {
        if (c.label) headerToKey[c.label] = c.key;
      });

      let created = 0;
      let failed = 0;
      for (const jr of jsonRows) {
        const payload = { ...emptyForm };
        Object.entries(jr).forEach(([header, val]) => {
          const key = headerToKey[header];
          if (!key || !(key in emptyForm)) return;
          const defaultVal = emptyForm[key];
          if (typeof defaultVal === "boolean") payload[key] = boolify(val);
          else if (typeof defaultVal === "number") payload[key] = Number(val) || 0;
          else payload[key] = String(val ?? "");
        });
        try {
          await apiFetch(apiPath, { method: "POST", body: JSON.stringify(payload) });
          created++;
        } catch {
          failed++;
        }
      }
      await load();
      alert(`Import done: ${created} added${failed ? `, ${failed} failed` : ""}.`);
    } catch (err) {
      alert(err.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <h1 className="text-xl font-serif text-ledger-ink">{title}</h1>
        <div className="flex items-center gap-2">
          <label className="text-sm px-3 py-2 border border-ledger-line rounded-md hover:bg-ledger-bg transition cursor-pointer whitespace-nowrap">
            {importing ? "Importing…" : "Import Excel"}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleImportExcel}
              disabled={importing}
            />
          </label>
          <button
            onClick={handleExportExcel}
            className="text-sm px-3 py-2 border border-ledger-line rounded-md hover:bg-ledger-bg transition whitespace-nowrap"
          >
            Export Excel
          </button>
          <button
            onClick={handleExportPdf}
            className="text-sm px-3 py-2 border border-ledger-line rounded-md hover:bg-ledger-bg transition whitespace-nowrap"
          >
            Export PDF
          </button>
          <button
            onClick={openAdd}
            className="bg-ledger-hero text-white text-sm px-4 py-2 rounded-md hover:opacity-90 transition whitespace-nowrap shadow-[0_4px_14px_rgba(124,58,237,0.3)]"
          >
            + Add
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-ledger-accent2 mb-3">{error}</p>}

      <div className="bg-white border border-ledger-line rounded-lg overflow-x-auto shadow-[0_2px_12px_rgba(124,58,237,0.05)]">
        <table className="w-full text-sm min-w-[600px]">
          <thead className="bg-ledger-accent/5 text-left">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className="px-4 py-3 font-medium whitespace-nowrap">
                  {c.label}
                </th>
              ))}
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-6 text-center text-gray-400">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-6 text-center text-gray-400">
                  No records yet.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row._id} className="border-t border-ledger-line">
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3 align-top">
                      {c.render ? c.render(row) : String(row[c.key] ?? "")}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {rowActions && rowActions(row, load)}
                    <button
                      onClick={() => openEdit(row)}
                      className="text-ledger-accent hover:underline mr-3 text-xs"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(row._id)}
                      className="text-ledger-accent2 hover:underline text-xs"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-md w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <h2 className="text-lg font-serif">{editingId ? "Edit" : "Add"} {title}</h2>
              {renderForm(form, setForm)}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm border border-ledger-line rounded-md hover:bg-ledger-bg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm bg-ledger-hero text-white rounded-md hover:opacity-90 transition disabled:opacity-60 shadow-[0_4px_14px_rgba(124,58,237,0.3)]"
                >
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Small shared field wrapper so every form looks consistent
export function FormField({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs text-gray-500">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function TextInput(props) {
  return (
    <input
      {...props}
      className="w-full border border-ledger-line bg-white rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent"
    />
  );
}

const SELECT_CLASS =
  "w-full border border-ledger-line bg-white rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent disabled:bg-gray-50 disabled:opacity-60";

/**
 * Cascading Country -> State -> City selects, backed by the full
 * country-state-city dataset (every country in the world). Selecting a
 * country loads its states; selecting a state loads its cities. Stores
 * human-readable names (not ISO codes) via onChange, so the values read
 * naturally anywhere else in the app (tables, exports, PDFs).
 *
 * Props:
 *  - value: { country, state, city } (names, as currently saved on the form)
 *  - onChange: (next: { country, state, city }) => void
 */
export function LocationSelects({ value, onChange }) {
  const [Location, setLocation] = useState(null);

  useEffect(() => {
    import("country-state-city").then((mod) => setLocation(mod));
  }, []);

  const countries = Location ? Location.Country.getAllCountries() : [];
  const countryObj = countries.find((c) => c.name === value.country);
  const states = Location && countryObj ? Location.State.getStatesOfCountry(countryObj.isoCode) : [];
  const stateObj = states.find((s) => s.name === value.state);
  const cities =
    Location && countryObj && stateObj ? Location.City.getCitiesOfState(countryObj.isoCode, stateObj.isoCode) : [];

  return (
    <>
      <FormField label="Country">
        <select
          className={SELECT_CLASS}
          value={countryObj?.isoCode || ""}
          disabled={!Location}
          onChange={(e) => {
            const c = countries.find((x) => x.isoCode === e.target.value);
            onChange({ country: c?.name || "", state: "", city: "" });
          }}
        >
          <option value="">Select Country</option>
          {countries.map((c) => (
            <option key={c.isoCode} value={c.isoCode}>
              {c.name}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="State">
        <select
          className={SELECT_CLASS}
          value={stateObj?.isoCode || ""}
          disabled={!countryObj}
          onChange={(e) => {
            const s = states.find((x) => x.isoCode === e.target.value);
            onChange({ country: value.country, state: s?.name || "", city: "" });
          }}
        >
          <option value="">Select State</option>
          {states.map((s) => (
            <option key={s.isoCode} value={s.isoCode}>
              {s.name}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="City">
        <select
          className={SELECT_CLASS}
          value={value.city || ""}
          disabled={!stateObj}
          onChange={(e) => onChange({ country: value.country, state: value.state, city: e.target.value })}
        >
          <option value="">Select City</option>
          {cities.map((ci) => (
            <option key={ci.name} value={ci.name}>
              {ci.name}
            </option>
          ))}
        </select>
      </FormField>
    </>
  );
}
