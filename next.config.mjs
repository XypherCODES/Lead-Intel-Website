/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The download route reads the installer templates from disk at runtime.
  outputFileTracingIncludes: {
    "/api/**": ["./installers/**/*"],
  },
};

export default nextConfig;
