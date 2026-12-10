"use client";

import AppShell from "@/components/layout/AppShell";
import SetupCrudPage, { FormField, TextInput, LocationSelects } from "@/components/setups/SetupCrudPage";

const emptyForm = {
  name: "",
  address: "",
  abbreviation: "",
  country: "",
  state: "",
  city: "",
  active: true,
  default: false,
};

export default function SitePage() {
  return (
    <AppShell>
      <SetupCrudPage
        title="Site"
        apiPath="/api/sites"
        emptyForm={emptyForm}
        columns={[
          { key: "name", label: "Name" },
          { key: "address", label: "Address" },
          { key: "abbreviation", label: "Abbreviation" },
          { key: "country", label: "Country" },
          { key: "state", label: "State" },
          { key: "city", label: "City" },
          { key: "active", label: "Active", render: (r) => (r.active ? "Yes" : "No") },
          { key: "default", label: "Default", render: (r) => (r.default ? "Yes" : "No") },
        ]}
        renderForm={(form, setForm) => (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Name">
              <TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </FormField>
            <FormField label="Prefix (3 Characters)">
              <TextInput
                maxLength={5}
                value={form.abbreviation}
                onChange={(e) => setForm({ ...form, abbreviation: e.target.value.toUpperCase() })}
              />
            </FormField>

            <div className="col-span-1 sm:col-span-2">
              <FormField label="Address">
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full border border-ledger-line bg-white rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent"
                />
              </FormField>
            </div>

            <div className="col-span-1 sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <LocationSelects
                value={{ country: form.country, state: form.state, city: form.city }}
                onChange={(next) => setForm({ ...form, ...next })}
              />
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
