import type { Metadata } from "next";
import LegalPage from "../legal-page";

export const metadata: Metadata = { title: "Datenschutzerklärung | Habo Döner" };

export default function DatenschutzPage() {
  return (
    <LegalPage
      title="Datenschutzerklärung"
      intro="Dieser Arbeitsentwurf beschreibt die geplante Online-Bestellung. Verantwortlichen, Hosting, Auftragsverarbeiter, Speicherfristen und tatsächliche Abläufe vor dem Livebetrieb verifizieren und vervollständigen."
      sections={[
        {
          heading: "Verantwortlicher",
          text: "[Vollständiger Name / Unternehmensname, Anschrift und Kontakt des datenschutzrechtlich Verantwortlichen]",
        },
        {
          heading: "Bestellungen",
          text: "Bei einer Bestellung werden die im Formular eingegebenen Angaben (Name, Telefonnummer und bei Lieferung Anschrift/Postleitzahl), Warenkorb, gewählte Optionen, Bestell- und Zahlungsstatus verarbeitet, um die Bestellung anzunehmen und auszuführen. Rechtsgrundlage und konkrete Speicherfristen sind anhand des tatsächlichen Angebots und der gesetzlichen Aufbewahrungspflichten festzulegen.",
        },
        {
          heading: "Zahlungsdienstleister",
          text: "Bei einer Onlinezahlung wird die Zahlung über Mollie B.V., Keizersgracht 126, 1015 CW Amsterdam, Niederlande, abgewickelt. Welche Zahlungsarten (Karte, Apple Pay, Google Pay und PayPal) tatsächlich verfügbar sind, hängt von der Freischaltung im Mollie-Konto ab. Für Barzahlung werden keine Kartendaten über diese Website verarbeitet. Datenschutzhinweise und Rollen des Zahlungsdienstleisters vor Freischaltung prüfen.",
        },
        {
          heading: "Hosting, Serverprotokolle und Empfänger",
          text: "[Hosting-Anbieter, Serverstandort, verarbeitete Protokolldaten, eingesetzte Auftragsverarbeiter und deren Datenschutzinformationen eintragen. Diese Informationen hängen von der späteren Hosting-Konfiguration ab.]",
        },
        {
          heading: "Ihre Rechte und Beschwerde",
          text: "Informationen zu Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch und Beschwerde bei einer Datenschutzaufsichtsbehörde sowie die dazugehörigen Kontaktwege vor Veröffentlichung mit den tatsächlichen Abläufen abstimmen.",
        },
      ]}
    />
  );
}
