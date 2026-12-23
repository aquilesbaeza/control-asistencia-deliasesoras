import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Versión publicada: la app abierta la compara con la del servidor y se recarga sola al cambiar.
  env: { VERSION_APP: process.env.VERCEL_GIT_COMMIT_SHA ?? "" },
};

export default nextConfig;
