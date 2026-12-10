"use client";

import AppShell from "@/components/layout/AppShell";
import SetupCrudPage, { FormField, TextInput } from "@/components/setups/SetupCrudPage";
import { fileToDataUrl } from "@/lib/api";

const emptyForm = { name: "", description: "", image: "", active: true, default: false };

export default function CategoryPage() {
  return (
    <AppShell>
      <SetupCrudPage
        title="Category"
        apiPath="/api/categories"
        emptyForm={emptyForm}
        columns={[
          {
            key: "image",
            label: "",
            render: (r) =>
              r.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.image} alt={r.name} className="w-9 h-9 rounded-md object-cover border border-ledger-line" />
              ) : (
                <div className="w-9 h-9 rounded-md bg-ledger-bg border border-ledger-line" />
              ),
          },
          { key: "name", label: "Name" },
          { key: "description", label: "Description" },
          { key: "active", label: "Active", render: (r) => (r.active ? "Yes" : "No") },
          { key: "default", label: "Default", render: (r) => (r.default ? "Yes" : "No") },
        ]}
        renderForm={(form, setForm) => (
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Name">
              <TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </FormField>
            <FormField label="Description">
              <TextInput value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </FormField>
            <div className="col-span-2">
              <FormField label="Image">
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) setForm({ ...form, image: await fileToDataUrl(file) });
                  }}
                  className="text-sm"
                />
                {form.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.image} alt="preview" className="h-16 mt-2 rounded-md border border-ledger-line" />
                )}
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
