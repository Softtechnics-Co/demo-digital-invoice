import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import SignupForm from "@/components/SignupForm";
import AppShell from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

async function getBootstrapStatus() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
  const res = await fetch(`${apiUrl}/api/auth/bootstrap-status`, { cache: "no-store" });
  const json = await res.json();
  return json.success ? json.data.bootstrapNeeded : false;
}

export default async function SignupPage() {
  const isBootstrap = await getBootstrapStatus();

  if (!isBootstrap) {
    const current = await getCurrentUser();
    if (!current || current.role !== "admin") {
      redirect("/login");
    }
  }

  if (isBootstrap) {
    return (
      <div className="min-h-screen flex">
        <div className="hidden lg:flex lg:w-1/2 bg-ledger-hero relative overflow-hidden flex-col justify-between p-12 text-white">
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: "radial-gradient(circle at 20% 20%, white 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />
          <div className="relative">
            <p className="text-xs tracking-widest font-mono uppercase text-white/80">digital invoice</p>
            <h1 className="text-3xl font-serif mt-2">Soft Technix ERP</h1>
          </div>
          <div className="relative space-y-6">
            <h2 className="text-2xl font-serif leading-snug max-w-sm">
              Let&apos;s set up your first admin account and get started.
            </h2>
          </div>
          <p className="relative text-xs text-white/70">© {new Date().getFullYear()} Created by Soft Technix</p>
        </div>

        <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12 bg-ledger-bg">
          <div className="w-full max-w-sm">
            <p className="lg:hidden text-xs tracking-wide text-ledger-accent font-mono text-center">digital invoice</p>
            <h1 className="text-2xl font-serif text-center mt-1 mb-1 text-ledger-ink">Create admin account</h1>
            <p className="text-xs text-gray-500 text-center mb-6">
              No accounts exist yet — this one becomes admin automatically.
            </p>
            <SignupForm allowRoleChoice={false} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <AppShell>
      <div className="w-full max-w-sm">
        <h1 className="text-xl font-serif mb-4 text-ledger-ink">Add a new account</h1>
        <SignupForm allowRoleChoice={true} />
      </div>
    </AppShell>
  );
}
