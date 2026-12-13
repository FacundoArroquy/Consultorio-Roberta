import { describe, expect, it } from "vitest";
import type { Tables } from "@nutrifree/types";
import { currentDocuments, versionChain } from "./documents";

const document = (id: string, previous: string | null, version: number) =>
  ({
    id,
    previous_version_id: previous,
    version_number: version,
  }) as Tables<"documents">;

describe("versiones de documentos", () => {
  const v1 = document("v1", null, 1);
  const v2 = document("v2", "v1", 2);
  const other = document("otro", null, 1);
  const all = [v2, v1, other];

  it("muestra solo la versión vigente de cada documento", () => {
    expect(currentDocuments(all).map((entry) => entry.id)).toEqual([
      "v2",
      "otro",
    ]);
  });

  it("recorre el historial de la más nueva a la más antigua", () => {
    expect(versionChain(v2, all).map((entry) => entry.id)).toEqual([
      "v2",
      "v1",
    ]);
    expect(versionChain(other, all)).toHaveLength(1);
  });
});
