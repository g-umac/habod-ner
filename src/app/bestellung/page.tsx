import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Bestellstatus | Habo Döner" };

export default function OrderStatusPage() {
  return (
    <main className="order-return-page">
      <Link className="brand" href="/" aria-label="Zur Speisekarte">
        <span className="brand-mark">H</span>
        <span className="brand-name">HABO<span>DÖNER</span></span>
      </Link>
      <span className="order-return-check">…</span>
      <p className="admin-eyebrow">HABO DÖNER · BESTELLUNG</p>
      <h1>Wir prüfen deine Zahlung.</h1>
      <p>
        Der Zahlungsanbieter hat dich zurückgeleitet. Mollie bestätigt den
        Zahlungsstatus separat. Erst nach erfolgreicher Bestätigung wird die
        Bestellung an unser Team übermittelt.
      </p>
      <Link className="button button-dark" href="/">Zur Speisekarte</Link>
    </main>
  );
}
