import { useState } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
import { updatePasswordPath } from "./client";
import type { AuthClient } from "./client";
import {
  AccessCard,
  Login,
  RecoverPassword,
  UpdatePassword,
  VerifyTotp,
} from "./login";
import { useAccess } from "./use-access";

const loginPath = "/login";

function readNavigation(state: unknown) {
  const returnTo =
    state && typeof state === "object" && "returnTo" in state
      ? state.returnTo
      : undefined;
  return typeof returnTo === "string" &&
    /^\/(?![/\\])/.test(returnTo) &&
    !returnTo.startsWith(loginPath)
    ? returnTo
    : "/inicio";
}

function SessionRoutes({ client }: { client: AuthClient }) {
  const { access, signOut, retry, roles } = useAccess(client);
  const location = useLocation();
  const navigate = useNavigate();
  const [organizationId, setOrganizationId] = useState("");

  function leave() {
    setOrganizationId("");
    return signOut();
  }

  function signOutButton() {
    return (
      <button type="button" className="secondary" onClick={() => void leave()}>
        Cerrar sesión
      </button>
    );
  }

  if (access.kind === "checking") {
    return (
      <AccessCard>
        <p role="status">Verificando acceso…</p>
      </AccessCard>
    );
  }

  if (access.kind === "unavailable") {
    return (
      <AccessCard>
        <p role="alert">
          No se pudo verificar el acceso. Revisá tu conexión y probá de nuevo.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="primary" onClick={retry}>
            Reintentar
          </button>
          {signOutButton()}
        </div>
      </AccessCard>
    );
  }

  if (access.kind === "mfa") {
    return (
      <AccessCard>
        <VerifyTotp client={client} factorId={access.factorId} />
        {signOutButton()}
      </AccessCard>
    );
  }

  if (location.pathname === updatePasswordPath) {
    return (
      <AccessCard>
        {access.kind === "signed-out" ? (
          <>
            <p role="alert">El enlace venció o no es válido.</p>
            <Link to="/login/recuperar">Solicitar otro enlace</Link>
          </>
        ) : (
          <>
            <UpdatePassword
              client={client}
              onDone={async () => {
                await leave();
                navigate(loginPath, { replace: true });
              }}
            />
            {signOutButton()}
          </>
        )}
      </AccessCard>
    );
  }

  if (access.kind === "blocked") {
    return (
      <AccessCard>
        <p role="alert">
          Tu cuenta todavía no está habilitada. Pedile acceso a la
          administradora.
        </p>
        {signOutButton()}
      </AccessCard>
    );
  }

  if (access.kind === "signed-out") {
    const state: unknown = location.state;
    const initialEmail =
      state &&
      typeof state === "object" &&
      "email" in state &&
      typeof state.email === "string"
        ? state.email
        : "";

    return (
      <Routes>
        <Route
          path="/login"
          element={
            <AccessCard>
              <Login client={client} expired={access.expired} />
            </AccessCard>
          }
        />
        <Route
          path="/login/recuperar"
          element={
            <AccessCard>
              <RecoverPassword client={client} initialEmail={initialEmail} />
            </AccessCard>
          }
        />
        <Route
          path="*"
          element={
            <Navigate
              to={loginPath}
              replace
              state={{
                returnTo: location.pathname + location.search + location.hash,
              }}
            />
          }
        />
      </Routes>
    );
  }

  if (access.kind !== "ready") return null;

  const organization =
    access.memberships.find((entry) => entry.id === organizationId) ??
    access.memberships[0];

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/inicio" replace />} />
      <Route
        path="/login/*"
        element={<Navigate to={readNavigation(location.state)} replace />}
      />
      <Route
        path="/inicio"
        element={
          <AccessCard>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold">Consultorio NutriFree</h1>
              {access.memberships.length > 1 ? (
                <label className="block">
                  Organización
                  <select
                    className="field"
                    value={organization.id}
                    onChange={(event) => setOrganizationId(event.target.value)}
                  >
                    {access.memberships.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p>{organization.name}</p>
              )}
              <p>{roles[organization.role]}</p>
            </div>
            {signOutButton()}
          </AccessCard>
        }
      />
      <Route
        path="*"
        element={
          <AccessCard>
            <h1 className="text-2xl font-bold">Página no disponible</h1>
            <Link to="/inicio">Ir al inicio</Link>
            {signOutButton()}
          </AccessCard>
        }
      />
    </Routes>
  );
}

export function App({ client }: { client: AuthClient | null }) {
  return client ? (
    <BrowserRouter>
      <SessionRoutes client={client} />
    </BrowserRouter>
  ) : (
    <AccessCard>
      <p role="alert">Falta configurar el acceso del consultorio.</p>
    </AccessCard>
  );
}
