"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type NavKey =
  | "dashboard"
  | "projects"
  | "create"
  | "publish"
  | "templates"
  | "settings";

const NAV: Array<{ key: NavKey; label: string; href: string }> = [
  { key: "dashboard", label: "Dashboard", href: "/dashboard" },
  { key: "projects", label: "Projects", href: "/dashboard?nav=projects" },
  { key: "create", label: "Create Project", href: "/dashboard?nav=create" },
  { key: "publish", label: "Publish Jobs", href: "/publish" },
  { key: "templates", label: "Templates", href: "/templates" },
  { key: "settings", label: "Settings", href: "/settings" },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function AppShell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [email, setEmail] = useState<string>("");

  useEffect(() => {
    let mounted = true;

    (async () => {
      const { data } = await supabase.auth.getUser();
      const e = data?.user?.email ?? "";
      if (mounted) setEmail(e);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const activeKey: NavKey | null = useMemo(() => {
    if (!pathname) return null;
    if (pathname.startsWith("/dashboard")) {
      const nav = searchParams?.get("nav");
      if (
        nav &&
        ["dashboard", "projects", "create", "publish", "templates", "settings"].includes(nav)
      ) {
        return nav as NavKey;
      }
      return "dashboard";
    }
    if (pathname.startsWith("/projects")) return "projects";
    if (pathname.startsWith("/create")) return "create";
    if (pathname.startsWith("/publish")) return "publish";
    if (pathname.startsWith("/templates")) return "templates";
    if (pathname.startsWith("/settings")) return "settings";
    return null;
  }, [pathname, searchParams]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen w-full bg-[#070A12] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(99,102,241,0.22),transparent_55%),radial-gradient(circle_at_85%_75%,rgba(168,85,247,0.18),transparent_55%)]" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-[1600px] gap-8 px-6 py-6">
        <aside className="w-[260px] shrink-0">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)]">
            <div className="flex items-center gap-3 pb-4">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-sm font-semibold">
                S
              </div>
              <div className="leading-tight">
                <div className="text-sm font-semibold">SEO Tool</div>
                <div className="text-xs text-white/50">Internal Builder</div>
              </div>
            </div>

            <nav className="space-y-1">
              {NAV.map((item) => {
                const active = item.key === activeKey;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={cn(
                      "block rounded-xl px-3 py-2 text-sm transition",
                      active
                        ? "bg-white/10 text-white"
                        : "text-white/70 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <div className="text-xs text-white/50">Signed in as</div>
              <div className="mt-1 truncate text-sm font-semibold">{email || "—"}</div>

              <button
                onClick={handleSignOut}
                className="mt-3 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80 hover:bg-white/10"
              >
                Sign out
              </button>
            </div>
          </div>
        </aside>

        <main className="flex-1">
          {(title || subtitle) && (
            <div className="mb-6">
              {title && <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>}
              {subtitle && <p className="mt-2 text-sm text-white/60">{subtitle}</p>}
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}