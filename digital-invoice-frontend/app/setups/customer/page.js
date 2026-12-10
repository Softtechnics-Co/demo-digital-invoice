"use client";

import AppShell from "@/components/layout/AppShell";
import SetupCrudPage, { FormField, TextInput } from "@/components/setups/SetupCrudPage";

const emptyForm = {
  name: "",
  cnicNtn: "",
  status: "Unregistered",
  phone: "",
  mobile: "",
  email: "",
  address: "",
  strn: "",
  creditLimitDays: 0,
  balance: 0,
};

const currencyFmt = (n) => "Rs " + (Number(n) || 0).toLocaleString("en-PK");

export default function CustomerPage() {
  return (
    <AppShell>
      <SetupCrudPage
        title="Customer"
        apiPath="/api/customers"
        emptyForm={emptyForm}
        columns={[
          { key: "name", label: "Name" },
          { key: "cnicNtn", label: "CNIC/NTN" },
          { key: "status", label: "Status" },
          { key: "phone", label: "Phone#" },
          { key: "address", label: "Address" },
          { key: "balance", label: "Balance", render: (r) => currencyFmt(r.balance) },
        ]}
        renderForm={(form, setForm) => (
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Name">
              <TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </FormField>
            <FormField label="CNIC/NTN">
              <TextInput value={form.cnicNtn} onChange={(e) => setForm({ ...form, cnicNtn: e.target.value })} />
            </FormField>
            <FormField label="Status">
              <select
                className="w-full border border-ledger-line bg-white rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option>Registered</option>
                <option>Unregistered</option>
                <option>Unregistered Distributor</option>
                <option>Retail Consumer</option>
              </select>
            </FormField>
            <FormField label="STRN">
              <TextInput value={form.strn} onChange={(e) => setForm({ ...form, strn: e.target.value })} />
            </FormField>
            <FormField label="Phone">
              <TextInput value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </FormField>
            <FormField label="Mobile">
              <TextInput value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            </FormField>
            <FormField label="Email">
              <TextInput type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </FormField>
            <FormField label="Credit Limit (Days)">
              <TextInput
                type="number"
                value={form.creditLimitDays}
                onChange={(e) => setForm({ ...form, creditLimitDays: e.target.value })}
              />
            </FormField>
            <div className="col-span-2">
              <FormField label="Address">
                <TextInput value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </FormField>
            </div>
          </div>
        )}
      />
    </AppShell>
  );
}
