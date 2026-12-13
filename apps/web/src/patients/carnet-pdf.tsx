import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer";
import { formatDate } from "@nutrifree/ui";
import type { CarnetSnapshot } from "./carnet-snapshot";

const verde = "#183B33";
const terracota = "#8E4B28";
const linea = "#D9D2BC";

const styles = StyleSheet.create({
  page: {
    padding: 36,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: verde,
  },
  header: {
    backgroundColor: verde,
    color: "#F7F4E9",
    padding: 14,
    marginBottom: 4,
  },
  brand: { fontSize: 20, fontFamily: "Helvetica-Bold" },
  accent: { height: 3, backgroundColor: terracota, marginBottom: 16 },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  meta: { color: "#5C6660", marginBottom: 14 },
  row: { flexDirection: "row", borderBottom: `1 solid ${linea}` },
  headRow: {
    flexDirection: "row",
    backgroundColor: "#F7F4E9",
    borderBottom: `1 solid ${verde}`,
  },
  cell: { padding: 5, fontSize: 9 },
  head: { padding: 5, fontSize: 9, fontFamily: "Helvetica-Bold" },
  method: { marginTop: 14, color: "#5C6660", fontSize: 9 },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    color: "#5C6660",
    fontSize: 8,
  },
});

const weight = (id: string) =>
  id === "notas" ? 3 : id === "fecha" ? 1.4 : 1.2;

function CarnetDocument({ snapshot }: { snapshot: CarnetSnapshot }) {
  const columns = [{ id: "fecha", title: "Fecha" }, ...snapshot.columns];
  const align = (id: string) =>
    id === "notas" || id === "fecha" ? "left" : "right";
  return (
    <Document title="Carnet de controles" author="NutriFree">
      <Page size="A4" style={styles.page}>
        <View style={styles.header} fixed>
          <Text style={styles.brand}>NutriFree</Text>
        </View>
        <View style={styles.accent} fixed />
        <Text style={styles.title}>Carnet de controles</Text>
        <Text style={styles.meta}>
          {snapshot.patient_name} · Emitido el{" "}
          {formatDate(snapshot.generated_on)}
        </Text>
        <View style={styles.headRow} fixed>
          {columns.map((column) => (
            <Text
              key={column.id}
              style={[
                styles.head,
                { flex: weight(column.id), textAlign: align(column.id) },
              ]}
            >
              {column.title}
            </Text>
          ))}
        </View>
        {snapshot.rows.map((row) => (
          <View key={row.consultation_id} style={styles.row} wrap={false}>
            <Text style={[styles.cell, { flex: weight("fecha") }]}>
              {row.date}
            </Text>
            {snapshot.columns.map((column) => (
              <Text
                key={column.id}
                style={[
                  styles.cell,
                  { flex: weight(column.id), textAlign: align(column.id) },
                ]}
              >
                {row.cells[column.id] ?? ""}
              </Text>
            ))}
          </View>
        ))}
        {snapshot.method && (
          <Text style={styles.method}>{snapshot.method}</Text>
        )}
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

export function renderCarnetPdf(snapshot: CarnetSnapshot): Promise<Blob> {
  return pdf(<CarnetDocument snapshot={snapshot} />).toBlob();
}
