import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 家族用が .next で動いている間も、確認用のビルドを別フォルダに出せるようにする
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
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
