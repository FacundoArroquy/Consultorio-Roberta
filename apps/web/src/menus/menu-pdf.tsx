import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer";
import type { ReportHeader } from "../reports/report-model";
import { DAYS, MEALS, cellKey, cellLines } from "./menus-logic";
import type { Cell } from "./menus-logic";

const verde = "#183B33";
const linea = "#D9D2BC";
const gris = "#5C6660";

const styles = StyleSheet.create({
  page: { padding: 24, fontFamily: "Helvetica", fontSize: 8, color: verde },
  header: {
    backgroundColor: verde,
    color: "#F7F4E9",
    padding: 8,
    marginBottom: 8,
  },
  brand: { fontSize: 14, fontFamily: "Helvetica-Bold" },
  title: { fontSize: 12, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  meta: { color: gris, marginBottom: 6 },
  row: { flexDirection: "row", borderBottom: `1 solid ${linea}` },
  head: { backgroundColor: "#F7F4E9", fontFamily: "Helvetica-Bold" },
  first: { width: 54, padding: 3, fontFamily: "Helvetica-Bold" },
  cell: { flex: 1, padding: 3, borderLeft: `1 solid ${linea}` },
  footer: {
    position: "absolute",
    bottom: 14,
    left: 24,
    right: 24,
    color: gris,
  },
});

export async function menuPdf({
  name,
  category,
  notes,
  hideQuantities,
  header,
  cells,
}: {
  name: string;
  category: string | null;
  notes: string | null;
  hideQuantities: boolean;
  header: ReportHeader;
  cells: Map<string, Cell>;
}): Promise<Blob> {
  return pdf(
    <Document title={name} author={header.professional}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.brand}>NutriFree</Text>
          <Text>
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
        <Text style={styles.title}>{name}</Text>
        <Text style={styles.meta}>
          {[
            category,
            hideQuantities ? "Menú complementario (sin cantidades)" : null,
            notes,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <View style={[styles.row, styles.head]}>
          <Text style={styles.first}> </Text>
          {DAYS.map((day) => (
            <Text key={day} style={styles.cell}>
              {day}
            </Text>
          ))}
        </View>
        {MEALS.map(([meal, label]) => (
          <View key={meal} style={styles.row} wrap={false}>
            <Text style={styles.first}>{label}</Text>
            {DAYS.map((day, index) => (
              <View key={day} style={styles.cell}>
                {cellLines(
                  cells.get(cellKey(index + 1, meal)),
                  hideQuantities,
                ).map((line) => (
                  <Text key={line}>{line}</Text>
                ))}
              </View>
            ))}
          </View>
        ))}
        <Text style={styles.footer} fixed>
          Material de referencia: no reemplaza la indicación individual de la
          profesional.
        </Text>
      </Page>
    </Document>,
  ).toBlob();
}
