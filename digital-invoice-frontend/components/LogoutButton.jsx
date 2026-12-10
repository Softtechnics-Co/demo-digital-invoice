"use client";

import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/api";

export default function LogoutButton() {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch(`${API_URL}/api/auth/logout`, { method: "POST", credentials: "include" });
    router.push("/login");
    router.refresh();
  };

  return (
    <button onClick={handleLogout} className="text-ledger-accent2 hover:underline">
      Log out
    </button>
  );
}
