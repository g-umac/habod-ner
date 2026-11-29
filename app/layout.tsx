import type { Metadata, Viewport } from "next";
import "@fontsource/anton/400.css";
import "@fontsource/rubik/400.css";
import "@fontsource/rubik/500.css";
import "@fontsource/rubik/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "HABO Döner & Pizza Hemsbach",
  description:
    "HABO Döner & Pizza in Hemsbach – frischer Döner, Dürüm, Pizza und Lahmacun. Bachgasse 75, 69502 Hemsbach. Bestellung per WhatsApp, Abholung und Lieferung.",
  openGraph: {
    title: "HABO Döner & Pizza Hemsbach",
    description: "Frischer Döner, Dürüm und Pizza in der Bachgasse 75 – jetzt per WhatsApp bestellen.",
    locale: "de_DE",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#032312",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
