import AppShell from "@/components/layout/AppShell";

export default function HelpManualPage() {
  return (
    <AppShell>
      <h1 className="text-xl font-serif text-ledger-ink mb-6">Help Manual</h1>

      <div className="bg-white border border-ledger-line rounded-md p-8 max-w-xl">
        <p className="text-sm text-gray-600 mb-1">Digital Invoice — Complete User Manual</p>
        <p className="text-xs text-gray-400 mb-6">Covers Login, Dashboard, Setups, Sale and Reports</p>

        <a
          href="/Digital_Invoice_User_Manual.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block bg-ledger-accent text-white text-sm px-5 py-2.5 rounded-md hover:opacity-90 transition"
        >
          Download PDF Manual
        </a>

        <p className="text-[11px] text-gray-400 mt-6">Created by Soft Technix</p>
      </div>
    </AppShell>
  );
}
