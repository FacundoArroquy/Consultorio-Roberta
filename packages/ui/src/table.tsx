import type { Key, ReactNode } from "react";

type Column<Row> = {
  id: string;
  title: string;
  numeric?: boolean;
  value: (row: Row) => ReactNode;
};

const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 20 });

function showValue(value: ReactNode) {
  if (value == null || (typeof value === "number" && !Number.isFinite(value))) {
    return <span aria-label="sin dato">—</span>;
  }
  return typeof value === "number"
    ? decimal.format(value).replace("-", "−")
    : value;
}

export function DataTable<Row>({
  caption,
  rows,
  columns,
  rowKey,
  comparison = false,
}: {
  caption: string;
  rows: readonly Row[];
  columns: readonly Column<Row>[];
  rowKey: (row: Row) => Key;
  comparison?: boolean;
}) {
  return (
    <div
      role={comparison ? "region" : undefined}
      aria-label={comparison ? caption : undefined}
      tabIndex={comparison ? 0 : undefined}
      className={
        comparison
          ? "overflow-x-auto rounded-card border border-nf-linea focus-visible:outline"
          : ""
      }
    >
      <table role="table" className="w-full border-collapse text-body">
        <caption className="sr-only">{caption}</caption>
        <thead
          role="rowgroup"
          className={comparison ? "bg-nf-crema" : "max-sm:sr-only bg-nf-crema"}
        >
          <tr role="row">
            {columns.map((column, index) => (
              <th
                key={column.id}
                role="columnheader"
                scope="col"
                className={`p-3 font-bold
                ${column.numeric ? "text-right" : "text-left"}
                ${comparison && index === 0 ? "sticky left-0 bg-nf-crema" : ""}`}
              >
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className={comparison ? "" : "max-sm:block"}>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              role="row"
              className={
                comparison
                  ? "border-t border-nf-linea hover:bg-nf-crema"
                  : "border-nf-linea hover:bg-nf-crema sm:border-t max-sm:mb-2 max-sm:block max-sm:rounded-card max-sm:border max-sm:bg-nf-blanco"
              }
            >
              {columns.map((column, index) => (
                <td
                  key={column.id}
                  role="cell"
                  className={`p-3
                  ${column.numeric ? "text-right tabular-nums" : "text-left"}
                  ${comparison && index === 0 ? "sticky left-0 bg-nf-blanco" : ""}
                  ${comparison ? "" : "max-sm:flex max-sm:justify-between max-sm:gap-3"}`}
                >
                  {!comparison && (
                    <span
                      aria-hidden="true"
                      className="text-left font-bold sm:hidden"
                    >
                      {column.title}
                    </span>
                  )}
                  <span>{showValue(column.value(row))}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
