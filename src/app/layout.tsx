import type { Metadata } from "next";
import localFont from "next/font/local";
import "@/styles.css";
const generalSans = localFont({
  src: "../fonts/general-sans-variable.woff2",
  variable: "--font-general-sans",
  weight: "200 700",
  display: "swap",
});
const manrope = localFont({
  src: "../fonts/manrope-latin.woff2",
  variable: "--font-manrope",
  weight: "500 700",
  display: "swap",
});
export const metadata: Metadata = {
  title: "Auxilee | Newsletter demonstration",
  description: "An isolated demonstration of Auxilee event summaries and newsletter signup.",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.png" },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${generalSans.variable} ${manrope.variable}`}>
      <body>{children}</body>
    </html>
  );
}
