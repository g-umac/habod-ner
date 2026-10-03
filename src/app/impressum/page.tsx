import type { Metadata } from "next";
import LegalPage from "../legal-page";

export const metadata: Metadata = { title: "Impressum | Habo Döner" };

export default function ImpressumPage() {
  return (
    <LegalPage
      title="Impressum"
      intro="Angaben gemäß § 5 DDG. Alle eckig markierten Angaben müssen durch die tatsächlichen Angaben des Betreibers ersetzt werden."
      sections={[
        {
          heading: "Anbieter",
          text: "[Vollständiger Name / Unternehmensname und Rechtsform]\n[Vertretungsberechtigte Person]\n[Straße und Hausnummer]\n[Postleitzahl und Ort], Deutschland",
        },
        {
          heading: "Kontakt",
          text: "Telefon: [Telefonnummer]\nE-Mail: [E-Mail-Adresse]",
        },
        {
          heading: "Register und Umsatzsteuer",
          text: "Registergericht und Registernummer: [falls vorhanden]\nUmsatzsteuer-Identifikationsnummer gemäß § 27a UStG: [falls vorhanden]",
        },
        {
          heading: "Verantwortlich für den Inhalt",
          text: "[Name und ladungsfähige Anschrift, sofern nach § 18 Abs. 2 MStV erforderlich]",
        },
      ]}
    />
  );
}
