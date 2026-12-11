import type { Database } from "@nutrifree/types";
import { createClient } from "@supabase/supabase-js";

export const updatePasswordPath = "/login/actualizar-contrasena";

export function createAuthClient() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  const linkType = new URLSearchParams(window.location.hash.slice(1)).get(
    "type",
  );
  if (
    (linkType === "invite" || linkType === "recovery") &&
    window.location.pathname !== updatePasswordPath
  ) {
    window.history.replaceState(
      window.history.state,
      "",
      updatePasswordPath + window.location.search + window.location.hash,
    );
  }

  return createClient<Database>(url, key, {
    auth: { storage: window.sessionStorage, flowType: "implicit" },
  });
}

export type AuthClient = NonNullable<ReturnType<typeof createAuthClient>>;
