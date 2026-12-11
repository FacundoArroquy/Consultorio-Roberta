import { Button, Card, EmptyState } from "@nutrifree/ui";
import { useState } from "react";
import {
  createBrowserRouter,
  RouterProvider,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
import { Home, PrivateLayout } from "../layout/private-layout";
import { availableSections } from "../layout/sections";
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
      <Button variant="secondary" onClick={() => void leave()}>
        Cerrar sesión
      </Button>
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
        <p role="alert" className="text-estado-error">
          No se pudo verificar el acceso. Revisá tu conexión y probá de nuevo.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={retry}>Reintentar</Button>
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
            <p role="alert" className="text-estado-error">
              El enlace venció o no es válido.
            </p>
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
        <p role="alert" className="text-estado-error">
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
        element={
          <PrivateLayout
            fullName={access.fullName}
            roleLabel={roles[organization.role]}
            organization={organization}
            memberships={access.memberships}
            onSelectOrganization={setOrganizationId}
            onSignOut={() => void leave()}
          />
        }
      >
        <Route
          path="/inicio"
          element={
            <Home
              organization={organization.name}
              roleLabel={roles[organization.role]}
            />
          }
        />
        {availableSections(organization.role).map((section) => (
          <Route
            key={section.path}
            path={section.path}
            element={
              <Card>
                <EmptyState
                  title={section.empty}
                  icon={<section.icon size={24} />}
                />
              </Card>
            }
          />
        ))}
        <Route
          path="*"
          element={
            <Card>
              <Link to="/inicio">Ir al inicio</Link>
            </Card>
          }
        />
      </Route>
    </Routes>
  );
}

export function createAppRouter(client: AuthClient | null) {
  return client
    ? createBrowserRouter([
        { path: "*", element: <SessionRoutes client={client} /> },
      ])
    : null;
}

export function App({
  router,
}: {
  router: ReturnType<typeof createAppRouter>;
}) {
  return router ? (
    <RouterProvider router={router} />
  ) : (
    <AccessCard>
      <p role="alert" className="text-estado-error">
        Falta configurar el acceso del consultorio.
      </p>
    </AccessCard>
  );
}
