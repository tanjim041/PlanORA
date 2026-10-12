import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Planora — Editorial Kinetic Productivity & Calendar Workspace",
  description: "Beautifully simple planning, effortlessly connected. Unifying task management with month, week, and day calendar scheduling in an editorial kinetic workspace.",
  keywords: ["productivity", "calendar", "task manager", "scheduling", "time blocking", "minimalist", "planora"],
  authors: [{ name: "Planora Design Team" }],
  icons: {
    icon: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  themeColor: "#2D4739",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className={`${plusJakartaSans.variable} font-sans h-full antialiased`}>
        {children}
      </body>
    </html>
  );
}
