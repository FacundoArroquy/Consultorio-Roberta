import { describe, expect, it } from "vitest";
// @ts-expect-error módulo .mjs sin tipos
import { backupDate, selectExpired } from "./backup-retention.mjs";

const key = (kind: string, day: string) =>
  `${kind}-${day}T030000Z.${kind === "db" ? "dump" : "tar"}.gpg`;
const NOW = new Date("2026-12-13T12:00:00Z");

describe("retención de respaldos", () => {
  it("lee la fecha del nombre y descarta lo que no es un respaldo", () => {
    expect(backupDate(key("db", "20261201"))?.toISOString()).toBe(
      "2026-12-01T00:00:00.000Z",
    );
    expect(backupDate("notas.txt")).toBeNull();
  });

  it("conserva 30 días, el primero de cada mes y borra el resto", () => {
    const keys = [
      key("db", "20261212"), // reciente
      key("db", "20261115"), // 28 días: reciente
      key("db", "20261101"), // 42 días, primero de noviembre: se queda
      key("db", "20261102"), // 41 días, no es el primero del mes: se borra
      key("db", "20260301"), // primero de marzo, dentro de 12 meses: se queda
      key("db", "20260302"), // se borra
      key("db", "20251101"), // más de 12 meses: se borra
      "notas.txt",
    ];
    expect(selectExpired(keys, NOW)).toEqual([
      key("db", "20251101"),
      key("db", "20260302"),
      key("db", "20261102"),
    ]);
  });

  it("trata db y storage por separado", () => {
    const keys = [
      key("db", "20261001"),
      key("storage", "20261002"),
      key("storage", "20261003"),
    ];
    expect(selectExpired(keys, NOW)).toEqual([key("storage", "20261003")]);
  });
});
