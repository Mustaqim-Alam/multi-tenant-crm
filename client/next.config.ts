import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */

  // Send /api/ to the express server: the browser sees one origin, so no CORS issues
  //Setup and refresh cookies on the client side, and then send them to the server with each request
  async rewrites() {
  return [
    {
      source: "/api/:path*",                                                        // was "/api/:path"
      destination: `${process.env.API_URL ?? "http://localhost:5000"}/api/:path*`,  // was ":path " (stray space)
    },
  ];
},
};

export default nextConfig;
