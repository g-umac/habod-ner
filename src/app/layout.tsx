import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Habo Döner | Döner, wie er sein sollte",
  description:
    "Willkommen bei Habo Döner. Entdecke unsere Speisekarte und genieße deine kleine Auszeit mit gutem Geschmack.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
