import type { NextConfig } from "next";
import { readBasePath } from "./lib/base-path.mjs";

const basePath = readBasePath(process.env.BASE_PATH);

const dev = process.env.NODE_ENV !== "production";
// Next.js puts small inline scripts in static pages, so 'unsafe-inline' stays until
// pages are rendered per request with a nonce (see docs/DECISIONS.md, D7).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
// The 3D game unpacks models with WebAssembly and reads their pictures from memory. Only /play/ may do that.
const playCsp = csp.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'").replace("connect-src 'self'", "connect-src 'self' blob:").replace("img-src 'self'", "img-src 'self' blob:");

const nextConfig: NextConfig = {
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // Every page is static and each unknown address must be a real 404 (D3).
  cacheComponents: false,
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  redirects: async () => [{ source: "/", destination: "/en", permanent: false }],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
    { source: "/play/:path*", headers: [{ key: "Content-Security-Policy", value: playCsp }] },
  ],
};

export default nextConfig;
