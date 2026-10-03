import type { Metadata } from "next";
import LegalPage from "../legal-page";

export const metadata: Metadata = { title: "AGB | Habo Döner" };

export default function AgbPage() {
  return (
    <LegalPage
      title="Allgemeine Geschäftsbedingungen"
      intro="Arbeitsentwurf für Onlinebestellungen bei Habo Döner. Betreiber, Angebot, Liefergebiet, Annahmeprozess und Verbraucherinformationen müssen vor Verwendung verbindlich festgelegt und rechtlich geprüft werden."
      sections={[
        {
          heading: "Anbieter und Geltungsbereich",
          text: "Vertragspartner ist [vollständiger Unternehmensname, Rechtsform und Anschrift]. Diese Bedingungen gelten für Bestellungen über die Habo-Döner-Website, soweit sie wirksam in den Vertrag einbezogen werden.",
        },
        {
          heading: "Bestellung und Vertragsschluss",
          text: "Die Darstellung der Speisen ist noch kein verbindliches Angebot. Mit Betätigung der Schaltfläche „zahlungspflichtig bestellen“ gibt der Kunde eine verbindliche Bestellung ab. Ob und wann der Vertrag durch Bestätigung oder Annahme zustande kommt, muss mit dem tatsächlichen Bestellablauf abgestimmt werden.",
        },
        {
          heading: "Preise, Pfand und Zahlung",
          text: "Die Endpreise einschließlich der jeweils geltenden Umsatzsteuer sowie ein anfallender Pfandbetrag werden vor Abschluss der Bestellung transparent auszuweisen sein. Verfügbare Zahlungsarten richten sich nach der tatsächlichen Freischaltung. Die steuerliche Behandlung der Speisen, Getränke und Pfandbeträge ist mit der Steuerberatung zu bestätigen.",
        },
        {
          heading: "Abholung und Lieferung",
          text: "Liefergebiete, Postleitzahlen, Mindestbestellwerte, Liefergebühren, Öffnungszeiten, voraussichtliche Zubereitungs- und Lieferzeiten sowie Vorgehen bei Nichtverfügbarkeit müssen mit den tatsächlichen Betriebsbedingungen ergänzt werden.",
        },
        {
          heading: "Speisen, Allergene und Verbraucherrechte",
          text: "Zutaten-, Allergen- und Zusatzstoffinformationen sind produktbezogen vor der Bestellung bereitzustellen. Hinweise zu Widerruf, Ausnahmen für schnell verderbliche Waren, Gewährleistung und Streitbeilegung müssen anhand des konkreten Angebots rechtlich geprüft und passend ergänzt werden.",
        },
      ]}
    />
  );
}
