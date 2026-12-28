import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Send /api/* to the Express server: the browser sees one origin, so there is
  // no CORS setup and the httpOnly refresh cookie is sent automatically
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_URL ?? "http://localhost:5000"}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
