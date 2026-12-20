import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@tsumu/contracts", "@tsumu/domain", "@tsumu/db", "@tsumu/skill-format"],
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
