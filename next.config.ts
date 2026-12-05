import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  agentRules: false,
  devIndicators: false,
  serverExternalPackages: ["@openai/codex-sdk"],
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
