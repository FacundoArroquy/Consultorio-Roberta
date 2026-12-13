import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer";
import { formatDate } from "@nutrifree/ui";
import type { TableReportSnapshot } from "./report-model";

const verde = "#183B33";
const terracota = "#8E4B28";
const linea = "#D9D2BC";
const gris = "#5C6660";

const styles = StyleSheet.create({
  page: {
    padding: 32,
    paddingBottom: 52,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: verde,
  },
  header: { backgroundColor: verde, color: "#F7F4E9", padding: 12 },
  brand: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  credentials: { fontSize: 9, marginTop: 3 },
  accent: { height: 3, backgroundColor: terracota, marginBottom: 14 },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 3 },
  meta: { color: gris, marginBottom: 10 },
  headRow: {
    flexDirection: "row",
    backgroundColor: "#F7F4E9",
    borderBottom: `1 solid ${verde}`,
  },
  row: { flexDirection: "row", borderBottom: `1 solid ${linea}` },
  first: { padding: 4, flex: 2.5 },
  cell: { padding: 4, flex: 1, textAlign: "right" },
  note: { marginTop: 8, color: gris, fontSize: 8 },
  signature: {
    marginTop: 36,
    width: 220,
    borderTop: `1 solid ${verde}`,
    paddingTop: 4,
  },
  footer: {
    position: "absolute",
    bottom: 22,
    left: 32,
    right: 32,
    color: gris,
    fontSize: 8,
  },
});

/** Marco común de los informes A4: marca, profesional, paciente, fecha, firma y pie con páginas. */
export function ReportShell({
  snapshot,
  children,
}: {
  snapshot: Pick<
    TableReportSnapshot,
    "title" | "header" | "patient_name" | "generated_on"
  >;
  children: React.ReactNode;
}) {
  const { header } = snapshot;
  return (
    <Document title={snapshot.title} author={header.professional}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <View style={styles.header} fixed>
          <Text style={styles.brand}>NutriFree</Text>
          <Text style={styles.credentials}>
            {[
              header.professional,
              header.license,
              header.certification,
              header.social,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
        <View style={styles.accent} fixed />
        <Text style={styles.title}>{snapshot.title}</Text>
        <Text style={styles.meta}>
          {snapshot.patient_name} · Emitido el{" "}
          {formatDate(snapshot.generated_on)}
        </Text>
        {children}
        <View style={styles.signature} wrap={false}>
          <Text>{header.professional}</Text>
          <Text style={{ color: gris }}>
            {[header.license, header.certification].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}

function TableReport({ snapshot }: { snapshot: TableReportSnapshot }) {
  return (
    <ReportShell snapshot={snapshot}>
      <View style={styles.headRow} fixed>
        <Text style={[styles.first, { fontFamily: "Helvetica-Bold" }]}>
          Indicador
        </Text>
        {snapshot.columns.map((column) => (
          <Text
            key={column}
            style={[styles.cell, { fontFamily: "Helvetica-Bold" }]}
          >
            {column}
          </Text>
        ))}
      </View>
      {snapshot.rows.map((row) => (
        <View key={row.label} style={styles.row} wrap={false}>
          <Text style={styles.first}>{row.label}</Text>
          {row.cells.map((cell, index) => (
            <Text key={snapshot.columns[index]} style={styles.cell}>
              {cell}
            </Text>
          ))}
        </View>
      ))}
      {snapshot.notes.map((note) => (
        <Text key={note} style={styles.note}>
          {note}
        </Text>
      ))}
    </ReportShell>
  );
}

export function renderTableReport(
  snapshot: TableReportSnapshot,
): Promise<Blob> {
  return pdf(<TableReport snapshot={snapshot} />).toBlob();
}
