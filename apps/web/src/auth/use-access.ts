import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import type { AuthClient } from "./client";

const roles = {
  admin: "Administración",
  nutricionista: "Nutricionista",
  administrativo: "Secretaría",
} as const;

type Membership = {
  id: string;
  name: string;
  role: keyof typeof roles;
};

export type Access =
  | { kind: "checking" | "unavailable" | "blocked" }
  | { kind: "signed-out"; expired: boolean }
  | { kind: "mfa"; factorId: string }
  | { kind: "ready"; memberships: Membership[]; fullName: string };

function isRole(role: unknown): role is keyof typeof roles {
  return typeof role === "string" && Object.hasOwn(roles, role);
}

async function resolveAccess(
  client: AuthClient,
  session: Session,
  signal: AbortSignal,
): Promise<Access> {
  const { data, error } = await client.auth.getUser(session.access_token);
  if (error) {
    return isAuthRetryableFetchError(error)
      ? { kind: "unavailable" }
      : { kind: "signed-out", expired: true };
  }
  if (!data.user) return { kind: "signed-out", expired: true };

  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel(
    session.access_token,
  );
  if (assurance.error) return { kind: "unavailable" };
  if (
    assurance.data.nextLevel === "aal2" &&
    assurance.data.currentLevel !== "aal2"
  ) {
    const factor = data.user.factors?.find(
      (item) => item.factor_type === "totp" && item.status === "verified",
    );
    return factor ? { kind: "mfa", factorId: factor.id } : { kind: "blocked" };
  }

  const result = await client
    .from("organization_members")
    .select(
      "organization_id, role, organizations!inner(name), profiles!organization_members_user_id_fkey!inner(full_name)",
    )
    .eq("user_id", data.user.id)
    .is("archived_at", null)
    .is("organizations.archived_at", null)
    .order("organization_id")
    .abortSignal(signal);

  if (result.error) return { kind: "unavailable" };
  const memberships: Membership[] = [];
  let fullName: string | undefined;
  for (const row of result.data) {
    // La relación FK devuelve un objeto; el tipo generado se incorpora en T1.6.
    const organization: unknown = row.organizations;
    const profile: unknown = row.profiles;
    if (
      profile &&
      typeof profile === "object" &&
      "full_name" in profile &&
      typeof profile.full_name === "string"
    ) {
      fullName = profile.full_name;
    }
    if (
      organization &&
      typeof organization === "object" &&
      "name" in organization &&
      typeof organization.name === "string" &&
      typeof row.organization_id === "string" &&
      isRole(row.role)
    ) {
      memberships.push({
        id: row.organization_id,
        name: organization.name,
        role: row.role,
      });
    }
  }
  return memberships.length
    ? { kind: "ready", memberships, fullName: fullName ?? "Cuenta" }
    : { kind: "blocked" };
}

export function useAccess(client: AuthClient) {
  const [access, setAccess] = useState<Access>({ kind: "checking" });
  const [attempt, setAttempt] = useState(0);
  const hadSession = useRef(false);
  const signingOut = useRef(false);
  const pendingCheck = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    let generation = 0;

    function check(session: Session | null) {
      if (!active || signingOut.current) return;
      generation++;
      pendingCheck.current?.abort();
      if (!session) {
        setAccess({
          kind: "signed-out",
          expired: hadSession.current && !signingOut.current,
        });
        hadSession.current = false;
        return;
      }

      hadSession.current = true;
      const { signal } = (pendingCheck.current = new AbortController());
      setAccess({ kind: "checking" });
      // La llamada a Auth se hace fuera del callback para que el SDK libere su bloqueo.
      window.setTimeout(() => {
        if (signal.aborted) return;
        void resolveAccess(client, session, signal)
          .then((result) => {
            if (!signal.aborted) setAccess(result);
          })
          .catch(() => {
            if (!signal.aborted) setAccess({ kind: "unavailable" });
          });
      }, 0);
    }

    const { data } = client.auth.onAuthStateChange((_event, session) =>
      check(session),
    );
    function revalidate() {
      if (document.visibilityState === "visible" && !signingOut.current) {
        const version = generation;
        void client.auth
          .getSession()
          .then(({ data, error }) => {
            if (!active || signingOut.current || generation !== version) return;
            if (error) {
              pendingCheck.current?.abort();
              setAccess({ kind: "unavailable" });
            } else {
              check(data.session);
            }
          })
          .catch(() => {
            if (!active || signingOut.current || generation !== version) return;
            pendingCheck.current?.abort();
            setAccess({ kind: "unavailable" });
          });
      }
    }
    document.addEventListener("visibilitychange", revalidate);

    return () => {
      active = false;
      pendingCheck.current?.abort();
      data.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", revalidate);
    };
  }, [client, attempt]);

  async function signOut() {
    signingOut.current = true;
    pendingCheck.current?.abort();
    setAccess({ kind: "checking" });
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      hadSession.current = false;
      setAccess({ kind: "signed-out", expired: false });
    } catch {
      setAccess({ kind: "unavailable" });
    } finally {
      signingOut.current = false;
    }
  }

  return {
    access,
    signOut,
    retry: () => setAttempt((value) => value + 1),
    roles,
  };
}
