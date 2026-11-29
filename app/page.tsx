import DonerScene from "@/components/DonerScene";
import Menu from "@/components/Menu";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { HOURS, SITE, whatsappUrl } from "@/lib/site";

const PERKS = [
  {
    title: "Frisch vom Spieß",
    text: "Jede Portion wird frisch vom Grill geschnitten – knusprig außen, saftig innen.",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 4c6 8 12 12 12 22a12 12 0 0 1-24 0c0-6 3-9 5-12 1 4 3 6 5 6-2-6 0-11 2-16z" fill="#e8763a" />
        <path d="M24 22c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3-1-3 0-6 1-8z" fill="#ffd200" />
      </svg>
    ),
  },
  {
    title: "Pizza & mehr",
    text: "Neben Döner gibt es Pizza, Calzone, Pide, Lahmacun und frische Salate.",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="19" fill="#0a6b35" />
        <circle cx="24" cy="24" r="15" fill="#ffd200" />
        <circle cx="18" cy="20" r="3" fill="#0a6b35" />
        <circle cx="29" cy="19" r="3" fill="#0a6b35" />
        <circle cx="25" cy="30" r="3" fill="#0a6b35" />
      </svg>
    ),
  },
  {
    title: "Schnelle Lieferung",
    text: "Einfach per WhatsApp bestellen – wir liefern in Hemsbach und Umgebung.",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <rect x="4" y="16" width="26" height="18" rx="3" fill="#0a6b35" />
        <path d="M30 20h8l6 7v7H30z" fill="#e8763a" />
        <circle cx="13" cy="36" r="5" fill="#032312" />
        <circle cx="37" cy="36" r="5" fill="#032312" />
      </svg>
    ),
  },
  {
    title: "Mit Liebe gemacht",
    text: "Hausgemachte Soßen, faire Preise und ein Lächeln an der Theke.",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 42S6 30 6 17a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 13-18 25-18 25z" fill="#0a6b35" />
      </svg>
    ),
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Restaurant",
  name: SITE.name,
  servesCuisine: ["Döner", "Türkisch", "Pizza"],
  telephone: `+${SITE.whatsappNumber}`,
  address: {
    "@type": "PostalAddress",
    streetAddress: SITE.street,
    postalCode: "69502",
    addressLocality: "Hemsbach",
    addressCountry: "DE",
  },
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Nav />

      <header className="hero band" id="start">
        <div className="wrap">
          <div className="txt">
            <h1>
              HABO<em>Döner</em>
              <small>&amp; Pizza · Hemsbach</small>
            </h1>
            <p>
              Saftiges Fleisch frisch vom Spieß, knuspriges Brot, hausgemachte Soßen und Pizza aus dem Ofen – in der
              Bachgasse 75 zum Mitnehmen oder direkt zu dir nach Hause geliefert.
            </p>
            <div className="cta">
              <a className="btn o" href="#speisekarte">Zur Speisekarte</a>
              <WhatsAppButton label="Per WhatsApp bestellen" />
            </div>
            <div className="stats">
              <div><b>{SITE.whatsappDisplay}</b><span>WhatsApp-Bestellung</span></div>
              <div><b>{SITE.street}</b><span>{SITE.city}</span></div>
            </div>
          </div>
          <DonerScene />
        </div>
      </header>
      <div className="stripes" aria-hidden="true" />

      <section className="band">
        <div className="wrap">
          <h2>Warum HABO?</h2>
          <div className="perks">
            {PERKS.map((p) => (
              <div className="perk" key={p.title}>
                {p.icon}
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="band" id="speisekarte">
        <div className="wrap">
          <div className="menu-head"><h2>Speisekarte</h2></div>
          <Menu />
        </div>
      </section>

      <section className="band deliver" id="lieferung">
        <div className="wrap">
          <div className="cube-stage" aria-hidden="true">
            <div className="cube">
              <div className="f1">HABO</div>
              <div className="f2" />
              <div className="f3">DÖNER</div>
              <div className="f4">PIZZA</div>
              <div className="f5" />
              <div className="f6" />
            </div>
          </div>
          <div>
            <h2>Bestell einfach per WhatsApp</h2>
            <ol>
              <li>Schreib uns auf WhatsApp: <b className="nw">{SITE.whatsappDisplay}</b></li>
              <li>Nenn deine Bestellung und ob du abholst oder geliefert bekommst</li>
              <li>Bei Lieferung: Adresse angeben – wir bestätigen dir die Zeit</li>
            </ol>
            <WhatsAppButton label="Jetzt per WhatsApp bestellen" />
          </div>
        </div>
      </section>

      <section className="band" id="kontakt">
        <div className="wrap">
          <h2>Besuch uns</h2>
          <div className="contact">
            <div className="box">
              <h3>Adresse</h3>
              <p>{SITE.name}<br />{SITE.street}<br />{SITE.city}</p>
              <a className="btn" href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer">Route planen</a>
            </div>
            <div className="box">
              <h3>Öffnungszeiten</h3>
              <table className="hours">
                <tbody>
                  {HOURS.map((h) => (
                    <tr key={h.day} className={h.closed ? "off" : undefined}>
                      <td>{h.closed ? <b>{h.day}</b> : h.day}</td>
                      <td>{h.closed ? <b>{h.time}</b> : h.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="note">Dienstag ist Ruhetag. Uhrzeiten sind Beispielzeiten – bitte bestätigen.</p>
            </div>
            <div className="box">
              <h3>Bestellen</h3>
              <p>
                Per WhatsApp unter <b className="nw">{SITE.whatsappDisplay}</b> oder direkt bei uns im Laden. Wir freuen
                uns auf dich!
              </p>
              <WhatsAppButton label="WhatsApp öffnen" />
            </div>
          </div>
        </div>
      </section>

      <Footer />

      <a className="wa-float" href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Per WhatsApp bestellen">
        <WhatsAppIcon />
      </a>
    </>
  );
}
