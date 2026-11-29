export type Dish = { name: string; desc: string; price: string; tag?: string };

/** Speisekarte – Beispielpreise, bitte durch die echten Preise ersetzen. */
export const MENU: Record<string, Dish[]> = {
  "Döner": [
    { name: "Döner Kalb", desc: "Kalbfleisch im Fladenbrot mit Salat, Tomaten, Zwiebeln und Soße nach Wahl", price: "7,50 €", tag: "Bestseller" },
    { name: "Döner Hähnchen", desc: "Hähnchenfleisch im Fladenbrot mit frischem Salat und Soße", price: "7,00 €" },
    { name: "Döner Spezial", desc: "Mit Schafskäse und extra Fleisch", price: "8,50 €" },
    { name: "Falafel im Brot", desc: "Hausgemachte Falafel mit Salat und Sesamsoße", price: "6,50 €", tag: "Vegetarisch" },
  ],
  "Dürüm": [
    { name: "Dürüm Döner", desc: "Gerollt im Yufka-Teig mit Salat und Soße", price: "8,50 €", tag: "Beliebt" },
    { name: "Dürüm Hähnchen", desc: "Hähnchenfleisch im Yufka mit Salat und Soße", price: "8,00 €" },
    { name: "Dürüm Sucuk", desc: "Türkische Knoblauchwurst vom Rind im Yufka", price: "8,00 €" },
    { name: "Dürüm Falafel", desc: "Falafel, Salat, Tomaten und Sesamsoße", price: "7,50 €", tag: "Vegetarisch" },
  ],
  "Teller & Boxen": [
    { name: "Dönerteller", desc: "Mit Pommes oder Reis, Salat und Soße", price: "13,50 €" },
    { name: "Döner-Box", desc: "Pommes mit Dönerfleisch und Soße", price: "6,50 €", tag: "Für unterwegs" },
    { name: "Döner Bowl", desc: "Fleisch, Salat, Reis und Soße in der Schale", price: "9,00 €" },
    { name: "Überbackener Dönerteller", desc: "Mit Käse überbacken, dazu Salat", price: "14,50 €" },
  ],
  "Pizza": [
    { name: "Pizza Margherita", desc: "Tomatensoße und Käse", price: "8,50 €" },
    { name: "Pizza Salami", desc: "Tomatensoße, Käse und Salami", price: "9,50 €" },
    { name: "Pizza Döner", desc: "Dönerfleisch, Zwiebeln, Tomaten und Soße", price: "11,00 €", tag: "Haus-Spezialität" },
    { name: "Calzone", desc: "Gefüllt mit Schinken, Salami und Champignons", price: "11,00 €" },
  ],
  "Pide & Lahmacun": [
    { name: "Lahmacun", desc: "Dünner Teig mit Hackfleisch, Salat und Soße", price: "5,50 €" },
    { name: "Lahmacun mit Döner", desc: "Gerollt mit Dönerfleisch und Salat", price: "8,50 €" },
    { name: "Pide mit Käse", desc: "Schiffchen aus dem Ofen mit Schafskäse", price: "9,00 €" },
    { name: "Pide mit Sucuk und Ei", desc: "Knoblauchwurst, Käse und Ei", price: "10,50 €" },
  ],
  "Salate & Getränke": [
    { name: "Bauernsalat", desc: "Salat, Tomaten, Gurken, Schafskäse und Oliven", price: "8,00 €" },
    { name: "Hirtensalat", desc: "Fein gehackt mit Petersilie und Zitrone", price: "7,50 €" },
    { name: "Ayran 0,25 l", desc: "Joghurtgetränk", price: "2,00 €" },
    { name: "Softdrinks 0,33 l", desc: "Cola, Fanta, Sprite, Uludağ", price: "2,50 €" },
  ],
};
