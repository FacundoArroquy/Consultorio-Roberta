import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer";
import { formatDate } from "@nutrifree/ui";
import type { ReportSnapshot } from "./report-snapshot";

const verde = "#183B33";
const terracota = "#8E4B28";
const linea = "#D9D2BC";
const gris = "#5C6660";

const styles = StyleSheet.create({
  page: {
    padding: 36,
    paddingBottom: 56,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: verde,
  },
  header: { backgroundColor: verde, color: "#F7F4E9", padding: 14 },
  brand: { fontSize: 20, fontFamily: "Helvetica-Bold" },
  credentials: { fontSize: 9, marginTop: 3 },
  accent: { height: 3, backgroundColor: terracota, marginBottom: 14 },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  meta: { color: gris, marginBottom: 10 },
  section: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    marginTop: 12,
    marginBottom: 4,
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  pair: {
    width: "50%",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingRight: 14,
    paddingVertical: 2,
    borderBottom: `1 solid ${linea}`,
  },
  row: { flexDirection: "row", borderBottom: `1 solid ${linea}` },
  headRow: {
    flexDirection: "row",
    backgroundColor: "#F7F4E9",
    borderBottom: `1 solid ${verde}`,
  },
  cell: { padding: 4, fontSize: 9 },
  head: { padding: 4, fontSize: 9, fontFamily: "Helvetica-Bold" },
  muted: { color: gris, fontSize: 9 },
  signature: {
    marginTop: 40,
    width: 220,
    borderTop: `1 solid ${verde}`,
    paddingTop: 4,
  },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    color: gris,
    fontSize: 8,
  },
});

function ReportDocument({ snapshot }: { snapshot: ReportSnapshot }) {
  const { header } = snapshot;
  return (
    <Document title="Informe antropométrico" author={header.professional}>
      <Page size="A4" style={styles.page}>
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
        <Text style={styles.title}>Informe antropométrico</Text>
        <Text style={styles.meta}>
          {snapshot.patient_name} · Evaluación del{" "}
          {formatDate(snapshot.assessed_on)}
          {snapshot.sport ? ` · ${snapshot.sport}` : ""}
        </Text>

        {snapshot.measurements.map((group) => (
          <View key={group.title} wrap={false}>
            <Text style={styles.section}>{group.title}</Text>
            <View style={styles.grid}>
              {group.rows.map((row) => (
                <View key={row.label} style={styles.pair}>
                  <Text>{row.label}</Text>
                  <Text>{row.value}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}

        <Text style={styles.section}>Índices y sumatorias</Text>
        <View style={styles.grid}>
          {snapshot.summary.map((row) => (
            <View key={row.label} style={styles.pair}>
              <Text>{row.label}</Text>
              <Text>{row.value}</Text>
            </View>
          ))}
        </View>

        {snapshot.results.length > 0 && (
          <View wrap={false}>
            <Text style={styles.section}>Resultados y métodos</Text>
            {snapshot.results.map((row) => (
              <View key={`${row.label}${row.method}`} style={styles.row}>
                <Text style={[styles.cell, { flex: 2 }]}>{row.label}</Text>
                <Text style={[styles.cell, { flex: 1, textAlign: "right" }]}>
                  {row.value}
                </Text>
                <Text style={[styles.cell, { flex: 2 }]}>{row.method}</Text>
              </View>
            ))}
          </View>
        )}

        {snapshot.comparison.rows.length > 0 &&
          snapshot.comparison.columns.length > 1 && (
            <View wrap={false}>
              <Text style={styles.section}>
                Comparación con evaluaciones previas
              </Text>
              <View style={styles.headRow}>
                <Text style={[styles.head, { flex: 3 }]}>Indicador</Text>
                {snapshot.comparison.columns.map((column) => (
                  <Text
                    key={column}
                    style={[styles.head, { flex: 1.5, textAlign: "right" }]}
                  >
                    {column}
                  </Text>
                ))}
              </View>
              {snapshot.comparison.rows.map((row) => (
                <View key={row.label} style={styles.row}>
                  <Text style={[styles.cell, { flex: 3 }]}>{row.label}</Text>
                  {row.cells.map((cell, index) => (
                    <Text
                      key={snapshot.comparison.columns[index]}
                      style={[styles.cell, { flex: 1.5, textAlign: "right" }]}
                    >
                      {cell}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          )}

        {snapshot.goals.length > 0 && (
          <View wrap={false}>
            <Text style={styles.section}>Objetivos</Text>
            {snapshot.goals.map((goal) => (
              <Text key={goal}>• {goal}</Text>
            ))}
          </View>
        )}

        {snapshot.observations && (
          <View wrap={false}>
            <Text style={styles.section}>Observaciones</Text>
            <Text>{snapshot.observations}</Text>
          </View>
        )}

        <View style={styles.signature} wrap={false}>
          <Text>{header.professional}</Text>
          <Text style={styles.muted}>
            {[header.license, header.certification].filter(Boolean).join(" · ")}
          </Text>
        </View>

        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Emitido el ${formatDate(snapshot.generated_on)} · Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}

export function renderReportPdf(snapshot: ReportSnapshot): Promise<Blob> {
  return pdf(<ReportDocument snapshot={snapshot} />).toBlob();
}
