import type { NextConfig } from "next";
import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@tsumu/contracts", "@tsumu/domain", "@tsumu/db", "@tsumu/skill-format"],
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
