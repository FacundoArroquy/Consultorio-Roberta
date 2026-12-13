import { describe, expect, it } from "vitest";
import { hasExchanges, sortExchanges } from "./exchanges-logic";

const base = {
  exchanges_distribution: null,
  exchanges_document_id: null,
  plan_date: "2026-12-01",
  version_number: 1,
};

describe("intercambios", () => {
  it("solo cuenta versiones con texto o archivo", () => {
    expect(hasExchanges(base)).toBe(false);
    expect(hasExchanges({ ...base, exchanges_distribution: "  " })).toBe(false);
    expect(hasExchanges({ ...base, exchanges_distribution: "3 lácteos" })).toBe(
      true,
    );
    expect(hasExchanges({ ...base, exchanges_document_id: "d1" })).toBe(true);
  });

  it("ordena de la más reciente a la más antigua", () => {
    const rows = [
      {
        ...base,
        exchanges_distribution: "a",
        plan_date: "2026-11-01",
        version_number: 1,
      },
      {
        ...base,
        exchanges_distribution: "b",
        plan_date: "2026-12-01",
        version_number: 1,
      },
      {
        ...base,
        exchanges_distribution: "c",
        plan_date: "2026-12-01",
        version_number: 2,
      },
      base,
    ];
    expect(
      sortExchanges(rows).map((row) => row.exchanges_distribution),
    ).toEqual(["c", "b", "a"]);
  });
});
