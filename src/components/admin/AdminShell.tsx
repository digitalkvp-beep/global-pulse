"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ExternalLink,
  FilePlus2,
  Layers,
  LayoutDashboard,
  LogOut,
  Newspaper,
  Settings,
  Workflow,
} from "lucide-react";

interface AdminShellProps {
  userEmail: string;
  authMode: "firebase" | "demo";
  children: React.ReactNode;
}

export function AdminShell({
  userEmail,
  authMode,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    router.push("/admin/login");
    router.refresh();
  }

  const navItems = [
    {
      href: "/admin",
      label: "Dashboard & Queue",
      icon: LayoutDashboard,
      active: pathname === "/admin",
    },
    {
      href: "/admin/web-stories",
      label: "Web Stories",
      icon: Layers,
      active: pathname === "/admin/web-stories",
    },
    {
      href: "/admin/analytics",
      label: "Analytics & Live",
      icon: BarChart3,
      active: pathname === "/admin/analytics",
    },
    {
      href: "/admin/workflow",
      label: "Automation Workflow",
      icon: Workflow,
      active: pathname === "/admin/workflow",
    },
    {
      href: "/admin/editor/new",
      label: "Add New Post",
      icon: FilePlus2,
      active: pathname === "/admin/editor/new",
    },
    {
      href: "/admin/settings",
      label: "Feeds & Automation",
      icon: Settings,
      active: pathname === "/admin/settings",
    },
  ];

  return (
    <div className="min-h-screen flex bg-stone-100 text-stone-900">
      {/* WordPress-style dark sidebar */}
      <aside className="w-60 bg-[#1d2327] text-stone-300 flex flex-col shrink-0">
        <div className="px-5 py-4 border-b border-stone-800 flex items-center gap-2.5">
          <Newspaper className="w-5 h-5 text-red-500" />
          <div>
            <div className="font-serif text-lg font-bold text-white leading-none">
              Global Pulse
            </div>
            <span className="text-[10px] uppercase tracking-widest text-stone-400">
              Newsroom CMS
            </span>
          </div>
        </div>

        <nav className="flex-1 py-4 space-y-1 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  item.active
                    ? "bg-red-700 text-white"
                    : "text-stone-300 hover:bg-stone-800 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}

          <div className="pt-4 mt-4 border-t border-stone-800">
            <Link
              href="/"
              target="_blank"
              className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-stone-400 hover:bg-stone-800 hover:text-white transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              View Live Site
            </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-stone-800 text-xs">
          <div className="text-stone-400 truncate" title={userEmail}>
            {userEmail}
          </div>
          <div className="mt-1 inline-block px-2 py-0.5 rounded bg-stone-800 text-[10px] uppercase tracking-wider text-stone-300">
            {authMode === "firebase" ? "Firebase Auth" : "Passcode Auth"}
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-stone-200 px-6 py-3 flex items-center justify-between">
          <div className="text-xs text-stone-500">
            Editorial Workflow:{" "}
            <span className="font-medium text-stone-800">
              AI Drafts → Human Review → Published
            </span>
          </div>
          <Link
            href="/admin/editor/new"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-md transition-colors"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New Article
          </Link>
        </header>
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
