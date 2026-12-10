"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import SetupCrudPage, { FormField, TextInput } from "@/components/setups/SetupCrudPage";
import { apiFetch } from "@/lib/api";

const emptyForm = { name: "", description: "", site: "", active: true, default: false };

export default function StorePage() {
  const [sites, setSites] = useState([]);

  useEffect(() => {
    apiFetch("/api/sites").then(setSites).catch(() => {});
  }, []);

  return (
    <AppShell>
      <SetupCrudPage
        title="Store"
        apiPath="/api/stores"
        emptyForm={emptyForm}
        toFormValues={(row) => ({ ...emptyForm, ...row, site: row.site?._id || row.site || "" })}
        columns={[
          { key: "name", label: "Name" },
          { key: "description", label: "Description" },
          { key: "site", label: "Site", render: (r) => r.site?.name || "-" },
          { key: "active", label: "Active", render: (r) => (r.active ? "Yes" : "No") },
          { key: "default", label: "Default", render: (r) => (r.default ? "Yes" : "No") },
        ]}
        renderForm={(form, setForm) => (
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Name">
              <TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </FormField>
            <FormField label="Site">
              <select
                className="w-full border border-ledger-line bg-white rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent"
                value={form.site}
                onChange={(e) => setForm({ ...form, site: e.target.value })}
              >
                <option value="">Select site</option>
                {sites.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </FormField>
            <div className="col-span-2">
              <FormField label="Description">
                <TextInput value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </FormField>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
              Active
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.default} onChange={(e) => setForm({ ...form, default: e.target.checked })} />
              Default
            </label>
          </div>
        )}
      />
    </AppShell>
  );
}
