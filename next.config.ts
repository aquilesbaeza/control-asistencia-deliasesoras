import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Versión publicada: la app abierta la compara con la del servidor y se recarga sola al cambiar.
  // Los modelos del lector no cambian de contenido sin cambiar de nombre: se bajan una sola vez.
  headers: async () => [{ source: "/ocr/:f*", headers: [{ key: "cache-control", value: "public, max-age=31536000, immutable" }] }],
  env: { VERSION_APP: process.env.VERCEL_GIT_COMMIT_SHA ?? "" },
};

export default nextConfig;
