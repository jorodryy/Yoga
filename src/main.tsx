import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { PuertaAcceso } from "./componentes/PantallaAcceso";
import "./estilos.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PuertaAcceso>
      <App />
    </PuertaAcceso>
  </StrictMode>
);
