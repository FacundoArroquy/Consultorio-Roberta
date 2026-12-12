import {
  Button,
  Card,
  DataTable,
  Dialog,
  EmptyState,
  formatDate,
  formatDateTime,
  Input,
  Select,
  Toast,
} from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { patientStatuses } from "@nutrifree/validation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import type { AuthClient } from "../auth/client";

const pageSize = 25;
const statuses = { ...patientStatuses, archivado: "Archivados" };
const primaryLink = "nf-button nf-button-primary no-underline";
type PatientRow = Tables<"v_patient_list"> & { id: string };
type ArchiveAction = { id: string; archive: boolean; expected?: string };

export function PatientList({
  client,
  organizationId,
  role,
  search,
  onSearch,
}: {
  client: AuthClient;
  organizationId: string;
  role: string;
  search: string;
  onSearch: (term: string) => void;
}) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("activo");
  const [professional, setProfessional] = useState("");
  const [pagination, setPagination] = useState({ search, page: 0 });
  const [confirm, setConfirm] = useState<PatientRow | null>(null);
  const [notice, setNotice] = useState<{
    text: string;
    kind: "success" | "error";
    action?: ArchiveAction;
  } | null>(null);
  const page = pagination.search === search ? pagination.page : 0;
  const canArchive = role !== "administrativo";
  const ready = search.length !== 1;

  const professionals = useQuery({
    queryKey: ["professionals", organizationId],
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("organization_members")
        .select(
          "user_id, profiles!organization_members_user_id_fkey!inner(full_name)",
        )
        .eq("organization_id", organizationId)
        .in("role", ["admin", "nutricionista"])
        .is("archived_at", null)
        .abortSignal(signal);
      if (error) throw error;
      return data.sort((a, b) =>
        a.profiles.full_name.localeCompare(b.profiles.full_name, "es-AR"),
      );
    },
  });
  const patients = useQuery({
    queryKey: ["patients", organizationId, status, professional, search, page],
    enabled: ready,
    queryFn: async ({ signal }) => {
      const { data, count, error } = await client
        .rpc(
          "listar_pacientes",
          {
            p_organization_id: organizationId,
            p_status: status,
            ...(professional ? { p_professional_id: professional } : {}),
            ...(search ? { p_search: search } : {}),
          },
          { count: "exact" },
        )
        .order("last_name")
        .order("first_name")
        .order("id")
        .range(page * pageSize, (page + 1) * pageSize - 1)
        .abortSignal(signal);
      if (error) throw error;
      return {
        rows: data.filter((row): row is PatientRow => row.id !== null),
        count: count ?? 0,
      };
    },
  });

  const archive = useMutation({
    mutationFn: async ({ id, archive, expected }: ArchiveAction) => {
      const { data, error } = await client.rpc("cambiar_archivo_paciente", {
        p_organization_id: organizationId,
        p_patient_id: id,
        p_archive: archive,
        ...(expected ? { p_expected_archived_at: expected } : {}),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (stamp, action) => {
      setConfirm(null);
      setNotice(
        action.archive
          ? {
              kind: "success",
              text: "Paciente archivado.",
              action: stamp
                ? { id: action.id, archive: false, expected: stamp }
                : undefined,
            }
          : { kind: "success", text: "Paciente restaurado." },
      );
      await queryClient.invalidateQueries({
        queryKey: ["patients", organizationId],
      });
    },
    onError: () =>
      setNotice({
        kind: "error",
        text: "No pudimos cambiar el estado del paciente. Actualizá el listado y probá de nuevo.",
      }),
  });

  function setPage(next: number) {
    setPagination({ search, page: next });
  }

  const rows = patients.data?.rows ?? [];
  const selection = patients.data?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(selection / pageSize));
  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            onSearch(
              String(
                new FormData(event.currentTarget).get("search") ?? "",
              ).trim(),
            );
            setPage(0);
          }}
        >
          <div className="min-w-0 flex-1 basis-60">
            <Input
              key={search}
              label="Buscar por nombre, apellido o DNI"
              name="search"
              type="search"
              defaultValue={search}
              maxLength={160}
              autoComplete="off"
            />
          </div>
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
          {search && (
            <Button
              variant="secondary"
              onClick={() => {
                onSearch("");
                setPage(0);
              }}
            >
              Limpiar búsqueda
            </Button>
          )}
        </form>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Estado"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
          >
            {Object.entries(statuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            label="Profesional"
            value={professional}
            onChange={(event) => {
              setProfessional(event.target.value);
              setPage(0);
            }}
          >
            <option value="">Todos</option>
            {professionals.data?.map((item) => (
              <option key={item.user_id} value={item.user_id}>
                {item.profiles.full_name}
              </option>
            ))}
          </Select>
        </div>
        {professionals.isError && (
          <p role="alert" className="text-estado-error">
            No pudimos cargar el filtro de profesionales.{" "}
            <Button
              variant="secondary"
              onClick={() => void professionals.refetch()}
            >
              Reintentar
            </Button>
          </p>
        )}
        <Link to="/pacientes/nuevo" className={primaryLink}>
          Nuevo paciente
        </Link>
      </Card>

      {!ready ? (
        <p role="status">Ingresá al menos dos caracteres para buscar.</p>
      ) : patients.isPending ? (
        <p role="status">Cargando pacientes…</p>
      ) : patients.isError ? (
        <Card>
          <EmptyState
            title="No pudimos cargar los pacientes"
            action={
              <Button onClick={() => void patients.refetch()}>
                Reintentar
              </Button>
            }
          />
        </Card>
      ) : rows.length ? (
        <DataTable<PatientRow>
          caption="Listado de pacientes"
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              id: "patient",
              title: "Paciente",
              value: (row) => (
                <Link to={`/pacientes/${row.id}/ficha`}>
                  {row.first_name} {row.last_name}
                </Link>
              ),
            },
            {
              id: "age",
              title: "Edad",
              numeric: true,
              value: (row) => row.age_years,
            },
            {
              id: "status",
              title: "Estado",
              value: (row) =>
                statuses[row.status as keyof typeof statuses] ?? row.status,
            },
            {
              id: "professional",
              title: "Profesional",
              value: (row) => row.responsible_name,
            },
            ...(canArchive
              ? [
                  {
                    id: "first",
                    title: "Primera consulta",
                    value: (row: PatientRow) =>
                      row.first_consultation_on
                        ? formatDate(row.first_consultation_on)
                        : null,
                  },
                  {
                    id: "last",
                    title: "Última consulta",
                    value: (row: PatientRow) =>
                      row.last_consultation_on
                        ? formatDate(row.last_consultation_on)
                        : null,
                  },
                ]
              : []),
            {
              id: "next",
              title: "Próximo turno",
              value: (row) =>
                row.next_appointment_at
                  ? formatDateTime(row.next_appointment_at)
                  : null,
            },
            {
              id: "actions",
              title: "Acciones",
              value: (row) => (
                <div className="flex flex-wrap gap-2">
                  <Link
                    className="inline-flex min-h-touch items-center"
                    to={`/pacientes/${row.id}/editar`}
                  >
                    Editar
                    <span className="sr-only">
                      {" "}
                      a {row.first_name} {row.last_name}
                    </span>
                  </Link>
                  {canArchive &&
                    (row.status === "archivado" ? (
                      <Button
                        variant="secondary"
                        disabled={archive.isPending}
                        onClick={() => {
                          setNotice(null);
                          archive.mutate({ id: row.id, archive: false });
                        }}
                      >
                        Restaurar
                        <span className="sr-only">
                          {" "}
                          a {row.first_name} {row.last_name}
                        </span>
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        disabled={archive.isPending}
                        onClick={() => {
                          setNotice(null);
                          setConfirm(row);
                        }}
                      >
                        Archivar
                        <span className="sr-only">
                          {" "}
                          a {row.first_name} {row.last_name}
                        </span>
                      </Button>
                    ))}
                </div>
              ),
            },
          ]}
        />
      ) : (
        <Card>
          <EmptyState
            title={
              search
                ? "No encontramos pacientes para esta búsqueda"
                : status === "archivado"
                  ? "No hay pacientes archivados"
                  : "No hay pacientes para estos filtros"
            }
          >
            {search
              ? "Revisá cómo está escrito o probá con el DNI."
              : "Podés cambiar los filtros o cargar un paciente."}
          </EmptyState>
        </Card>
      )}

      {ready && patients.data && (pageCount > 1 || page > 0) && (
        <nav
          aria-label="Páginas de pacientes"
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <Button
            variant="secondary"
            disabled={page === 0}
            onClick={() => setPage(Math.min(page - 1, pageCount - 1))}
          >
            Anterior
          </Button>
          <p aria-live="polite">
            Página {page + 1} de {Math.max(page + 1, pageCount)}
          </p>
          <Button
            variant="secondary"
            disabled={page + 1 >= pageCount}
            onClick={() => setPage(page + 1)}
          >
            Siguiente
          </Button>
        </nav>
      )}

      <Dialog
        title={
          confirm
            ? `¿Archivar a ${confirm.first_name} ${confirm.last_name}?`
            : "Archivar paciente"
        }
        open={!!confirm}
        description="Podés restaurarlo desde el filtro Archivados."
        onClose={() => {
          if (!archive.isPending) setConfirm(null);
        }}
      >
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            data-initial-focus
            disabled={archive.isPending}
            onClick={() => setConfirm(null)}
          >
            Cancelar
          </Button>
          <Button
            disabled={archive.isPending}
            onClick={() => {
              if (confirm) archive.mutate({ id: confirm.id, archive: true });
            }}
          >
            Archivar paciente
          </Button>
        </div>
        {notice?.kind === "error" && (
          <p role="alert" className="mt-3 text-estado-error">
            {notice.text}
          </p>
        )}
      </Dialog>
      {notice && !confirm && (
        <Toast
          message={{
            ...notice,
            action: notice.action && {
              label: "Deshacer",
              run: () => {
                if (notice.action) archive.mutate(notice.action);
              },
            },
          }}
          onDismiss={() => setNotice(null)}
        />
      )}
    </div>
  );
}
