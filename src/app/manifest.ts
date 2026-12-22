import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "平成フォトマップ",
    short_name: "フォトマップ",
    description: "撮った場所が日本地図にたまっていく、ふたりの写真帳",
    start_url: "/",
    display: "standalone",
    background_color: "#dde6e1",
    theme_color: "#dde6e1",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
