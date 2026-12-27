import type {NextConfig} from "next";

// Where the Next.js server forwards /api/* when the site proxies the API.
// Setting API_PROXY_TARGET on the host is what turns the proxy on.
const API_PROXY_TARGET = (
  process.env.API_PROXY_TARGET ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000"
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Proxy the API through this site so the browser only ever talks to one
  // origin. That removes CORS entirely and keeps the session cookie first-party.
  async rewrites() {
    return [{source: "/api/:path*", destination: `${API_PROXY_TARGET}/api/:path*`}];
  },
  // Windows can reject concurrent writes to newly-created nested chunk folders.
  // A single in-process compiler keeps local and CI builds deterministic.
  experimental: {
    cpus: 1,
    webpackBuildWorker: false,
  },
};

export default nextConfig;

