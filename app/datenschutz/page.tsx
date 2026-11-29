import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Datenschutz – HABO Döner & Pizza Hemsbach", robots: { index: false } };

export default function Datenschutz() {
  return (
    <>
      <Nav />
      <main className="band">
        <div className="legal">
          <Link className="back" href="/">← Zur Startseite</Link>
          <h1>Datenschutzerklärung</h1>
          <p>
            <span className="todo">Hinweis: Diese Vorlage ersetzt keine Rechtsberatung. Bitte vor Veröffentlichung prüfen lassen
            oder mit einem Datenschutz-Generator vervollständigen.</span>
          </p>
          <h2>Verantwortlicher</h2>
          <p>
            {SITE.name}, <span className="todo">Habip Ekinci</span>, {SITE.street}, {SITE.city}
          </p>
          <h2>Hosting</h2>
          <p>
            Diese Website wird bei <span className="todo">Vercel</span> gehostet. Beim Aufruf werden technisch
            notwendige Daten (z. B. IP-Adresse, Zeitpunkt, aufgerufene Seite) in Server-Logfiles verarbeitet.
          </p>
          <h2>Schriftarten</h2>
          <p>Alle Schriftarten werden lokal von unserem Server geladen. Es findet keine Verbindung zu Google Fonts statt.</p>
          <h2>Bestellung per WhatsApp</h2>
          <p>
            Wenn Sie über den WhatsApp-Button bestellen, werden Sie zu WhatsApp (WhatsApp Ireland Limited) weitergeleitet. Dabei
            gelten die Datenschutzbestimmungen von WhatsApp. Ihre Nachricht und Telefonnummer nutzen wir nur zur Bearbeitung Ihrer
            Bestellung.
          </p>
          <h2>Google Maps</h2>
          <p>
            Der Link „Route planen“ öffnet Google Maps in einem neuen Fenster. Erst dann werden Daten an Google übertragen.
          </p>
          <h2>Ihre Rechte</h2>
          <p>
            Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und
            Widerspruch sowie das Recht auf Beschwerde bei einer Aufsichtsbehörde.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
