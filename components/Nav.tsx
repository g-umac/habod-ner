import Link from "next/link";

export default function Nav() {
  return (
    <nav aria-label="Hauptnavigation">
      <div className="wrap">
        <Link className="logo" href="/#start">
          <i aria-hidden="true" />
          <b style={{ fontWeight: 400 }}>
            HABO<span>.</span>
          </b>
        </Link>
        <ul>
          <li><Link href="/#speisekarte">Speisekarte</Link></li>
          <li><Link href="/#lieferung">Lieferung</Link></li>
          <li><Link href="/#kontakt">Kontakt</Link></li>
        </ul>
      </div>
    </nav>
  );
}
