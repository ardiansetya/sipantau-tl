import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } },
  },
  serverExternalPackages: ["@react-pdf/renderer"],
  experimental: {
    // up to 5 files of 10 MB plus form fields
    serverActions: { bodySizeLimit: "52mb" },
    proxyClientMaxBodySize: "52mb",
  },
};

export default nextConfig;
