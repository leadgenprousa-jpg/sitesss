"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Project = {
  id: string;
  name: string;
  niche: string | null;
  primary_state: string | null;
  status: string | null;
  created_at: string;
  domain?: string | null;
  phone?: string | null;
  logo?: string | null;
};

type LocationRow = {
  id: string;
  label: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  is_enabled: boolean;
};

type ServiceRow = {
  id: string;
  service_name: string;
  slug: string | null;
  is_enabled: boolean;
};

type PageRow = {
  id: string;
  url_path: string;
  title: string | null;
  status: string;
  created_at: string;
};

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

export default function DashboardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nav = searchParams?.get("nav") ?? "dashboard";
  const selectParam = searchParams?.get("select") ?? null;

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    "details" | "targeting" | "pages" | "publish" | "analytics"
  >("details");

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const [editName, setEditName] = useState("");
  const [editNiche, setEditNiche] = useState("");
  const [editPrimaryState, setEditPrimaryState] = useState("");
  const [editStatus, setEditStatus] = useState("draft");
  const [editDomain, setEditDomain] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [locations, setLocations] = useState<LocationRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);

  const [newCity, setNewCity] = useState("");
  const [newState, setNewState] = useState("");
  const [bulkLocations, setBulkLocations] = useState("");

  const [newService, setNewService] = useState("");
  const [bulkServices, setBulkServices] = useState("");

  const [pages, setPages] = useState<PageRow[]>([]);
  const [pagesLoading, setPagesLoading] = useState(false);

  const approxPages = useMemo(() => {
    const enabledLoc = locations.filter((l) => l.is_enabled).length;
    const enabledSvc = services.filter((s) => s.is_enabled).length;
    return enabledLoc * enabledSvc;
  }, [locations, services]);

  // Create tab state
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [phone, setPhone] = useState("");
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // overview stats
  const [pagesCount, setPagesCount] = useState<number | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  function normalizeDomain(input: string) {
    const raw = input.trim();
    if (!raw) return "";
    return raw
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .replace(/\/.*$/, "")
      .trim()
      .toLowerCase();
  }

  async function loadProjects() {
    setLoading(true);
    setErr(null);

    const { data, error } = await supabase
      .from("projects")
      .select("id,name,niche,primary_state,status,created_at,domain,phone,logo")
      .order("created_at", { ascending: false });

    if (error) {
      setErr(error.message);
      setProjects([]);
      setLoading(false);
      return;
    }

    const list = (data ?? []) as Project[];
    setProjects(list);
    setLoading(false);
  }

  async function loadTargeting(projectId: string) {
    setErr(null);

    const [{ data: locs, error: lErr }, { data: svcs, error: sErr }] = await Promise.all([
      supabase
        .from("project_locations")
        .select("id,label,city,state,zip,is_enabled")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false }),
      supabase
        .from("project_services")
        .select("id,service_name,slug,is_enabled")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false }),
    ]);

    if (lErr) setErr(lErr.message);
    if (sErr) setErr(sErr.message);

    setLocations((locs ?? []) as LocationRow[]);
    setServices((svcs ?? []) as ServiceRow[]);
  }

  async function loadPages(projectId: string) {
    setPagesLoading(true);
    setErr(null);

    const { data, error } = await supabase
      .from("pages")
      .select("id,url_path,title,status,created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(1000);

    if (error) {
      setErr(error.message);
      setPages([]);
    } else {
      setPages((data ?? []) as PageRow[]);
    }

    setPagesLoading(false);
  }

  useEffect(() => {
    loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (projects.length === 0) return;

    if (selectParam) {
      const found = projects.find((p) => p.id === selectParam);
      if (found) {
        setSelectedProjectId(selectParam);
        setActiveTab("details");
        return;
      }
    }

    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id);
      setActiveTab("details");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, selectParam]);

  useEffect(() => {
    if (nav === "projects") return;
    let mounted = true;
    setStatsLoading(true);
    (async () => {
      const { count, error } = await supabase
        .from("pages")
        .select("*", { head: true, count: "exact" });
      if (!mounted) return;
      if (!error) {
        setPagesCount(typeof count === "number" ? count : null);
      }
      setStatsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [nav]);

  useEffect(() => {
    if (!selectedProject) return;

    setEditName(selectedProject.name ?? "");
    setEditNiche(selectedProject.niche ?? "");
    setEditPrimaryState(selectedProject.primary_state ?? "");
    setEditStatus(selectedProject.status ?? "draft");
    setEditDomain(selectedProject.domain ?? "");

    loadTargeting(selectedProject.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProjectId]);

  useEffect(() => {
    if (!selectedProjectId) return;
    if (activeTab === "pages") loadPages(selectedProjectId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  function onSelectProject(id: string) {
    setSelectedProjectId(id);
    setActiveTab("details");
    router.push(`/dashboard?nav=projects&select=${id}`);
  }

  async function saveProjectDetails() {
    if (!selectedProjectId) return;
    setErr(null);
    setSavedMsg(null);

    if (!editName.trim()) {
      setErr("Project name is required.");
      return;
    }

    setSaving(true);

    const payload: any = {
      name: editName.trim(),
      niche: editNiche.trim() || null,
      primary_state: editPrimaryState.trim().toUpperCase() || null,
      status: editStatus || "draft",
    };

    const domainClean = normalizeDomain(editDomain);
    if (domainClean) payload.domain = domainClean;
    else payload.domain = null;

    const { error } = await supabase.from("projects").update(payload).eq("id", selectedProjectId);

    setSaving(false);

    if (error) {
      setErr(error.message);
      return;
    }

    setSavedMsg("Saved.");
    setTimeout(() => setSavedMsg(null), 1500);
    await loadProjects();
  }

  async function addLocationSingle() {
    if (!selectedProjectId) return;
    setErr(null);
    if (!newCity.trim() || !newState.trim()) return;

    const city = newCity.trim();
    const state = newState.trim().toUpperCase();

    const { error } = await supabase.from("project_locations").insert({
      project_id: selectedProjectId,
      city,
      state,
      label: `${city}, ${state}`,
      is_enabled: true,
    });

    if (error) return setErr(error.message);

    setNewCity("");
    setNewState("");
    loadTargeting(selectedProjectId);
  }

  async function addLocationBulk() {
    if (!selectedProjectId) return;
    setErr(null);

    const lines = bulkLocations
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const rows = lines.map((line) => {
      let city = line;
      let state = "";

      if (line.includes(",")) {
        const [c, s] = line.split(",").map((x) => x.trim());
        city = c;
        state = (s || "").toUpperCase();
      } else {
        const parts = line.split(" ");
        state = (parts.pop() || "").toUpperCase();
        city = parts.join(" ");
      }

      return {
        project_id: selectedProjectId,
        city,
        state,
        label: `${city}, ${state}`,
        is_enabled: true,
      };
    });

    const { error } = await supabase.from("project_locations").insert(rows);
    if (error) return setErr(error.message);

    setBulkLocations("");
    loadTargeting(selectedProjectId);
  }

  async function toggleLocation(id: string, nextEnabled: boolean) {
    if (!selectedProjectId) return;
    setErr(null);

    const { error } = await supabase
      .from("project_locations")
      .update({ is_enabled: nextEnabled })
      .eq("id", id);

    if (error) return setErr(error.message);
    loadTargeting(selectedProjectId);
  }

  async function addServiceSingle() {
    if (!selectedProjectId) return;
    setErr(null);
    if (!newService.trim()) return;

    const name = newService.trim();

    const { error } = await supabase.from("project_services").insert({
      project_id: selectedProjectId,
      service_name: name,
      slug: slugify(name),
      is_enabled: true,
    });

    if (error) return setErr(error.message);

    setNewService("");
    loadTargeting(selectedProjectId);
  }

  async function addServiceBulk() {
    if (!selectedProjectId) return;
    setErr(null);

    const lines = bulkServices
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const rows = lines.map((service_name) => ({
      project_id: selectedProjectId,
      service_name,
      slug: slugify(service_name),
      is_enabled: true,
    }));

    const { error } = await supabase.from("project_services").insert(rows);
    if (error) return setErr(error.message);

    setBulkServices("");
    loadTargeting(selectedProjectId);
  }

  async function toggleService(id: string, nextEnabled: boolean) {
    if (!selectedProjectId) return;
    setErr(null);

    const { error } = await supabase
      .from("project_services")
      .update({ is_enabled: nextEnabled })
      .eq("id", id);

    if (error) return setErr(error.message);
    loadTargeting(selectedProjectId);
  }

  async function generatePages() {
    if (!selectedProjectId) return;
    setErr(null);

    const [{ data: locs, error: lErr }, { data: svcs, error: sErr }] = await Promise.all([
      supabase
        .from("project_locations")
        .select("id,city,state")
        .eq("project_id", selectedProjectId)
        .eq("is_enabled", true),
      supabase
        .from("project_services")
        .select("id,service_name,slug")
        .eq("project_id", selectedProjectId)
        .eq("is_enabled", true),
    ]);

    if (lErr) return setErr(lErr.message);
    if (sErr) return setErr(sErr.message);

    const enabledLocations = (locs ?? []) as any[];
    const enabledServices = (svcs ?? []) as any[];

    if (enabledLocations.length === 0) return setErr("No enabled locations.");
    if (enabledServices.length === 0) return setErr("No enabled services.");

    const rows: any[] = [];

    for (const l of enabledLocations) {
      for (const s of enabledServices) {
        const city = (l.city || "").trim();
        const state = (l.state || "").trim().toUpperCase();
        const service = (s.service_name || "").trim();
        const serviceSlug = (s.slug || slugify(service)).trim();

        const citySlug = slugify(`${city}-${state}`);
        const url_path = `/${citySlug}/${serviceSlug}`;

        rows.push({
          project_id: selectedProjectId,
          project_location_id: l.id,
          project_service_id: s.id,
          page_type: "city_service",
          url_path,
          title: `${service} in ${city}, ${state}`,
          h1: `${service} in ${city}, ${state}`,
          meta_description: `Need ${service.toLowerCase()} in ${city}, ${state}? Fast help, fair pricing, and trusted service. Call now to get started.`,
          status: "draft",
        });
      }
    }

    const { error } = await supabase
      .from("pages")
      .upsert(rows, { onConflict: "project_id,url_path" });

    if (error) return setErr(error.message);

    await loadPages(selectedProjectId);
  }

  // Create-tab helpers
  function generateLogoFromName(name: string) {
    const initials = (name || "")
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "S";
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><rect width='100%' height='100%' fill='#4F46E5'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' font-family='Segoe UI, Roboto, Arial' font-size='96' fill='white'>${initials}</text></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  // Attempt insert with retry that strips missing optional columns reported by the DB
  async function attemptInsertWithStrip(payload: Record<string, any>) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await supabase.from("projects").insert(payload).select("id").single();
      if (!res.error) return res;
      const msg = (res.error.message || "").toLowerCase();

      // detect missing column pattern (common Postgres messages)
      const m = msg.match(/column\s+(?:(?:"?projects"?\.)?"?([a-z0-9_]+)"?)\s+does not exist/);
      if (!m) return res; // not a missing-column error -> bail

      const col = m[1];
      // remove the offending key and retry
      if (col && payload.hasOwnProperty(col)) {
        delete payload[col];
        continue;
      }
      return res;
    }
    // final try
    return await supabase.from("projects").insert(payload).select("id").single();
  }

  async function handleCreateNext() {
    setErr(null);
    if (!companyName.trim()) return setErr("Company name is required.");
    setCreating(true);

    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr) {
      setCreating(false);
      return setErr(userErr.message);
    }

    const userId = userRes?.user?.id;
    if (!userId) {
      setCreating(false);
      return setErr("Not signed in.");
    }

    const payload: any = {
      user_id: userId,
      name: companyName.trim(),
      niche: null,
      primary_state: null,
      status: "draft",
      domain: website ? website.trim() : null,
      phone: phone ? phone.trim() : null,
      logo: logoDataUrl ?? null,
    };

    const res = await attemptInsertWithStrip({ ...payload });

    setCreating(false);
    if (res.error) return setErr(res.error.message);

    const newId = (res.data as any)?.id;
    if (newId) router.push(`/dashboard?nav=projects&select=${newId}`);
    else router.push(`/dashboard?nav=projects`);
  }

  // RENDER
  if (nav === "create") {
    return (
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-4xl font-semibold text-white">Create Project</h1>
          <p className="text-white/60 mt-1">Enter company details and continue to targeting.</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4">
          <div>
            <label className="text-sm text-white/70">Company name</label>
            <input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
              placeholder="e.g., Smith Plumbing"
            />
          </div>

          <div>
            <label className="text-sm text-white/70">Website (optional)</label>
            <input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
              placeholder="example.com"
            />
          </div>

          <div>
            <label className="text-sm text-white/70">Phone number (optional)</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
              placeholder="(555) 555-5555"
            />
          </div>

          <div>
            <label className="text-sm text-white/70">Logo</label>
            <div className="mt-2 flex items-center gap-3">
              <button
                onClick={() => setLogoDataUrl(generateLogoFromName(companyName))}
                className="rounded-xl px-3 py-2 bg-white/10 hover:bg-white/15 text-white border border-white/10"
              >
                Generate logo
              </button>
              {logoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoDataUrl} alt="logo" className="h-12 w-12 rounded-md" />
              ) : (
                <div className="h-12 w-12 rounded-md bg-white/5" />
              )}
            </div>
          </div>

          {err && <div className="text-red-300 text-sm">{err}</div>}

          <div className="flex gap-2">
            <button
              onClick={handleCreateNext}
              disabled={creating}
              className="rounded-xl px-4 py-2 bg-indigo-500/80 hover:bg-indigo-500 text-white border border-white/10 disabled:opacity-60"
            >
              {creating ? "Creating…" : "Next"}
            </button>

            <Link
              href="/dashboard"
              className="ml-2 rounded-xl px-4 py-2 border border-white/10 text-white/70 hover:bg-white/5"
            >
              Cancel
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (nav === "projects") {
    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-4xl font-semibold text-white">Projects</h1>
            <p className="text-white/60 mt-1">Click a project to open Details. Everything stays in one UI.</p>
          </div>

          <Link
            href="/dashboard?nav=create"
            className="rounded-xl px-4 py-2 bg-indigo-500/80 hover:bg-indigo-500 text-white border border-white/10"
          >
            + Create Project
          </Link>
        </div>

        {loading ? (
          <div className="text-white/70">Loading…</div>
        ) : err ? (
          <div className="text-red-300">{err}</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-1 rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
              {projects.length === 0 ? (
                <div className="text-white/70">No projects yet.</div>
              ) : (
                projects.map((p) => {
                  const active = p.id === selectedProjectId;
                  return (
                    <button
                      key={p.id}
                      onClick={() => onSelectProject(p.id)}
                      className={`w-full text-left rounded-2xl border border-white/10 p-4 transition ${
                        active ? "bg-white/15" : "bg-black/20 hover:bg-black/30"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-white font-semibold text-lg">{p.name}</div>
                        <span className="text-xs rounded-lg px-2 py-1 border border-white/10 bg-white/5 text-white/70 capitalize">
                          {p.status ?? "draft"}
                        </span>
                      </div>
                      <div className="text-sm text-white/60 mt-1">
                        {(p.niche ?? "—") + " • " + (p.primary_state ?? "—")}
                      </div>
                      <div className="text-xs text-white/40 mt-2">
                        {new Date(p.created_at).toLocaleDateString()}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-2 space-y-4">
              {!selectedProject ? (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-white/70">
                  Select a project to view details.
                </div>
              ) : (
                <>
                  <div className="flex gap-2 flex-wrap">
                    {[
                      ["details", "Details"],
                      ["targeting", "Targeting"],
                      ["pages", "Pages"],
                      ["publish", "Publish Jobs"],
                      ["analytics", "Analytics"],
                    ].map(([key, label]) => (
                      <button
                        key={key}
                        onClick={() => setActiveTab(key as any)}
                        className={`rounded-xl px-3 py-2 border border-white/10 ${
                          activeTab === key
                            ? "bg-white/15 text-white"
                            : "bg-white/5 text-white/70 hover:bg-white/10"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {activeTab === "details" && (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-white font-semibold">Project details</div>
                          <div className="text-white/60 text-sm">This is the default view when clicking a project.</div>
                        </div>
                        <button
                          onClick={saveProjectDetails}
                          disabled={saving}
                          className="rounded-xl px-4 py-2 bg-indigo-500/80 hover:bg-indigo-500 text-white border border-white/10 disabled:opacity-60"
                        >
                          {saving ? "Saving…" : "Save"}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="text-sm text-white/70">Name</label>
                          <input
                            className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                          />
                        </div>

                        <div>
                          <label className="text-sm text-white/70">Niche</label>
                          <input
                            className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                            value={editNiche}
                            onChange={(e) => setEditNiche(e.target.value)}
                            placeholder="plumbing"
                          />
                        </div>

                        <div>
                          <label className="text-sm text-white/70">Primary state</label>
                          <input
                            className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                            value={editPrimaryState}
                            onChange={(e) => setEditPrimaryState(e.target.value)}
                            placeholder="NV"
                          />
                        </div>

                        <div>
                          <label className="text-sm text-white/70">Domain (optional)</label>
                          <input
                            className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                            value={editDomain}
                            onChange={(e) => setEditDomain(e.target.value)}
                            placeholder="example.com"
                          />
                          <div className="text-xs text-white/40 mt-1">
                            If you haven’t added a domain column yet, saving will error.
                          </div>
                        </div>

                        <div>
                          <label className="text-sm text-white/70">Status</label>
                          <select
                            className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value)}
                          >
                            <option value="draft">draft</option>
                            <option value="active">active</option>
                            <option value="paused">paused</option>
                            <option value="archived">archived</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                          <div className="text-white/60 text-xs">Enabled locations</div>
                          <div className="text-white text-2xl">{locations.filter((l) => l.is_enabled).length}</div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                          <div className="text-white/60 text-xs">Enabled services</div>
                          <div className="text-white text-2xl">{services.filter((s) => s.is_enabled).length}</div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                          <div className="text-white/60 text-xs">Estimated pages</div>
                          <div className="text-white text-2xl">{approxPages}</div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                          <div className="text-white/60 text-xs">Domain</div>
                          <div className="text-white text-sm mt-1 break-all">{normalizeDomain(editDomain) || "—"}</div>
                        </div>
                      </div>

                      {savedMsg && <div className="text-emerald-200 text-sm">{savedMsg}</div>}
                    </div>
                  )}

                  {activeTab === "targeting" && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-white/5 p-5">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-white font-semibold">Locations</div>
                            <div className="text-white/60 text-sm">Add cities you want to rank in.</div>
                          </div>
                          <div className="text-white/60 text-sm">Enabled: {locations.filter((l) => l.is_enabled).length}</div>
                        </div>

                        <div className="mt-4 flex gap-2">
                          <input
                            className="flex-1 rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                            placeholder="City"
                            value={newCity}
                            onChange={(e) => setNewCity(e.target.value)}
                          />
                          <input
                            className="w-28 rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                            placeholder="ST"
                            value={newState}
                            onChange={(e) => setNewState(e.target.value)}
                          />
                          <button
                            onClick={addLocationSingle}
                            className="rounded-xl px-3 py-2 bg-white/10 hover:bg-white/15 text-white border border-white/10"
                          >
                            Add
                          </button>
                        </div>

                        <div className="mt-3">
                          <textarea
                            className="w-full min-h-[90px] rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                            placeholder={`Bulk add (one per line)\nLos Angeles, CA\nSan Diego, CA\nAustin, TX`}
                            value={bulkLocations}
                            onChange={(e) => setBulkLocations(e.target.value)}
                          />
                          <button
                            onClick={addLocationBulk}
                            className="mt-2 rounded-xl px-3 py-2 bg-white/10 hover:bg-white/15 text-white border border-white/10"
                          >
                            Bulk add
                          </button>
                        </div>

                        <div className="mt-4 space-y-2">
                          {locations.length === 0 ? (
                            <div className="text-white/60 text-sm">No locations yet.</div>
                          ) : (
                            locations.map((l) => (
                              <div
                                key={l.id}
                                className="flex items-center justify-between rounded-xl border border-white/10 bg-black/20 px-3 py-2"
                              >
                                <div className="text-white">
                                  {l.label ?? `${l.city ?? "—"}, ${l.state ?? "—"}`}
                                  {l.zip ? <span className="text-white/50 text-sm"> • {l.zip}</span> : null}
                                </div>

                                <button
                                  onClick={() => toggleLocation(l.id, !l.is_enabled)}
                                  className={`text-xs rounded-lg px-2 py-1 border border-white/10 ${
                                    l.is_enabled ? "bg-emerald-500/20 text-emerald-200" : "bg-white/5 text-white/60"
                                  }`}
                                >
                                  {l.is_enabled ? "Enabled" : "Disabled"}
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4">
                        <div>
                          <div className="text-white font-semibold">Services</div>
                          <div className="text-white/60 text-sm">What you offer in each city.</div>
                        </div>

                        <div className="flex gap-2">
                          <input
                            className="flex-1 rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                            placeholder="e.g., Water Heater Repair"
                            value={newService}
                            onChange={(e) => setNewService(e.target.value)}
                          />
                          <button
                            onClick={addServiceSingle}
                            className="rounded-xl px-3 py-2 bg-white/10 hover:bg-white/15 text-white border border-white/10"
                          >
                            Add
                          </button>
                        </div>

                        <textarea
                          className="w-full min-h-[90px] rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                          placeholder={`Bulk add (one per line)\nWater Heater Repair\nDrain Cleaning\nEmergency Plumbing`}
                          value={bulkServices}
                          onChange={(e) => setBulkServices(e.target.value)}
                        />

                        <button
                          onClick={addServiceBulk}
                          className="rounded-xl px-3 py-2 bg-white/10 hover:bg-white/15 text-white border border-white/10"
                        >
                          Bulk add
                        </button>

                        <div className="space-y-2">
                          {services.length === 0 ? (
                            <div className="text-white/60 text-sm">No services yet.</div>
                          ) : (
                            services.map((s) => (
                              <div
                                key={s.id}
                                className="flex items-center justify-between rounded-xl border border-white/10 bg-black/20 px-3 py-2"
                              >
                                <div className="text-white">
                                  {s.service_name}
                                  {s.slug ? <span className="text-white/50 text-sm"> • {s.slug}</span> : null}
                                </div>

                                <button
                                  onClick={() => toggleService(s.id, !s.is_enabled)}
                                  className={`text-xs rounded-lg px-2 py-1 border border-white/10 ${
                                    s.is_enabled ? "bg-emerald-500/20 text-emerald-200" : "bg-white/5 text-white/60"
                                  }`}
                                >
                                  {s.is_enabled ? "Enabled" : "Disabled"}
                                </button>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                          <div className="text-white/60 text-xs">Estimated pages</div>
                          <div className="text-white text-2xl">{approxPages}</div>
                          <div className="mt-2 flex gap-2">
                            <button
                              onClick={generatePages}
                              className="rounded-xl px-3 py-2 bg-white/10 hover:bg-white/15 text-white border border-white/10"
                            >
                              Generate pages
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === "pages" && (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-white font-semibold">Pages</div>
                          <div className="text-white/60 text-sm">All pages generated for this project.</div>
                        </div>
                        <div className="text-white/60 text-sm">{pagesLoading ? "Loading…" : `${pages.length} pages`}</div>
                      </div>

                      <div className="mt-4 space-y-2">
                        {pagesLoading ? (
                          <div className="text-white/60">Loading pages…</div>
                        ) : pages.length === 0 ? (
                          <div className="text-white/60">No pages yet.</div>
                        ) : (
                          pages.map((pg) => (
                            <Link
                              key={pg.id}
                              href={`/dashboard/projects/${selectedProjectId}?tab=pages&pid=${pg.id}`}
                              className="block rounded-xl border border-white/10 p-3 hover:bg-white/5"
                            >
                              <div className="flex items-center justify-between">
                                <div className="text-white">{pg.title ?? pg.url_path}</div>
                                <div className="text-xs text-white/50">{pg.status}</div>
                              </div>
                              <div className="text-xs text-white/40 mt-1">{pg.url_path}</div>
                            </Link>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {activeTab === "publish" && (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                      <div className="text-white font-semibold">Publish jobs</div>
                      <div className="text-white/60 text-sm">Queued jobs for publishing.</div>
                      <div className="mt-4 text-white/60">(Coming soon)</div>
                    </div>
                  )}

                  {activeTab === "analytics" && (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                      <div className="text-white font-semibold">Analytics</div>
                      <div className="text-white/60 text-sm">Basic analytics for this project.</div>
                      <div className="mt-4 text-white/60">(Coming soon)</div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // DEFAULT: Dashboard overview
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Welcome back</h1>
          <p className="text-white/60 mt-1">Real stats pulled from your Supabase tables.</p>
        </div>

        <Link
          href="/dashboard?nav=projects"
          className="rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 px-4 py-2 text-sm font-semibold"
        >
          Manage Projects
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-sm text-white/60">Projects</div>
          <div className="text-3xl font-semibold text-white mt-2">{projects.length}</div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-sm text-white/60">Pages</div>
          <div className="text-3xl font-semibold text-white mt-2">
            {statsLoading ? "…" : pagesCount ?? "—"}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-sm text-white/60">Estimated Pages (enabled loc × svc)</div>
          <div className="text-3xl font-semibold text-white mt-2">—</div>
        </div>
      </div>
    </div>
  );
}