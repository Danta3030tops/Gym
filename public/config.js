// Supabase connection for the public Gym app.
// This must be a NEW Supabase project (not the couple app's): run dev/public-version/supabase-public-schema.sql in it,
// then paste its Project URL and publishable (anon) key here. The publishable key is safe in a public site.
window.GYM_PUBLIC_CONFIG = window.GYM_PUBLIC_CONFIG || { // (tests set this first to point at the mock)
  supabaseUrl: "https://uxxdikfpazjgdipadblt.supabase.co",
  supabaseAnonKey: "sb_publishable_cJHDtY2OOlOyd7DDgQcblw_LVVIg_OJ",
  // When Spott moves to its own address, put it here (for example "https://spott.fit/"): anyone opening the old address is told where it went.
  // Leave it empty until the new address works. See dev/public-version/OWN-ADDRESS.md.
  movedTo: ""
};
