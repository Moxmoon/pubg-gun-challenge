import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // 产出可独立运行的精简包，部署时只上传构建产物
  output: "standalone",
  // 避免误用上级目录的 package-lock.json
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
