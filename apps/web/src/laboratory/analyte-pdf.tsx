import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer";
import { formatDate } from "@nutrifree/ui";

const verde = "#183B33";
const terracota = "#8E4B28";
const linea = "#D9D2BC";

const styles = StyleSheet.create({
  page: { padding: 28, fontFamily: "Helvetica", fontSize: 9, color: verde },
  header: { backgroundColor: verde, color: "#F7F4E9", padding: 12 },
  brand: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  accent: { height: 3, backgroundColor: terracota, marginBottom: 14 },
  title: { fontSize: 13, fontFamily: "Helvetica-Bold", marginBottom: 3 },
  meta: { color: "#5C6660", marginBottom: 10 },
  headRow: {
    flexDirection: "row",
    backgroundColor: "#F7F4E9",
    borderBottom: `1 solid ${verde}`,
  },
  row: { flexDirection: "row", borderBottom: `1 solid ${linea}` },
  cell: { padding: 4, flex: 1 },
  first: { padding: 4, flex: 2 },
  note: { marginTop: 10, color: "#5C6660", fontSize: 8 },
});

type Table = {
  patientName: string;
  columns: string[];
  rows: { label: string; cells: string[] }[];
};

function LaboratoryDocument({ patientName, columns, rows }: Table) {
  return (
    <Document title="Comparativa de estudios" author="NutriFree">
      <Page size="A4" orientation="landscape" style={styles.page}>
        <View style={styles.header} fixed>
          <Text style={styles.brand}>NutriFree</Text>
        </View>
        <View style={styles.accent} fixed />
        <Text style={styles.title}>Comparativa de estudios de laboratorio</Text>
        <Text style={styles.meta}>
          {patientName} · Emitido el{" "}
          {formatDate(
            new Intl.DateTimeFormat("en-CA", {
              timeZone: "America/Argentina/Buenos_Aires",
            }).format(new Date()),
          )}
        </Text>
        <View style={styles.headRow} fixed>
          <Text style={[styles.first, { fontFamily: "Helvetica-Bold" }]}>
            Analito
          </Text>
          {columns.map((column) => (
            <Text
              key={column}
              style={[styles.cell, { fontFamily: "Helvetica-Bold" }]}
            >
              {column}
            </Text>
          ))}
        </View>
        {rows.map((row) => (
          <View key={row.label} style={styles.row} wrap={false}>
            <Text style={styles.first}>{row.label}</Text>
            {row.cells.map((cell, index) => (
              <Text key={columns[index]} style={styles.cell}>
                {cell}
              </Text>
            ))}
          </View>
        ))}
        <Text style={styles.note}>
          * Fuera de la referencia informada por el laboratorio. Los valores se
          muestran como figuran en el informe original.
        </Text>
      </Page>
    </Document>
  );
}

export async function downloadLaboratoryPdf(table: Table) {
  const blob = await pdf(<LaboratoryDocument {...table} />).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "comparativa-estudios.pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
