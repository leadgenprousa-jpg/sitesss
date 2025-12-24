"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

export default function CreateProjectPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [niche, setNiche] = useState("");
  const [primaryState, setPrimaryState] = useState("");

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onCreate() {
    setErr(null);
    if (!name.trim()) return setErr("Project name is required.");

    setLoading(true);

    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr) {
      setLoading(false);
      return setErr(userErr.message);
    }

    const userId = userRes?.user?.id;
    if (!userId) {
      setLoading(false);
      return setErr("Not signed in.");
    }

    const { data, error } = await supabase
      .from("projects")
      .insert({
        user_id: userId,
        name: name.trim(),
        niche: niche.trim() || null,
        primary_state: primaryState.trim().toUpperCase() || null,
        status: "draft",
      })
      .select("id")
      .single();

    setLoading(false);

    if (error) return setErr(error.message);

    // redirect straight into the real tool
    router.push(`/dashboard/projects/${data.id}?tab=targeting`);
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-4xl font-semibold text-white">Create Project</h1>
        <p className="text-white/60 mt-1">
          Create the project, then add cities and services inside Targeting.
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4">
        <div>
          <label className="text-sm text-white/70">Project name</label>
          <input
            className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Plumbing Leads – Nevada"
          />
        </div>

        <div>
          <label className="text-sm text-white/70">Niche (optional)</label>
          <input
            className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            placeholder="e.g., plumbing"
          />
        </div>

        <div>
          <label className="text-sm text-white/70">Primary state (optional)</label>
          <input
            className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-white outline-none"
            value={primaryState}
            onChange={(e) => setPrimaryState(e.target.value)}
            placeholder="NV"
          />
        </div>

        {err && <div className="text-red-300 text-sm">{err}</div>}

        <button
          onClick={onCreate}
          disabled={loading}
          className="rounded-xl px-4 py-2 bg-indigo-500/80 hover:bg-indigo-500 text-white border border-white/10 disabled:opacity-60"
        >
          {loading ? "Creating…" : "Create project"}
        </button>
      </div>
    </div>
  );
}
