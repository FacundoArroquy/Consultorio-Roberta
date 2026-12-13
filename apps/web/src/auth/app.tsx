import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Button, Card, EmptyState } from "@nutrifree/ui";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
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
import { DietaryAssessment } from "../patients/dietary-assessment";
import { Consultations } from "../patients/consultations";
import { ProfessionalCriteria } from "../patients/professional-criteria";
import { ClinicalHistory } from "../patients/clinical-history";
import { EditPatient } from "../patients/edit-patient";
import { PatientContext } from "../patients/patient-context";
import { PatientList } from "../patients/patient-list";
import { NewPatient } from "../patients/new-patient";
import { Treatments } from "../patients/treatments";
import { PatientSummary } from "../patients/patient-summary";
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

const Evolution = lazy(() =>
  import("../patients/evolution").then((module) => ({
    default: module.Evolution,
  })),
);

const Carnet = lazy(() =>
  import("../patients/carnet").then((module) => ({
    default: module.Carnet,
  })),
);

const Anthropometry = lazy(() =>
  import("../anthropometry/anthropometry").then((module) => ({
    default: module.Anthropometry,
  })),
);

const Laboratory = lazy(() =>
  import("../laboratory/laboratory").then((module) => ({
    default: module.Laboratory,
  })),
);

const Documents = lazy(() =>
  import("../documents/documents").then((module) => ({
    default: module.Documents,
  })),
);

const Plans = lazy(() =>
  import("../plans/plans").then((module) => ({ default: module.Plans })),
);

const Calendar = lazy(() =>
  import("../calendar/calendar").then((module) => ({
    default: module.Calendar,
  })),
);

const Dashboard = lazy(() =>
  import("../home/dashboard").then((module) => ({ default: module.Dashboard })),
);

const Templates = lazy(() =>
  import("../templates/templates").then((module) => ({
    default: module.Templates,
  })),
);

const Menus = lazy(() =>
  import("../menus/menus").then((module) => ({ default: module.Menus })),
);

const Recipes = lazy(() =>
  import("../recipes/recipes").then((module) => ({ default: module.Recipes })),
);

const Library = lazy(() =>
  import("../library/library").then((module) => ({ default: module.Library })),
);

const Settings = lazy(() =>
  import("../settings/settings").then((module) => ({
    default: module.Settings,
  })),
);

const Exchanges = lazy(() =>
  import("../plans/exchanges").then((module) => ({
    default: module.Exchanges,
  })),
);

const loginPath = "/login";

function readNavigation(state: unknown) {
  const returnTo =
    state && typeof state === "object" && "returnTo" in state
      ? state.returnTo
      : undefined;
  return typeof returnTo === "string" &&
    /^\/(?![/\\])/.test(returnTo) &&
    !returnTo.startsWith(loginPath) &&
    returnTo !== "/salir"
    ? returnTo
    : "/inicio";
}

function SignOut({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void onSignOut();
  }, [onSignOut]);
  return <p role="status">Cerrando sesión…</p>;
}

function PatientQueries({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false } },
      }),
  );
  useEffect(() => () => queryClient.clear(), [queryClient]);
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function SessionRoutes({ client }: { client: AuthClient }) {
  const { access, signOut, retry, roles } = useAccess(client);
  const location = useLocation();
  const navigate = useNavigate();
  const [organizationId, setOrganizationId] = useState("");
  const [patientSearch, setPatientSearch] = useState({ scope: "", term: "" });

  function leave() {
    setOrganizationId("");
    setPatientSearch({ scope: "", term: "" });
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
        <Route path="/salir" element={<Navigate to={loginPath} replace />} />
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

  const navigationState: unknown = location.state;
  if (
    navigationState &&
    typeof navigationState === "object" &&
    "organizationId" in navigationState &&
    navigationState.organizationId !== organizationId &&
    access.memberships.some(
      (entry) => entry.id === navigationState.organizationId,
    ) &&
    typeof navigationState.organizationId === "string"
  ) {
    setOrganizationId(navigationState.organizationId);
    setPatientSearch({ scope: "", term: "" });
  }

  const organization =
    access.memberships.find((entry) => entry.id === organizationId) ??
    access.memberships[0];

  const consultations = (
    <Consultations client={client} organizationId={organization.id} />
  );
  const patientScope = `${access.userId}:${organization.id}`;
  function searchPatients(term: string) {
    setPatientSearch({ scope: patientScope, term });
  }

  return (
    <PatientQueries key={patientScope}>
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
              onSelectOrganization={(id) =>
                void navigate("/inicio", { state: { organizationId: id } })
              }
              onSignOut={() => void navigate("/salir", { replace: true })}
              onPatientSearch={(term) => {
                searchPatients(term);
                if (location.pathname !== "/pacientes")
                  void navigate("/pacientes");
              }}
            />
          }
        >
          <Route
            path="/inicio"
            element={
              <Home
                organization={organization.name}
                roleLabel={roles[organization.role]}
              >
                <Suspense fallback={<p role="status">Cargando resumen…</p>}>
                  <Dashboard
                    client={client}
                    organizationId={organization.id}
                    role={organization.role}
                  />
                </Suspense>
              </Home>
            }
          />
          <Route path="/salir" element={<SignOut onSignOut={leave} />} />
          <Route
            path="/pacientes"
            element={
              <PatientList
                client={client}
                organizationId={organization.id}
                role={organization.role}
                search={
                  patientSearch.scope === patientScope ? patientSearch.term : ""
                }
                onSearch={searchPatients}
              />
            }
          />
          <Route
            path="/pacientes/:patientId/editar"
            element={
              <EditPatient
                key={`${organization.id}:${location.pathname}`}
                client={client}
                organizationId={organization.id}
                userId={access.userId}
              />
            }
          />
          <Route
            path="/pacientes/nuevo"
            element={
              <NewPatient
                key={organization.id}
                client={client}
                organizationId={organization.id}
                userId={access.userId}
                selfAssignment={organization.role === "nutricionista"}
              />
            }
          />
          <Route
            path="/pacientes/:patientId"
            element={
              <PatientContext
                client={client}
                organizationId={organization.id}
                administrative={organization.role === "administrativo"}
              />
            }
          >
            <Route index element={<Navigate to="ficha" replace />} />
            <Route
              path="ficha"
              element={
                <>
                  <PatientSummary
                    client={client}
                    organizationId={organization.id}
                    inContext
                  />
                  {organization.role !== "administrativo" && (
                    <ClinicalHistory
                      client={client}
                      organizationId={organization.id}
                    />
                  )}
                </>
              }
            />
            {organization.role !== "administrativo" && (
              <Route
                path="ficha/tratamientos"
                element={
                  <Treatments
                    client={client}
                    organizationId={organization.id}
                  />
                }
              />
            )}
            {organization.role !== "administrativo" && (
              <Route
                path="ficha/anamnesis"
                element={
                  <DietaryAssessment
                    client={client}
                    organizationId={organization.id}
                  />
                }
              />
            )}
            {organization.role !== "administrativo" && (
              <Route
                path="ficha/criterio"
                element={
                  <ProfessionalCriteria
                    client={client}
                    organizationId={organization.id}
                  />
                }
              />
            )}
            {organization.role !== "administrativo" && (
              <Route path="consultas">
                <Route index element={consultations} />
                <Route path=":consultaId" element={consultations} />
              </Route>
            )}
            {organization.role !== "administrativo" && (
              <Route
                path="evolucion"
                element={
                  <Suspense fallback={<p role="status">Cargando evolución…</p>}>
                    <Evolution
                      client={client}
                      organizationId={organization.id}
                    />
                  </Suspense>
                }
              />
            )}
            {organization.role !== "administrativo" && (
              <Route
                path="antropometria"
                element={
                  <Suspense
                    fallback={<p role="status">Cargando antropometría…</p>}
                  >
                    <Anthropometry
                      client={client}
                      organizationId={organization.id}
                    />
                  </Suspense>
                }
              />
            )}
            {organization.role !== "administrativo" && (
              <Route
                path="estudios"
                element={
                  <Suspense fallback={<p role="status">Cargando estudios…</p>}>
                    <Laboratory
                      client={client}
                      organizationId={organization.id}
                    />
                  </Suspense>
                }
              />
            )}
            {organization.role !== "administrativo" && (
              <Route
                path="documentos"
                element={
                  <Suspense
                    fallback={<p role="status">Cargando documentos…</p>}
                  >
                    <Documents
                      client={client}
                      organizationId={organization.id}
                    />
                  </Suspense>
                }
              />
            )}
            {organization.role !== "administrativo" && (
              <Route
                path="intercambios"
                element={
                  <Suspense
                    fallback={<p role="status">Cargando intercambios…</p>}
                  >
                    <Exchanges
                      client={client}
                      organizationId={organization.id}
                    />
                  </Suspense>
                }
              />
            )}
            {organization.role !== "administrativo" && (
              <Route
                path="planes"
                element={
                  <Suspense fallback={<p role="status">Cargando planes…</p>}>
                    <Plans client={client} organizationId={organization.id} />
                  </Suspense>
                }
              />
            )}
            {organization.role !== "administrativo" && (
              <Route
                path="carnet"
                element={
                  <Suspense fallback={<p role="status">Cargando carnet…</p>}>
                    <Carnet client={client} organizationId={organization.id} />
                  </Suspense>
                }
              />
            )}
          </Route>
          <Route
            path="/calendario"
            element={
              <Suspense fallback={<p role="status">Cargando agenda…</p>}>
                <Calendar
                  client={client}
                  organizationId={organization.id}
                  userId={access.userId}
                />
              </Suspense>
            }
          />
          {organization.role !== "administrativo" && (
            <Route
              path="/planes-base"
              element={
                <Suspense fallback={<p role="status">Cargando planes base…</p>}>
                  <Templates client={client} organizationId={organization.id} />
                </Suspense>
              }
            />
          )}
          {organization.role !== "administrativo" && (
            <Route
              path="/menus"
              element={
                <Suspense fallback={<p role="status">Cargando menús…</p>}>
                  <Menus client={client} organizationId={organization.id} />
                </Suspense>
              }
            />
          )}
          {organization.role !== "administrativo" && (
            <Route
              path="/recetas"
              element={
                <Suspense fallback={<p role="status">Cargando recetas…</p>}>
                  <Recipes client={client} organizationId={organization.id} />
                </Suspense>
              }
            />
          )}
          {organization.role !== "administrativo" && (
            <Route
              path="/biblioteca"
              element={
                <Suspense fallback={<p role="status">Cargando biblioteca…</p>}>
                  <Library client={client} organizationId={organization.id} />
                </Suspense>
              }
            />
          )}
          <Route
            path="/configuracion"
            element={
              <Suspense fallback={<p role="status">Cargando configuración…</p>}>
                <Settings
                  client={client}
                  organizationId={organization.id}
                  userId={access.userId}
                  role={organization.role}
                />
              </Suspense>
            }
          />
          {availableSections(organization.role)
            .filter(
              (entry) =>
                entry.path !== "/pacientes" &&
                entry.path !== "/calendario" &&
                entry.path !== "/configuracion" &&
                (entry.path !== "/biblioteca" ||
                  organization.role === "administrativo") &&
                (entry.path !== "/recetas" ||
                  organization.role === "administrativo") &&
                (entry.path !== "/menus" ||
                  organization.role === "administrativo") &&
                (entry.path !== "/planes-base" ||
                  organization.role === "administrativo"),
            )
            .map((section) => (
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
    </PatientQueries>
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
