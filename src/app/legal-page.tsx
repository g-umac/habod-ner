import Link from "next/link";

type LegalPageProps = {
  title: string;
  intro: string;
  sections: { heading: string; text: string }[];
};

export default function LegalPage({ title, intro, sections }: LegalPageProps) {
  return (
    <main className="legal-page">
      <header className="legal-header">
        <Link className="brand" href="/" aria-label="Zur Speisekarte">
          <span className="brand-mark">H</span>
          <span className="brand-name">HABO<span>DÖNER</span></span>
        </Link>
        <Link className="legal-back" href="/">Zur Speisekarte</Link>
      </header>
      <article className="legal-document">
        <div className="legal-draft-alert">
          Entwurf – vor Veröffentlichung mit den echten Unternehmensdaten ergänzen und rechtlich prüfen lassen.
          Diese Platzhalter sind keine fertigen Rechtstexte.
        </div>
        <p className="admin-eyebrow">HABO DÖNER · RECHTLICHE INFORMATIONEN</p>
        <h1>{title}</h1>
        <p className="legal-intro">{intro}</p>
        {sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <p>{section.text}</p>
          </section>
        ))}
      </article>
      <footer className="legal-footer">
        <Link href="/impressum">Impressum</Link>
        <Link href="/datenschutz">Datenschutz</Link>
        <Link href="/agb">AGB</Link>
      </footer>
    </main>
  );
}
