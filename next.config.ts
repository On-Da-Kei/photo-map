import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 家族用が .next で動いている間も、確認用のビルドを別フォルダに出せるようにする
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  experimental: {
    // proxy は写真のアップロードも一度メモリに貯める。既定の10MBだと高画質の2枚（各最大20MB）が途中で切れる
    proxyClientMaxBodySize: "45mb",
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
