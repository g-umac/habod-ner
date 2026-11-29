# HABO Döner & Pizza Hemsbach – Website (Next.js)

Deutsche Website mit 3D-Dönerspieß (three.js), Speisekarte, WhatsApp-Bestellung und Kontakt.
Farben: Gelb-Grün (Şanlıurfaspor).

## Starten

```bash
npm install
npm run dev      # Entwicklung: http://localhost:3000
npm run build    # Produktions-Build
npm start        # Produktions-Server
```

Benötigt Node.js 20 oder neuer.

## Inhalte ändern

| Was | Datei |
|---|---|
| Adresse, WhatsApp-Nummer, Öffnungszeiten | `lib/site.ts` |
| Speisekarte und Preise | `lib/menu.ts` |
| Texte der Startseite | `app/page.tsx` |
| Farben und Layout | `app/globals.css` |
| 3D-Dönerspieß | `components/DonerScene.tsx` |
| Impressum / Datenschutz | `app/impressum/page.tsx`, `app/datenschutz/page.tsx` |

## Vor der Veröffentlichung erledigen

- Echte Preise in `lib/menu.ts` eintragen (aktuell Beispielpreise).
- Öffnungszeiten in `lib/site.ts` bestätigen (Dienstag = Ruhetag ist schon eingetragen).
- Impressum: Inhabername, E-Mail, ggf. USt-IdNr. eintragen (gelb markierte Stellen).
- Datenschutzerklärung prüfen lassen und Hosting-Anbieter eintragen.

## Veröffentlichen (z. B. Vercel)

1. Projekt auf GitHub hochladen.
2. Auf vercel.com „New Project“ → Repository wählen → „Deploy“.
3. Eigene Domain unter „Settings → Domains“ verbinden.

Schriftarten (Anton, Rubik) werden lokal über `@fontsource` ausgeliefert – keine Verbindung zu Google Fonts (DSGVO-freundlich).
# habod-ner
# habod-ner
# habod-ner
# habod-ner
