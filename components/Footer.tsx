import Link from "next/link";
import { SITE } from "@/lib/site";

export default function Footer() {
  return (
    <>
      <div className="stripes" aria-hidden="true" />
      <footer className="band">
        <div className="wrap">
          <span>© {new Date().getFullYear()} {SITE.name} · {SITE.street} · {SITE.city}</span>
          <span>
            <Link href="/impressum">Impressum</Link>
            <Link href="/datenschutz">Datenschutz</Link>
          </span>
        </div>
      </footer>
    </>
  );
}
