import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Pin the workspace root so a parent-directory lockfile on a developer's
  // machine can't make Turbopack infer the wrong root.
  turbopack: {
    root: path.join(__dirname),
  },
  // pdfkit ships its AFM font metrics as data files; keep it external so the
  // server bundle resolves them from node_modules at runtime.
  serverExternalPackages: ["pdfkit"],
};

export default nextConfig;
