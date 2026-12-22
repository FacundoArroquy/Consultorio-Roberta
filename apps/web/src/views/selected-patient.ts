import { useSyncExternalStore } from "react";

/** Solo se recuerda el identificador del paciente elegido, nunca sus datos. */
const key = (organizationId: string) => `nf-paciente:${organizationId}`;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSelectedPatient(organizationId: string) {
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key(organizationId)) ?? "",
  );
}

export function rememberPatient(organizationId: string, patientId: string) {
  if (patientId) localStorage.setItem(key(organizationId), patientId);
  else localStorage.removeItem(key(organizationId));
  listeners.forEach((listener) => listener());
}
