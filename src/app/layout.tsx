import type { Metadata, Viewport } from "next";
import { Zen_Maru_Gothic, DotGothic16 } from "next/font/google";
import "./globals.css";

const maru = Zen_Maru_Gothic({ variable: "--font-maru", weight: ["400", "700"], subsets: ["latin"] });
const dot = DotGothic16({ variable: "--font-dot", weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "平成フォトマップ",
  description: "撮った場所が日本地図にたまっていく、ふたりの写真帳",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "平成フォトマップ", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#f3ecdf",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${maru.variable} ${dot.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
