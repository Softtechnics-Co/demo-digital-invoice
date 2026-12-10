"use client";

import AppShell from "@/components/layout/AppShell";
import SetupCrudPage, { FormField, TextInput } from "@/components/setups/SetupCrudPage";
import { fileToDataUrl } from "@/lib/api";

const emptyForm = {
  name: "",
  cnicNtn: "",
  address: "",
  phone: "",
  mobile: "",
  email: "",
  website: "",
  country: "Pakistan",
  state: "",
  city: "",
  logo: "",
};

export default function CompanyPage() {
  return (
    <AppShell>
      <SetupCrudPage
        title="Company"
        apiPath="/api/company"
        emptyForm={emptyForm}
        columns={[
          { key: "name", label: "Name" },
          { key: "cnicNtn", label: "CNIC/NTN" },
          { key: "address", label: "Address" },
          { key: "phone", label: "Phone No" },
          { key: "mobile", label: "Mobile No" },
          { key: "email", label: "Email" },
        ]}
        renderForm={(form, setForm) => (
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Name">
              <TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </FormField>
            <FormField label="CNIC/NTN">
              <TextInput value={form.cnicNtn} onChange={(e) => setForm({ ...form, cnicNtn: e.target.value })} />
            </FormField>
            <FormField label="Address">
              <TextInput value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </FormField>
            <FormField label="Phone No">
              <TextInput value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </FormField>
            <FormField label="Mobile No">
              <TextInput value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            </FormField>
            <FormField label="Email">
              <TextInput type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </FormField>
            <FormField label="Website">
              <TextInput value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
            </FormField>
            <FormField label="Country">
              <TextInput value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            </FormField>
            <FormField label="State">
              <TextInput value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </FormField>
            <FormField label="City">
              <TextInput value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </FormField>
            <div className="col-span-2">
              <FormField label="Logo">
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) setForm({ ...form, logo: await fileToDataUrl(file) });
                  }}
                  className="text-sm"
                />
                {form.logo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.logo} alt="logo preview" className="h-12 mt-2 rounded-md border border-ledger-line" />
                )}
              </FormField>
            </div>
          </div>
        )}
      />
    </AppShell>
  );
}
