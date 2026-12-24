import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 家族用が .next で動いている間も、確認用のビルドを別フォルダに出せるようにする
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  experimental: {
    // proxy はアップロードも一度メモリに貯める。既定の10MBだと、写真2枚（各最大20MB）と動画（最大100MB）が途中で切れる
    proxyClientMaxBodySize: "150mb",
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
