import type { Metadata, Viewport } from "next";
import { Zen_Maru_Gothic } from "next/font/google";
import { BottomNav } from "@/components/bottom-nav";
import "./globals.css";

// 日本語の字体は約200個のファイルに分かれているので、先読みしない
const maru = Zen_Maru_Gothic({ weight: ["500", "700"], variable: "--font-maru", preload: false });

export const metadata: Metadata = {
  title: "あしたの夕飯",
  description: "給食とかぶらない、明日の夕飯を決めるアプリ",
  robots: { index: false },
  appleWebApp: { capable: true, title: "あしたの夕飯", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#de8465" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={maru.variable}>
      <body className="min-h-dvh font-medium">
        <div className="mx-auto min-h-dvh max-w-md pb-28">{children}</div>
        <BottomNav />
      </body>
    </html>
  );
}
