import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App, createAppRouter } from "./auth/app";
import { createAuthClient } from "./auth/client";
import "./styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Falta el contenedor de la aplicación.");
}

const router = createAppRouter(createAuthClient());
createRoot(root).render(
  <StrictMode>
    <App router={router} />
  </StrictMode>,
);
