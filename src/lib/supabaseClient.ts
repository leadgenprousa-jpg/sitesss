import { createClient as createSupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  // This helps you catch missing env vars instantly.
  // Do not remove.
  console.warn(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local"
  );
}

// 1) Named export: supabase (singleton)
export const supabase = createSupabaseClient(supabaseUrl, supabaseAnonKey);

// 2) Named export: createClient() (fresh instance if you ever want it)
export function createClient() {
  return createSupabaseClient(supabaseUrl, supabaseAnonKey);
}
