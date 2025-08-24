/** @type {import('next').NextConfig} */
/**
 * Next.js config for Quest Moderator
 *
 * - images.remotePatterns:
 *   Allow <Image> to load files hosted on Firebase Storage.
 *   We include both classic and newer Firebase Storage hostnames.
 *
 * - images.unoptimized:
 *   Keeping it `true` for now so Next.js doesn’t run the image optimizer.
 *   If you later want Next to optimize images, set this to `false`
 *   (and keep remotePatterns so external hosts are still allowed).
 */
const nextConfig = {
  eslint: {
    // Don’t block builds on ESLint warnings/errors (useful in early MVP).
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Don’t block builds on TS errors (flip to false as code stabilizes).
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,

    // Whitelist external hosts that serve your evidence images.
    remotePatterns: [
      // Standard Firebase Storage download URLs:
      // https://firebasestorage.googleapis.com/v0/b/<bucket>/o/<path>?alt=media
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
        pathname: "/v0/b/**",
      },

      // (Optional) Google Cloud Storage public URLs, if ever used:
      // https://storage.googleapis.com/<bucket>/<path>
      {
        protocol: "https",
        hostname: "storage.googleapis.com",
        pathname: "/**",
      },

      // (Optional) Newer per-bucket Firebase Storage domains, in case you use them:
      // e.g. https://<your-bucket>.firebasestorage.app/<path>
      {
        protocol: "https",
        hostname: "*.firebasestorage.app",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
