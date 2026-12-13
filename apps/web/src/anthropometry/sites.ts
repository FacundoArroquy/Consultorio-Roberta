export type Site = {
  site: string;
  label: string;
  group: "basica" | "pliegue" | "perimetro" | "diametro";
  unit: "kg" | "cm" | "mm";
};

export const sites: Site[] = [
  { site: "peso", label: "Peso", group: "basica", unit: "kg" },
  { site: "talla", label: "Talla", group: "basica", unit: "cm" },
  {
    site: "talla_sentada",
    label: "Talla sentada",
    group: "basica",
    unit: "cm",
  },
  { site: "pliegue_triceps", label: "Tríceps", group: "pliegue", unit: "mm" },
  {
    site: "pliegue_subescapular",
    label: "Subescapular",
    group: "pliegue",
    unit: "mm",
  },
  { site: "pliegue_biceps", label: "Bíceps", group: "pliegue", unit: "mm" },
  {
    site: "pliegue_cresta_iliaca",
    label: "Cresta ilíaca",
    group: "pliegue",
    unit: "mm",
  },
  {
    site: "pliegue_supraespinal",
    label: "Supraespinal",
    group: "pliegue",
    unit: "mm",
  },
  {
    site: "pliegue_abdominal",
    label: "Abdominal",
    group: "pliegue",
    unit: "mm",
  },
  {
    site: "pliegue_muslo_anterior",
    label: "Muslo anterior",
    group: "pliegue",
    unit: "mm",
  },
  {
    site: "pliegue_pantorrilla_medial",
    label: "Pantorrilla medial",
    group: "pliegue",
    unit: "mm",
  },
  {
    site: "perimetro_brazo_relajado",
    label: "Brazo relajado",
    group: "perimetro",
    unit: "cm",
  },
  {
    site: "perimetro_brazo_flexionado_contraido",
    label: "Brazo flexionado y contraído",
    group: "perimetro",
    unit: "cm",
  },
  {
    site: "perimetro_cintura_minima",
    label: "Cintura mínima",
    group: "perimetro",
    unit: "cm",
  },
  {
    site: "perimetro_cadera_maxima",
    label: "Cadera máxima",
    group: "perimetro",
    unit: "cm",
  },
  {
    site: "perimetro_pantorrilla_maxima",
    label: "Pantorrilla máxima",
    group: "perimetro",
    unit: "cm",
  },
  {
    site: "perimetro_muslo_medio",
    label: "Muslo medio (si aplica)",
    group: "perimetro",
    unit: "cm",
  },
  {
    site: "diametro_humero_biepicondilar",
    label: "Húmero biepicondilar",
    group: "diametro",
    unit: "cm",
  },
  {
    site: "diametro_femur_biepicondilar",
    label: "Fémur biepicondilar",
    group: "diametro",
    unit: "cm",
  },
];

export const siteGroups = [
  { group: "basica", title: "Medidas básicas" },
  { group: "pliegue", title: "Pliegues cutáneos (mm)" },
  { group: "perimetro", title: "Perímetros (cm)" },
  { group: "diametro", title: "Diámetros (cm)" },
] as const;

export const activityLevels = ["A", "B", "C", "D", "E"] as const;
