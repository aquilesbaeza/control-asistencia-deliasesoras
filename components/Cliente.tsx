"use client";

import { useEffect } from "react";
import { iniciarApp } from "@/lib/cliente/app";

/** Solo la estructura; las pantallas las dibuja lib/cliente. */
export default function Cliente() {
  useEffect(iniciarApp, []);
  return (
    <>
      <div id="app" />
      <div id="menu" role="dialog" aria-label="Estatus del día" />
      <div id="velo" />
      <div id="hoja" role="dialog" aria-modal="true" />
      <div id="fotos" role="dialog" aria-modal="true" aria-label="Fotos de marcas" />
      <input id="subefotos" type="file" accept="image/*" multiple hidden />
      <dialog id="lista" />
      <div id="aviso" role="status" />
      <div id="tip" aria-hidden="true" />
      <div id="inicio">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/trixo.png" alt="Trixo" width={248} height={124} />
      </div>
    </>
  );
}
