export const SITE = {
  name: "HABO Döner & Pizza",
  street: "Bachgasse 75",
  city: "69502 Hemsbach",
  whatsappDisplay: "+49 151 41508371",
  whatsappNumber: "4915141508371",
  whatsappText: "Hallo HABO, ich möchte bestellen: ",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Bachgasse+75+69502+Hemsbach",
};

export const whatsappUrl = `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(SITE.whatsappText)}`;

/** Öffnungszeiten – Uhrzeiten bitte bestätigen. Dienstag ist Ruhetag. */
export const HOURS: { day: string; time: string; closed?: boolean }[] = [
  { day: "Montag", time: "11:00 – 22:00" },
  { day: "Dienstag", time: "Ruhetag", closed: true },
  { day: "Mittwoch – Donnerstag", time: "11:00 – 22:00" },
  { day: "Freitag – Samstag", time: "11:00 – 23:00" },
  { day: "Sonntag", time: "12:00 – 22:00" },
];
