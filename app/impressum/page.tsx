import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Impressum – HABO Döner & Pizza Hemsbach", robots: { index: false } };

export default function Impressum() {
  return (
    <>
      <Nav />
      <main className="band">
        <div className="legal">
          <Link className="back" href="/">← Zur Startseite</Link>
          <h1>Impressum</h1>
          <h2>Angaben gemäß § 5 DDG</h2>
          <p>
            {SITE.name}<br />
            Inhaber: <span className="todo">Habip Ekinci</span><br />
            {SITE.street}<br />
            {SITE.city}
          </p>
          <h2>Kontakt</h2>
          <p>
            Telefon: +4962018787800
<br />
            E-Mail: <span className="todo">habipekinci79@gmail.com</span>
          </p>
          <h2>Umsatzsteuer-ID</h2>
          <p>
            Umsatzsteuer-Identifikationsnummer gemäß § 27 a UStG: <span className="todo">USt-IdNr. eintragen (falls vorhanden)</span>
          </p>
          <h2>Verbraucherstreitbeilegung</h2>
          <p>Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
        </div>
      </main>
      <Footer />
    </>
  );
}
