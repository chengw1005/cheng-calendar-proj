import type { Metadata, Viewport } from "next";

import "./globals.css";
import { LayoutShell } from "./layout-shell";

export const metadata: Metadata = {
  title: "Calendar Check-in",
  description: "Daily activity check-ins, calendar records and stats",
  appleWebApp: {
    capable: true,
    // Shown under the icon on the iOS home screen; longer names get truncated.
    title: "Calendar",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <LayoutShell>{children}</LayoutShell>
      </body>
    </html>
  );
}
