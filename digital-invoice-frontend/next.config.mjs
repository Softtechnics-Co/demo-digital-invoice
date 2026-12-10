/** @type {import('next').NextConfig} */

// The real backend URL (Vercel env: NEXT_PUBLIC_API_URL). The browser only talks to the frontend's
// own domain (/api/...), and Next.js forwards the request to the backend.
// This way the login cookie is set on the frontend's domain
// (first-party), so middleware can read it and cross-site cookie blocking does not apply.
const BACKEND_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");

const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
