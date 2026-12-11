import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./auth/app";
import { createAuthClient } from "./auth/client";
import "./styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Falta el contenedor de la aplicación.");
}

const client = createAuthClient();
createRoot(root).render(
  <StrictMode>
    <App client={client} />
  </StrictMode>,
);
