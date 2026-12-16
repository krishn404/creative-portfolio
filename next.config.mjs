const canonicalOrigin = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.kantcancook.xyz").replace(/\/$/, "")
const legacyHosts = ["art.krixnx.xyz", "www.art.krixnx.xyz"]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Align with metadata canonical URLs (no trailing slash on paths).
  trailingSlash: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  async redirects() {
    return legacyHosts.map((host) => ({
      // Google verifies ownership at this exact URL on the legacy host.
      source: "/:path((?!googleaa7f108a2836fd29\\.html$).*)",
      has: [{ type: "host", value: host }],
      destination: `${canonicalOrigin}/:path*`,
      permanent: true,
    }))
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "uxwing.com",
      },
    ],
  },
}

export default nextConfig
