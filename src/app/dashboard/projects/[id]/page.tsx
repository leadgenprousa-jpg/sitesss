"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Project = {
  id: string;
  name: string;
  niche: string | null;
  primary_state: string | null;
  domain: string | null;
  status: string | null;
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

function normalizeDomain(input: string) {
  const raw = input.trim();
  if (!raw) return "";
  // allow user to paste full URL; store hostname-ish
  return raw
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .trim()
    .toLowerCase();
}

export default function ProjectPage({ params }: { params: { id: string } }) {
  const projectId = params.id;
  const searchParams = useSearchParams();
  const tab = (searchParams.get("tab") || "details").toLowerCase();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // edit state for Details
  const [editName, setEditName] = useState("");
  const [editNiche, setEditNiche] = useState("");
  const [editPrimaryState, setEditPrimaryState] = useState("");
  const [editDomain, setEditDomain] = useState("");
  const [editStatus, setEditStatus] = useState("draft");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [locations, setLocations] = useState<LocationRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [pages, setPages] = useState<PageRow[]>([]);
  const [pagesLoading, setPagesLoading] = useState(false);

  const [newCity, setNewCity] = useState("");
  const [newState, setNewState] = useState("");
  const [bulkLocations, setBulkLocations] = useState("");

  const [newService, setNewService] = useState("");
  const [bulkServices, setBulkServices] = useState("");

  const approxPages = useMemo(() => {
    const enabledLoc = locations.filter((l) => l.is_enabled).length;
    const enabledSvc = services.filter((s) => s.is_enabled).length;
    return enabledLoc * enabledSvc;
  }, [locations, services]);

  async function loadProjectAndTargeting() {
    setLoading(true);
    setErr(null);

    const { data: p, error: pErr } = await supabase
      .from("projects")
      .select("id,name,niche,primary_state,domain,status")
      .eq("id", projectId)
      .single();

    if (pErr) {
      setErr(pErr.message);
      setLoading(false);
      return;
    }

    setProject(p as Project);

    // hydrate edit fields
    setEditName((p?.name ?? "") as string);
    setEditNiche(((p?.niche ?? "") as string) || "");
    setEditPrimaryState(((p?.primary_state ?? "") as string) || "");
    setEditDomain(((p?.domain ?? "") as string) || "");
    setEditStatus(((p?.status ?? "draft") as string) || "draft");

    const [{ data: locs }, { data: svcs }] = await Promise.all([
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

    setLocations((locs ?? []) as LocationRow[]);
    setServices((svcs ?? []) as ServiceRow[]);
    setLoading(false);
  }

  async function loadPages() {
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
    loadProjectAndTargeting();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    if (tab === "pages") loadPages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function saveProjectDetails() {
    setErr(null);
    setSavedMsg(null);
    if (!editName.trim()) return setErr("Project name is required.");

    setSaving(true);

    const payload = {
      name: editName.trim(),
      niche: editNiche.trim() || null,
      primary_state: editPrimaryState.trim().toUpperCase() || null,
      domain: normalizeDomain(editDomain) || null,
      status: editStatus || "draft",
    };

    const { error } = await supabase.from("projects").update(payload).eq("id", projectId);

    setSaving(false);

    if (error) return setErr(error.message);

    setSavedMsg("Saved.");
    await loadProjectAndTargeting();
    setTimeout(() => setSavedMsg(null), 1500);
  }

  async function addLocationSingle() {
    setErr(null);
    if (!newCity.trim() || !newState.trim()) return;

    const city = newCity.trim();
    const state = newState.trim().toUpperCase();

    const { error } = await supabase.from("project_locations").insert({
      project_id: projectId,
      city,
      state,
      label: `${city}, ${state}`,
      is_enabled: true,
    });

    if (error) return setErr(error.message);

    setNewCity("");
    setNewState("");
    loadProjectAndTargeting();
  }

  async function addLocationBulk() {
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
        project_id: projectId,
        city,
        state,
        label: `${city}, ${state}`,
        is_enabled: true,
      };
    });

    const { error } = await supabase.from("project_locations").insert(rows);
    if (error) return setErr(error.message);

    setBulkLocations("");
    loadProjectAndTargeting();
  }

  async function toggleLocation(id: string, nextEnabled: boolean) {
    setErr(null);
    const { error } = await supabase
      .from("project_locations")
      .update({ is_enabled: nextEnabled })
      .eq("id", id);

    if (error) return setErr(error.message);
    loadProjectAndTargeting();
  }

  async function addServiceSingle() {
    setErr(null);
    if (!newService.trim()) return;

    const name = newService.trim();

    const { error } = await supabase.from("project_services").insert({
      project_id: projectId,
      service_name: name,
      slug: slugify(name),
      is_enabled: true,
    });

    if (error) return setErr(error.message);

    setNewService("");
    loadProjectAndTargeting();
  }

  async function addServiceBulk() {
    setErr(null);

    const lines = bulkServices
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const rows = lines.map((service_name) => ({
      project_id: projectId,
      service_name,
      slug: slugify(service_name),
      is_enabled: true,
    }));

    const { error } = await supabase.from("project_services").insert(rows);
    if (error) return setErr(error.message);

    setBulkServices("");
    loadProjectAndTargeting();
  }

  async function toggleService(id: string, nextEnabled: boolean) {
    setErr(null);

    const { error } = await supabase
      .from("project_services")
      .update({ is_enabled: nextEnabled })
      .eq("id", id);

    if (error) return setErr(error.message);
    loadProjectAndTargeting();
  }

  async function generatePages() {
    setErr(null);

    const [{ data: locs, error: lErr }, { data: svcs, error: sErr }] =
      await Promise.all([
        supabase
          .from("project_locations")
          .select("id,city,state")
          .eq("project_id", projectId)
          .eq("is_enabled", true),
        supabase
          .from("project_services")
          .select("id,service_name,slug")
          .eq("project_id", projectId)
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
          project_id: projectId,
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

    await loadPages();
  }

  if (loading) return <div className="text-white/70">Loading…</div>;
  if (err) return <div className="text-red-300">{err}</div>;
  if (!project) return <div className="text-white/70">Project not found.</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-semibold text-white">{project.name}</h1>
        <p className="text-white/60 mt-1">
          {project.niche ?? "—"} • {project.primary_state ?? "—"} •{" "}
          {project.status ?? "draft"}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        {[
          ["details", "Details"],
          ["targeting", "Targeting"],
          ["pages", "Pages"],
          ["publish", "Publish Jobs"],
          ["analytics", "Analytics"],
        ].map(([key, label]) => (
          <a
            key={key}
            href={`/dashboard/projects/${projectId}?tab=${key}`}
            className={`rounded-xl px-3 py-2 border border-white/10 ${
              tab === key
                ? "bg-white/15 text-white"
                : "bg-white/5 text-white/70 hover:bg-white/10"
            }`}
          >
            {label}
          </a>
        ))}
      </div>

      {/* DETAILS */}
      {tab === "details" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-white font-semibold">Project details</div>
                <div className="text-white/60 text-sm">
                  Edit name, domain, and status.
                </div>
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
                <label className="text-sm text-white/70">Domain</label>
                <input
                  className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
                  value={editDomain}
                  onChange={(e) => setEditDomain(e.target.value)}
                  placeholder="example.com"
                />
                <div className="text-xs text-white/40 mt-1">
                  Paste full URL or domain — we store the clean domain.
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

            {savedMsg && <div className="text-emerald-200 text-sm">{savedMsg}</div>}
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-3">
            <div className="text-white font-semibold">Quick stats</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <div className="text-white/60 text-xs">Enabled locations</div>
                <div className="text-white text-2xl">
                  {locations.filter((l) => l.is_enabled).length}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <div className="text-white/60 text-xs">Enabled services</div>
                <div className="text-white text-2xl">
                  {services.filter((s) => s.is_enabled).length}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <div className="text-white/60 text-xs">Est. pages</div>
                <div className="text-white text-2xl">{approxPages}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <div className="text-white/60 text-xs">Domain</div>
                <div className="text-white text-sm mt-1 break-all">
                  {normalizeDomain(editDomain) || "—"}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TARGETING */}
      {tab === "targeting" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Locations */}
          <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-white font-semibold">Locations</div>
                <div className="text-white/60 text-sm">Add cities you want to rank in.</div>
              </div>
              <div className="text-white/60 text-sm">
                Enabled: {locations.filter((l) => l.is_enabled).length}
              </div>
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
                        l.is_enabled
                          ? "bg-emerald-500/20 text-emerald-200"
                          : "bg-white/5 text-white/60"
                      }`}
                    >
                      {l.is_enabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Services + Preview */}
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
                        s.is_enabled
                          ? "bg-emerald-500/20 text-emerald-200"
                          : "bg-white/5 text-white/60"
                      }`}
                    >
                      {s.is_enabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="text-white font-semibold">Preview</div>
              <div className="text-white/60 text-sm mt-1">
                Estimated city×service pages:{" "}
                <span className="text-white">{approxPages}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAGES */}
      {tab === "pages" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 flex items-center justify-between">
            <div>
              <div className="text-white font-semibold">Pages</div>
              <div className="text-white/60 text-sm">
                Generate draft pages from enabled locations × services.
              </div>
            </div>

            <button
              onClick={generatePages}
              className="rounded-xl px-4 py-2 bg-indigo-500/80 hover:bg-indigo-500 text-white border border-white/10"
            >
              Generate Pages
            </button>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            {pagesLoading ? (
              <div className="text-white/70">Loading…</div>
            ) : pages.length === 0 ? (
              <div className="text-white/60 text-sm">
                No pages yet. Add locations + services, then click Generate.
              </div>
            ) : (
              <div className="space-y-2">
                {pages.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-black/20 px-3 py-2"
                  >
                    <div className="text-white">
                      <div className="font-semibold">{p.title ?? "Untitled"}</div>
                      <div className="text-white/50 text-sm">{p.url_path}</div>
                    </div>
                    <span className="text-xs rounded-lg px-2 py-1 border border-white/10 bg-white/5 text-white/70 capitalize">
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PUBLISH (placeholder for next step) */}
      {tab === "publish" && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-white/70">
          Publish Jobs next: select pages → queue → drip schedule.
        </div>
      )}

      {/* ANALYTICS (placeholder) */}
      {tab === "analytics" && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-white/70">
          Analytics coming next: impressions, clicks, position, leads.
        </div>
      )}
    </div>
  );
}
