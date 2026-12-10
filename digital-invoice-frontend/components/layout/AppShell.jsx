"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, API_URL } from "@/lib/api";

const ICON_PATHS = {
  dashboard: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  setup: "M4 7h8m4 0h4M4 17h4m4 0h8M12 7a2 2 0 104 0 2 2 0 00-4 0M8 17a2 2 0 104 0 2 2 0 00-4 0",
  inventory: "M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10",
  sale: "M6 7h12l-1 13H7L6 7zm3 0a3 3 0 016 0",
  reports: "M4 19V5m0 14h16M8 15v-4m4 4V8m4 7v-6",
  users: "M17 20v-2a4 4 0 00-3-3.87M9 20v-2a4 4 0 013-3.87m6-4.13a4 4 0 11-8 0 4 4 0 018 0",
  help: "M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3m.08 4h.01M12 22a10 10 0 110-20 10 10 0 010 20z",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9",
  search: "M21 21l-4.35-4.35M11 19a8 8 0 110-16 8 8 0 010 16z",
  bell: "M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0",
  chevron: "M6 9l6 6 6-6",
  menu: "M4 6h16M4 12h16M4 18h16",
  doc: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
};

function Icon({ name, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

const NAV = [
  { type: "link", label: "Dashboard", href: "/dashboard", icon: "dashboard" },
  {
    type: "group",
    label: "Setup",
    icon: "setup",
    items: [
      { label: "Company", href: "/setups/company" },
      { label: "Site", href: "/setups/site" },
      { label: "Store", href: "/setups/store" },
      { label: "Customer", href: "/setups/customer" },
      { label: "Supplier", href: "/setups/supplier" },
      { label: "Sales Tax Slab", href: "/setups/sales-tax-slab" },
      { label: "Category", href: "/setups/category" },
      { label: "Inventory", href: "/setups/inventory" },
    ],
  },
  {
    type: "group",
    label: "Inventory",
    icon: "inventory",
    items: [{ label: "Purchase Invoice", href: "/inventory/purchase-invoice" }],
  },
  {
    type: "group",
    label: "Sale",
    icon: "sale",
    items: [
      { label: "Digital Invoicing", href: "/sale/digital-invoicing" },
      { label: "FBR Bulk Submit", href: "/sale/fbr-bulk-submit" },
    ],
  },
  {
    type: "group",
    label: "Reports",
    icon: "reports",
    items: [
      { label: "Ledger Report", href: "/reports/ledger" },
      { label: "Party Ledger Report", href: "/reports/party-ledger" },
      { label: "Outstanding Report", href: "/reports/outstanding" },
      { label: "Sale Tax Report", href: "/reports/sale-tax" },
      { label: "Digital Invoicing Report", href: "/reports" },
    ],
  },
  {
    type: "group",
    label: "Roles & Users",
    icon: "users",
    adminOnly: true,
    items: [
      { label: "Users", href: "/users" },
      { label: "Create Account", href: "/signup" },
      { label: "Audit Log", href: "/audit" },
    ],
  },
  { type: "link", label: "Help Manual", href: "/help-manual", icon: "help" },
];

function flatten(nav) {
  const out = [];
  nav.forEach((n) => {
    if (n.type === "link") out.push(n);
    else n.items.forEach((i) => out.push({ ...i, parent: n.label }));
  });
  return out;
}

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [search, setSearch] = useState("");
  const [openGroups, setOpenGroups] = useState({});
  const [notifOpen, setNotifOpen] = useState(false);
  const [unread, setUnread] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    apiFetch("/api/auth/me")
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  useEffect(() => {
    const next = {};
    NAV.forEach((n) => {
      if (n.type === "group" && n.items.some((i) => pathname.startsWith(i.href))) {
        next[n.label] = true;
      }
    });
    setOpenGroups((prev) => ({ ...prev, ...next }));
    setSidebarOpen(false);
  }, [pathname]);

  const flatItems = useMemo(() => flatten(NAV), []);
  const searchResults = useMemo(() => {
    if (!search.trim()) return [];
    const q = search.toLowerCase();
    return flatItems.filter((i) => i.label.toLowerCase().includes(q)).slice(0, 8);
  }, [search, flatItems]);

  const handleLogout = async () => {
    await fetch(`${API_URL}/api/auth/logout`, { method: "POST", credentials: "include" });
    router.push("/login");
    router.refresh();
  };

  const toggleNotif = () => {
    setNotifOpen((v) => !v);
    setUnread(false);
  };

  const loginTime = user?.iat ? new Date(user.iat * 1000).toLocaleString("en-PK") : null;

  return (
    <div className="min-h-screen flex bg-[#F5F7FB] font-sans">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? "flex" : "hidden"
        } lg:flex w-64 shrink-0 bg-white border-r border-slate-200 flex-col no-print fixed lg:sticky top-0 left-0 z-40 h-screen`}
      >
        <div className="px-5 py-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white shrink-0 shadow-[0_4px_14px_rgba(79,70,229,0.35)]">
            <Icon name="doc" className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-[15px] font-semibold text-slate-900">Digital Invoicing</p>
            <p className="text-xs text-slate-500">Software</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-3 text-sm">
          {NAV.map((n) => {
            if (n.adminOnly && user?.role !== "admin") return null;

            if (n.type === "link") {
              const active = pathname === n.href;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg mb-0.5 font-medium transition ${
                    active ? "bg-indigo-50 text-indigo-600" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Icon name={n.icon} />
                  {n.label}
                </Link>
              );
            }

            const isOpen = !!openGroups[n.label];
            const groupActive = n.items.some((i) => pathname.startsWith(i.href));
            return (
              <div key={n.label} className="mb-0.5">
                <button
                  onClick={() => setOpenGroups((p) => ({ ...p, [n.label]: !p[n.label] }))}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg font-medium transition ${
                    groupActive ? "bg-indigo-50 text-indigo-600" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon name={n.icon} />
                    {n.label}
                  </span>
                  <Icon name="chevron" className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="mt-0.5 mb-1 ml-9 border-l border-slate-200 pl-3 space-y-0.5">
                    {n.items.map((item) => {
                      const active = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`block px-3 py-2 rounded-md transition ${
                            active
                              ? "bg-indigo-600 text-white font-medium shadow-[0_4px_12px_rgba(79,70,229,0.3)]"
                              : "text-slate-600 hover:text-indigo-600 hover:bg-slate-50"
                          }`}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 mt-2 rounded-lg font-medium text-rose-600 hover:bg-rose-50 transition"
          >
            <Icon name="logout" />
            Logout
          </button>
        </nav>

        <div className="px-5 py-3 border-t border-slate-200 text-[11px] text-slate-400">
          © {new Date().getFullYear()} Created by Soft Technix
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white/85 backdrop-blur border-b border-slate-200 flex items-center gap-3 md:gap-4 px-4 md:px-6 no-print sticky top-0 z-20">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="lg:hidden shrink-0 w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 transition"
            aria-label="Menu"
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>

          {/* Search: full width on small screens, grows on large screens */}
          <div className="relative flex-1 min-w-0 max-w-2xl">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <Icon name="search" className="h-4 w-4" />
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pages, setup, reports..."
              className="w-full text-sm bg-slate-100/80 border border-transparent rounded-full pl-10 pr-4 py-2.5 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-400 transition"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg z-30 overflow-hidden">
                {searchResults.map((r) => (
                  <Link
                    key={r.href}
                    href={r.href}
                    onClick={() => setSearch("")}
                    className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-600"
                  >
                    {r.parent ? `${r.parent} → ` : ""}
                    {r.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="ml-auto shrink-0 flex items-center gap-3 md:gap-4">
            <div className="relative">
              <button
                onClick={toggleNotif}
                className="relative w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 transition"
                title="Notifications"
                aria-label="Notifications"
              >
                <Icon name="bell" className="h-5 w-5" />
                {unread && <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />}
              </button>

              {notifOpen && user && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-lg z-30 text-sm p-4">
                  <p className="font-medium text-slate-900">Login successful</p>
                  <p className="text-slate-500 mt-1">{user.name}</p>
                  <p className="text-slate-500">{user.email}</p>
                  <p className="text-slate-500 capitalize">Role: {user.role}</p>
                  {loginTime && <p className="text-slate-400 mt-2 text-xs">Signed in: {loginTime}</p>}
                </div>
              )}
            </div>

            {user && (
              <div className="flex items-center gap-3 text-sm">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center text-sm font-semibold shadow-[0_2px_8px_rgba(79,70,229,0.35)]">
                  {user.name?.[0]?.toUpperCase() || "?"}
                </div>
                <div className="hidden sm:block leading-tight">
                  <p className="font-medium text-slate-900">{user.name}</p>
                  <p className="text-[11px] text-slate-400 capitalize">{user.role}</p>
                </div>
                <Icon name="chevron" className="h-4 w-4 text-slate-400" />
              </div>
            )}

            <button
              onClick={handleLogout}
              className="shrink-0 inline-flex items-center gap-2 rounded-lg px-2.5 md:px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 transition"
              title="Logout"
              aria-label="Logout"
            >
              <Icon name="logout" className="h-5 w-5" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}