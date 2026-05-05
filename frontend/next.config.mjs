/** @type {import('next').NextConfig} */
const backendOrigin = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

// Do not set `output: "standalone"` here: Next warns that `next start` does not work correctly with standalone,
// which breaks `/api/v1` → backend rewrites. Use Docker/CI to add standalone only when needed.
const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;

