import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import AuditLogView from "@/components/AuditLogView";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  if (me.role !== "admin") redirect("/dashboard");

  return (
    <AppShell>
      <AuditLogView />
    </AppShell>
  );
}
