"use client";

import AppShell from "@/components/layout/AppShell";
import SetupCrudPage, { FormField, TextInput } from "@/components/setups/SetupCrudPage";

const emptyForm = { description: "", coaTaxAccount: "SALES TAX - LIABILITY", ratePct: 0 };

const COA_OPTIONS = [
  "SELECT ACCOUNT",
  "ADVANCE INCOME TAX - LIABILITY",
  "FURTHER TAX - LIABILITY",
  "INCOME TAX",
  "OTHER TAXES",
  "PROFESSIONAL TAX",
  "PROPERTY TAX",
  "SALES TAX - LIABILITY",
];

export default function SalesTaxSlabPage() {
  return (
    <AppShell>
      <SetupCrudPage
        title="Sales Tax Slab"
        apiPath="/api/sales-tax-slabs"
        emptyForm={emptyForm}
        columns={[
          { key: "id", label: "ID", render: (r) => r._id.slice(-6).toUpperCase() },
          { key: "description", label: "Description" },
          { key: "coaTaxAccount", label: "COA Tax Account" },
          { key: "ratePct", label: "Rate %" },
        ]}
        renderForm={(form, setForm) => (
          <div className="grid grid-cols-1 gap-4">
            <FormField label="Description">
              <TextInput
                required
                placeholder="e.g. Goods at standard rate"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </FormField>
            <FormField label="COA Tax Account">
              <select
                className="w-full border border-ledger-line bg-white rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent"
                value={form.coaTaxAccount}
                onChange={(e) => setForm({ ...form, coaTaxAccount: e.target.value })}
              >
                {COA_OPTIONS.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Rate %">
              <TextInput
                type="number"
                value={form.ratePct}
                onChange={(e) => setForm({ ...form, ratePct: e.target.value })}
              />
            </FormField>
          </div>
        )}
      />
    </AppShell>
  );
}
