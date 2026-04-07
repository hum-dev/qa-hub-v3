/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: [
    "tailwindcss",
    "@azure/storage-blob",
    "applicationinsights",
  ],

  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
        net: false,
        tls: false,
        crypto: false,
      };
    }
    return config;
  },
};

module.exports = nextConfig;
