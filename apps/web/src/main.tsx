import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Falta el contenedor de la aplicación.");
}

createRoot(root).render(
  <StrictMode>
    <main className="grid min-h-dvh place-items-center bg-stone-50 px-4 text-stone-900">
      <h1 className="text-3xl font-semibold">Consultorio NutriFree</h1>
    </main>
  </StrictMode>,
);
