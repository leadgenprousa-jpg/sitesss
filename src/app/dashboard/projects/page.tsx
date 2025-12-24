"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type Project = {
  id: string;
  name: string;
  niche: string | null;
  primary_state: string | null;
  status: string | null;
  created_at: string;
  domain?: string | null;
};

function normalizeDomain(input: string) {
  const raw = (input || "").trim();
  if (!raw) return "";
  return raw
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .trim()
    .toLowerCase();
}

export default function ProjectsPage() {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [tab, setTab] = useState<"details" | "targeting" | "pages" | "publish" | "analytics">(
    "details"
  );

  const selected = useMemo(
    () => projects.find((p) => p.id === selectedId) ?? null,
    [projects, selectedId]
  );

  // Details form
  const [name, setName] = useState("");
  const [niche, setNiche] = useState("");
  const [primaryState, setPrimaryState] = useState("");
  const [status, setStatus] = useState("draft");
  const [domain, setDomain] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function loadProjects() {
    setLoading(true);
    setErr(null);

    const { data, error } = await supabase
      .from("projects")
      .select("id,name,niche,primary_state,status,created_at,domain")
      .order("created_at", { ascending: false });

    if (error) {
      setErr(error.message);
      setProjects([]);
      setLoading(false);
      return;
    }

    const list = (data ?? []) as Project[];
    setProjects(list);

    if (!selectedId && list.length > 0) {
      setSelectedId(list[0].id);
      setTab("details");
    }

    setLoading(false);
  }

  useEffect(() => {
    loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selected) return;
    setName(selected.name ?? "");
    setNiche(selected.niche ?? "");
    setPrimaryState(selected.primary_state ?? "");
    setStatus(selected.status ?? "draft");
    setDomain(selected.domain ?? "");
  }, [selectedId]); // when selection changes

  function onSelectProject(id: string) {
    setSelectedId(id);
    setTab("details");
    setErr(null);
    setSavedMsg(null);
  }

  async function onSaveDetails() {
    if (!selectedId) return;
    setErr(null);
    setSavedMsg(null);

    if (!name.trim()) {
      setErr("Project name is required.");
      return;
    }

    setSaving(true);

    const payload: any = {
      name: name.trim(),
      niche: niche.trim() || null,
      primary_state: primaryState.trim().toUpperCase() || null,
      status: status || "draft",
      domain: normalizeDomain(domain) || null,
    };

    const { error } = await supabase.from("projects").update(payload).eq("id", selectedId);

    setSaving(false);

    if (error) {
      setErr(error.message);
      return;
    }

    setSavedMsg("Saved.");
    setTimeout(() => setSavedMsg(null), 1400);
    await loadProjects();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl md:text-5xl font-semibold text-white tracking-tight">
            Projects
          </h1>
          <p className="text-white/60 mt-2 text-sm">
            Click a project to open details. Everything stays in one UI.
          </p>
        </div>

        <Link
          href="/dashboard/create-project"
          className="rounded-2xl px-4 py-2 bg-indigo-500/80 hover:bg-indigo-500 text-white border border-white/10 transition"
        >
          + Create Project
        </Link>
      </div>

      {loading ? (
        <div className="text-white/70">Loading…</div>
      ) : err ? (
        <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-red-200">
          {err}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5">
          {/* Left list */}
          <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-4 shadow-[0_18px_80px_rgba(0,0,0,0.35)]">
            {projects.length === 0 ? (
              <div className="text-white/70 p-3">No projects yet.</div>
            ) : (
              <div className="space-y-3">
                {projects.map((p) => {
                  const active = p.id === selectedId;
                  return (
                    <button
                      key={p.id}
                      onClick={() => onSelectProject(p.id)}
                      className={[
                        "w-full text-left rounded-3xl border p-4 transition",
                        active
                          ? "bg-white/12 border-white/20"
                          : "bg-black/20 border-white/10 hover:bg-black/30 hover:border-white/15",
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-white font-semibold text-lg truncate">{p.name}</div>
                        <span className="text-[11px] rounded-lg px-2 py-1 border border-white/10 bg-white/5 text-white/70 capitalize">
                          {p.status ?? "draft"}
                        </span>
                      </div>

                      <div className="text-white/60 text-sm mt-1 truncate">
                        {(p.niche ?? "—") + " • " + (p.primary_state ?? "—")}
                      </div>

                      <div className="text-white/35 text-xs mt-2">
                        {new Date(p.created_at).toLocaleDateString()}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right panel */}
          <div className="space-y-4">
            {!selected ? (
              <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 text-white/70">
                Select a project to view details.
              </div>
            ) : (
              <>
                {/* Tabs */}
                <div className="flex gap-2 flex-wrap">
                  {[
                    ["details", "Details"],
                    ["targeting", "Targeting"],
                    ["pages", "Pages"],
                    ["publish", "Publish Jobs"],
                    ["analytics", "Analytics"],
                  ].map(([k, label]) => {
                    const active = tab === (k as any);
                    return (
                      <button
                        key={k}
                        onClick={() => setTab(k as any)}
                        className={[
                          "rounded-2xl px-4 py-2 border transition text-sm",
                          active
                            ? "bg-white/12 border-white/20 text-white"
                            : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:border-white/15",
                        ].join(" ")}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Content card */}
                <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 shadow-[0_18px_80px_rgba(0,0,0,0.35)]">
                  {tab === "details" && (
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="text-white font-semibold text-lg">Project details</div>
                          <div className="text-white/60 text-sm mt-1">
                            This is the default view when you click a project.
                          </div>
                        </div>

                        <button
                          onClick={onSaveDetails}
                          disabled={saving}
                          className="rounded-2xl px-4 py-2 bg-indigo-500/80 hover:bg-indigo-500 text-white border border-white/10 transition disabled:opacity-60"
                        >
                          {saving ? "Saving…" : "Save"}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm text-white/70">Name</label>
                          <input
                            className="mt-1 w-full rounded-2xl bg-black/30 border border-white/10 px-4 py-2.5 text-white outline-none"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                          />
                        </div>

                        <div>
                          <label className="text-sm text-white/70">Niche</label>
                          <input
                            className="mt-1 w-full rounded-2xl bg-black/30 border border-white/10 px-4 py-2.5 text-white outline-none"
                            value={niche}
                            onChange={(e) => setNiche(e.target.value)}
                            placeholder="plumbing"
                          />
                        </div>

                        <div>
                          <label className="text-sm text-white/70">Primary state</label>
                          <input
                            className="mt-1 w-full rounded-2xl bg-black/30 border border-white/10 px-4 py-2.5 text-white outline-none"
                            value={primaryState}
                            onChange={(e) => setPrimaryState(e.target.value)}
                            placeholder="NV"
                          />
                        </div>

                        <div>
                          <label className="text-sm text-white/70">Domain</label>
                          <input
                            className="mt-1 w-full rounded-2xl bg-black/30 border border-white/10 px-4 py-2.5 text-white outline-none"
                            value={domain}
                            onChange={(e) => setDomain(e.target.value)}
                            placeholder="example.com"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="text-sm text-white/70">Status</label>
                          <select
                            className="mt-1 w-full rounded-2xl bg-black/30 border border-white/10 px-4 py-2.5 text-white outline-none"
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                          >
                            <option value="draft">draft</option>
                            <option value="active">active</option>
                            <option value="paused">paused</option>
                            <option value="archived">archived</option>
                          </select>
                        </div>
                      </div>

                      {savedMsg && (
                        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-emerald-200 text-sm">
                          {savedMsg}
                        </div>
                      )}
                      {err && (
                        <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-3 text-red-200 text-sm">
                          {err}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                          <div className="text-white/50 text-xs">Estimated pages</div>
                          <div className="text-white text-3xl mt-2">—</div>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                          <div className="text-white/50 text-xs">Domain</div>
                          <div className="text-white text-sm mt-2 break-all">
                            {normalizeDomain(domain) || "—"}
                          </div>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                          <div className="text-white/50 text-xs">Status</div>
                          <div className="text-white text-3xl mt-2 capitalize">{status}</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {tab !== "details" && (
                    <div className="text-white/70">
                      <div className="text-white font-semibold text-lg capitalize">{tab}</div>
                      <div className="text-white/60 text-sm mt-2">
                        This section is next. We’ll wire it cleanly inside this same workspace.
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
