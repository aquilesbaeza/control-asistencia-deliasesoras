"use client";

import { useEffect } from "react";
import { iniciarApp } from "@/lib/cliente/app";

/** Estructura de la pantalla; todo lo demás lo dibuja lib/cliente/app.ts. */
export default function Cliente() {
  useEffect(() => {
    iniciarApp();
  }, []);
  return (
    <div className="stage">
      <div className="phone" id="phone">
        <div className="splash" id="splash" aria-label="Pantalla de bienvenida">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="TRIXO" />
          <div className="bien">
            <h2>¡Bienvenida, Nuria!</h2>
            <h1>Control de asistencia de deliasesoras</h1>
          </div>
          <button className="entrar" id="entrar">
            Entrar
          </button>
        </div>
        <div id="app" style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }} />
        <div className="vel" id="vel" />
        <div className="hoja" id="hoja" />
        <div className="toast" id="toast" role="status" />
      </div>
    </div>
  );
}
