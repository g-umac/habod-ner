"use client";

import { ArrowLeft, BellRing, Printer, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

type Choice = { id: number; name: string; price_delta: number };
type OptionGroup = {
  id: number;
  name: string;
  is_required: boolean;
  is_sample: boolean;
  min_selections: number;
  max_selections: number;
  choices: Choice[];
};
type Category = { id: number; name: string; slug: string };
type Product = {
  id: number;
  number: number | null;
  name: string;
  description: string | null;
  price: number;
  category_id: number;
  is_available: boolean;
  is_sample: boolean;
  needs_review: boolean;
  review_note: string | null;
  vat_rate: number | null;
  allergens: string | null;
  additives: string | null;
  deposit_amount: number;
  option_groups: OptionGroup[];
};
type OrderItem = {
  product_id: number;
  product_number: number | null;
  product_name: string | null;
  quantity: number;
  unit_price: number;
  deposit_amount: number;
  vat_rate: number | null;
  allergens: string | null;
  additives: string | null;
  selected_options: { group: string; name: string; price_delta: number }[];
};
type Order = {
  id: number;
  customer_name: string;
  customer_phone?: string | null;
  customer_address?: string | null;
  postal_code?: string | null;
  delivery_type: "delivery" | "pickup";
  status: "pending" | "awaiting_payment" | "accepted" | "rejected" | "preparing" | "ready" | "completed";
  payment_method: "cash" | "card" | "paypal";
  payment_status: string;
  total_price: number;
  delivery_fee: number;
  prep_minutes: number | null;
  created_at: string;
  items: OrderItem[];
};
type OpeningHour = {
  weekday: number;
  opens_at: string | null;
  closes_at: string | null;
  is_closed: boolean;
};
type DeliveryZone = {
  id: number;
  postal_code: string;
  minimum_order: number;
  delivery_fee: number;
  is_active: boolean;
};
type Holiday = { id: number; closed_on: string; note: string | null };
type Report = { date: string; orders_count: number; gross_revenue: number; cash_orders: number; online_orders: number };

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";
const weekdays = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const emptyProduct = {
  number: "",
  name: "",
  description: "",
  price: "",
  category_id: "",
  vat_rate: "",
  allergens: "",
  additives: "",
  deposit_amount: "0",
  option_group_ids: [] as number[],
};
const money = (value: number) =>
  new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(value);

export default function AdminPage() {
  const [adminKey, setAdminKey] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [groups, setGroups] = useState<OptionGroup[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [openingHours, setOpeningHours] = useState<OpeningHour[]>(
    weekdays.map((_, weekday) => ({ weekday, opens_at: "11:00", closes_at: "22:00", is_closed: true })),
  );
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [mollieConfigured, setMollieConfigured] = useState(false);
  const [legalTextsConfirmed, setLegalTextsConfirmed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [categoryForm, setCategoryForm] = useState({ name: "", slug: "" });
  const [groupForm, setGroupForm] = useState({
    name: "",
    required: false,
    is_sample: true,
    min: "0",
    max: "1",
    choices: "Knoblauch|0\nKräuter|0\nScharf|0",
  });
  const [zoneForm, setZoneForm] = useState({ postal_code: "", minimum_order: "", delivery_fee: "" });
  const [holidayForm, setHolidayForm] = useState({ closed_on: "", note: "" });
  const [printingOrder, setPrintingOrder] = useState<Order | null>(null);
  const seenOrderIds = useRef<Set<number> | null>(null);
  const audioContext = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!printingOrder) return;
    const timer = window.setTimeout(() => window.print(), 100);
    const clear = () => setPrintingOrder(null);
    window.addEventListener("afterprint", clear);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", clear);
    };
  }, [printingOrder]);

  const api = useCallback(
    async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
      const response = await fetch(`${API_URL}${path}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": adminKey,
          ...init.headers,
        },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail =
          data && typeof data === "object" && "detail" in data
            ? String(data.detail)
            : `Anfrage fehlgeschlagen (${response.status})`;
        throw new Error(detail);
      }
      return data as T;
    },
    [adminKey],
  );

  const loadAll = useCallback(async () => {
    const [
      loadedOrders,
      loadedProducts,
      loadedCategories,
      loadedGroups,
      loadedHours,
      loadedZones,
      loadedHolidays,
      status,
    ] = await Promise.all([
      api<Order[]>("/api/admin/orders"),
      api<Product[]>("/api/admin/products"),
      api<Category[]>("/api/categories"),
      api<OptionGroup[]>("/api/option-groups"),
      api<OpeningHour[]>("/api/admin/opening-hours"),
      api<DeliveryZone[]>("/api/admin/delivery-zones"),
      api<Holiday[]>("/api/admin/holiday-closures"),
      api<{ payments: { mollie_configured: boolean }; legal_texts_confirmed: boolean }>("/api/status"),
    ]);
    seenOrderIds.current = new Set(loadedOrders.map((order) => order.id));
    setOrders(loadedOrders);
    setProducts(loadedProducts);
    setCategories(loadedCategories);
    setGroups(loadedGroups);
    setZones(loadedZones);
    setHolidays(loadedHolidays);
    setMollieConfigured(status.payments.mollie_configured);
    setLegalTextsConfirmed(status.legal_texts_confirmed);
    setOpeningHours(
      weekdays.map((_, weekday) =>
        loadedHours.find((entry) => entry.weekday === weekday) ?? {
          weekday,
          opens_at: "11:00",
          closes_at: "22:00",
          is_closed: true,
        },
      ),
    );
  }, [api]);

  const pollOrders = useCallback(async () => {
    const latest = await api<Order[]>("/api/admin/orders");
    const previous = seenOrderIds.current;
    if (previous) {
      const newPending = latest.some(
        (order) => !previous.has(order.id) && order.status === "pending",
      );
      if (newPending && soundEnabled && audioContext.current) {
        const context = audioContext.current;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = 880;
        gain.gain.value = 0.14;
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + 0.6);
      }
    }
    seenOrderIds.current = new Set(latest.map((order) => order.id));
    setOrders(latest);
  }, [api, soundEnabled]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = window.setInterval(() => {
      pollOrders().catch((error: unknown) => {
        setMessage(error instanceof Error ? error.message : "Bestellungen konnten nicht aktualisiert werden.");
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, pollOrders]);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: adminKey, otp: otpCode }),
      });
      if (!response.ok) throw new Error("Admin-Schlüssel oder Einmalcode ist ungültig.");
      setIsAuthenticated(true);
      await loadAll();
      setMessage("Verbunden. Neue Bestellungen werden alle fünf Sekunden abgefragt.");
    } catch (error) {
      setIsAuthenticated(false);
      setMessage(error instanceof Error ? error.message : "Anmeldung fehlgeschlagen.");
    } finally {
      setLoading(false);
    }
  }

  async function runAction(action: () => Promise<void>, success: string) {
    setMessage("");
    try {
      await action();
      setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Aktion fehlgeschlagen.");
    }
  }

  async function changeOrder(order: Order, status: Order["status"]) {
    const minutes = status === "accepted" ? Number(window.prompt("Voraussichtliche Zubereitungszeit (Minuten)", "20")) : undefined;
    if (status === "accepted" && (!minutes || !Number.isFinite(minutes))) return;
    await runAction(async () => {
      await api(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, prep_minutes: minutes }),
      });
      await pollOrders();
    }, status === "rejected" ? `Bestellung Nr. ${order.id} abgelehnt.` : `Bestellung Nr. ${order.id} aktualisiert.`);
  }

  async function toggleStock(product: Product) {
    await runAction(async () => {
      await api(`/api/admin/products/${product.id}/availability`, {
        method: "PATCH",
        body: JSON.stringify({ is_available: !product.is_available }),
      });
      const updated = await api<Product[]>("/api/admin/products");
      setProducts(updated);
    }, `${product.name}: ${product.is_available ? "als ausverkauft markiert" : "wieder verfügbar"}.`);
  }

  async function editProduct(product: Product) {
    const number = window.prompt("Telefonbestellnummer (leer = keine)", product.number == null ? "" : String(product.number));
    if (number === null) return;
    const name = window.prompt("Produktname", product.name);
    if (name === null) return;
    const price = window.prompt("Preis in EUR", String(product.price));
    if (price === null) return;
    const vat = window.prompt("MwSt.-Satz in Prozent (leer = noch offen)", product.vat_rate == null ? "" : String(product.vat_rate));
    if (vat === null) return;
    const allergens = window.prompt("Allergene (leer = noch offen)", product.allergens ?? "");
    if (allergens === null) return;
    const additives = window.prompt("Zusatzstoffe (leer = noch offen)", product.additives ?? "");
    if (additives === null) return;
    const deposit = window.prompt("Pfand in EUR", String(product.deposit_amount));
    if (deposit === null) return;
    await runAction(async () => {
      await api(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          number: number.trim() ? Number(number) : null,
          name,
          price: Number(price.replace(",", ".")),
          vat_rate: vat.trim() ? Number(vat.replace(",", ".")) : null,
          allergens: allergens.trim() || null,
          additives: additives.trim() || null,
          deposit_amount: Number(deposit.replace(",", ".")),
        }),
      });
      setProducts(await api<Product[]>("/api/admin/products"));
    }, "Produktdaten gespeichert.");
  }

  async function editOptionGroup(group: OptionGroup) {
    if (group.is_sample && !window.confirm("Optionsgruppe und Preise fachlich prüfen, bevor du sie für Bestellungen freigibst. Jetzt freigeben?")) return;
    const name = window.prompt("Name der Optionsgruppe", group.name);
    if (name === null) return;
    const minimum = window.prompt("Mindestauswahl", String(group.min_selections));
    if (minimum === null) return;
    const maximum = window.prompt("Maximalauswahl", String(group.max_selections));
    if (maximum === null) return;
    const choices = window.prompt(
      "Optionen als Name|Extra-Preis in EUR, eine pro Zeile (z. B. Salami|0,50)",
      group.choices.map((choice) => `${choice.name}|${choice.price_delta}`).join("\n"),
    );
    if (choices === null) return;
    const parsedChoices = choices
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [choiceName, price = "0"] = line.split("|");
        return { name: choiceName.trim(), price_delta: Number(price.replace(",", ".")) };
      });
    await runAction(async () => {
      await api(`/api/admin/option-groups/${group.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name,
          is_required: group.is_required,
          is_sample: false,
          min_selections: Number(minimum),
          max_selections: Number(maximum),
          choices: parsedChoices,
        }),
      });
      setGroups(await api<OptionGroup[]>("/api/option-groups"));
      setProducts(await api<Product[]>("/api/admin/products"));
    }, "Optionsgruppe aktualisiert.");
  }

  async function createProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      await api("/api/admin/products", {
        method: "POST",
        body: JSON.stringify({
          number: productForm.number ? Number(productForm.number) : null,
          name: productForm.name,
          description: productForm.description || null,
          price: Number(productForm.price),
          category_id: Number(productForm.category_id),
          is_available: true,
          is_sample: false,
          needs_review: false,
          review_note: null,
          vat_rate: productForm.vat_rate ? Number(productForm.vat_rate) : null,
          allergens: productForm.allergens || null,
          additives: productForm.additives || null,
          deposit_amount: Number(productForm.deposit_amount || "0"),
          option_group_ids: productForm.option_group_ids,
        }),
      });
      setProductForm({ ...emptyProduct, category_id: String(categories[0]?.id ?? "") });
      setProducts(await api<Product[]>("/api/admin/products"));
    }, "Produkt gespeichert.");
  }

  async function createGroup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const choices = groupForm.choices
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, price = "0"] = line.split("|");
        return { name: name.trim(), price_delta: Number(price.replace(",", ".")) };
      });
    await runAction(async () => {
      await api("/api/admin/option-groups", {
        method: "POST",
        body: JSON.stringify({
          name: groupForm.name,
          is_required: groupForm.required,
          is_sample: groupForm.is_sample,
          min_selections: Number(groupForm.min),
          max_selections: Number(groupForm.max),
          choices,
        }),
      });
      setGroups(await api<OptionGroup[]>("/api/option-groups"));
      setGroupForm({ ...groupForm, name: "" });
    }, "Optionsgruppe gespeichert.");
  }

  async function saveSchedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      await api("/api/admin/opening-hours", {
        method: "PUT",
        body: JSON.stringify(openingHours),
      });
    }, "Öffnungszeiten gespeichert.");
  }

  async function saveZone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      await api("/api/admin/delivery-zones", {
        method: "POST",
        body: JSON.stringify({
          postal_code: zoneForm.postal_code,
          minimum_order: Number(zoneForm.minimum_order),
          delivery_fee: Number(zoneForm.delivery_fee),
          is_active: true,
        }),
      });
      setZones(await api<DeliveryZone[]>("/api/admin/delivery-zones"));
      setZoneForm({ postal_code: "", minimum_order: "", delivery_fee: "" });
    }, "Liefergebiet gespeichert.");
  }

  async function saveHoliday(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      await api("/api/admin/holiday-closures", {
        method: "POST",
        body: JSON.stringify(holidayForm),
      });
      setHolidays(await api<Holiday[]>("/api/admin/holiday-closures"));
      setHolidayForm({ closed_on: "", note: "" });
    }, "Schließtag gespeichert.");
  }

  async function loadReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      setReport(await api<Report>(`/api/admin/reports/daily?day=${reportDate}`));
    }, "Tagesbericht aktualisiert.");
  }

  async function printReceipt(order: Order) {
    setPrintingOrder(order);
  }

  async function playTestSound() {
    try {
      const AudioContextClass = window.AudioContext;
      if (!AudioContextClass) throw new Error("Dieser Browser unterstützt keinen Audioalarm.");
      audioContext.current ??= new AudioContextClass();
      await audioContext.current.resume();
      const oscillator = audioContext.current.createOscillator();
      oscillator.frequency.value = 880;
      oscillator.connect(audioContext.current.destination);
      oscillator.start();
      oscillator.stop(audioContext.current.currentTime + 0.2);
      setSoundEnabled(true);
      setMessage("Audioalarm aktiviert.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Audioalarm konnte nicht aktiviert werden.");
    }
  }

  if (!isAuthenticated) {
    return (
      <main className="admin-login-page">
        <form className="admin-login-card" onSubmit={login}>
          <Link href="/" className="admin-back-link"><ArrowLeft size={15} /> Zur Speisekarte</Link>
          <span className="admin-eyebrow">HABO DÖNER · VERWALTUNG</span>
          <h1>Adminbereich</h1>
          <p>Bitte melde dich an, um Bestellungen und Speisekarte zu verwalten.</p>
          <label>Admin-Schlüssel<input type="password" required value={adminKey} onChange={(event) => setAdminKey(event.target.value)} /></label>
          <label>Einmalcode (2FA)<input inputMode="numeric" maxLength={6} required value={otpCode} onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6))} /></label>
          <p className="admin-demo-code">Gib den aktuellen sechsstelligen Code aus deiner Authenticator-App ein.</p>
          <button className="admin-primary-button" type="submit" disabled={loading}>{loading ? "Anmeldung …" : "Anmelden"}</button>
          {message && <p className="admin-message" role="alert">{message}</p>}
          <small>Es gibt keinen voreingestellten Admin-Schlüssel. Zugangsdaten müssen serverseitig konfiguriert werden.</small>
        </form>
      </main>
    );
  }

  const pendingCount = orders.filter((order) => order.status === "pending").length;
  const missingComplianceData = products.filter((product) => product.is_sample || product.needs_review || product.option_groups.some((group) => group.is_sample) || product.vat_rate == null || !product.allergens || !product.additives).length;

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <div>
          <span className="admin-eyebrow">HABO DÖNER · VERWALTUNG</span>
          <h1>Bestellungen & Menü</h1>
        </div>
        <div className="admin-top-actions">
          <button type="button" className={`admin-secondary-button ${soundEnabled ? "alarm-enabled" : ""}`} onClick={playTestSound}>
            <BellRing size={15} /> {soundEnabled ? "Alarm aktiv" : "Alarm testen"}
          </button>
          <button type="button" className="admin-secondary-button" onClick={() => runAction(loadAll, "Daten aktualisiert.")}>
            <RefreshCw size={15} /> Aktualisieren
          </button>
          <Link href="/" className="admin-secondary-button"><ArrowLeft size={15} /> Website</Link>
          <button type="button" className="admin-secondary-button" onClick={() => setIsAuthenticated(false)}>Abmelden</button>
        </div>
      </header>

      {message && <p className="admin-banner" role="status">{message}</p>}
      <div className="admin-live-strip">
        <span><i className="admin-live-dot" /> Live-Abfrage alle 5 Sekunden</span>
        <strong>{pendingCount} neue/offene Bestellung{pendingCount === 1 ? "" : "en"}</strong>
        <span>Mollie: {mollieConfigured ? "konfiguriert" : "noch nicht konfiguriert"}</span>
        <span>Rechtstexte: {legalTextsConfirmed ? "bestätigt" : "Entwurf / nicht freigegeben"}</span>
      </div>
      {missingComplianceData > 0 && (
        <div className="admin-warning">
          {missingComplianceData} Produkt(e) ohne vollständige MwSt.-, Allergen- oder Zusatzstoffangaben.
          Vor dem Livebetrieb ergänzen; MwSt.-Sätze fachlich mit der Steuerberatung abstimmen.
        </div>
      )}

      <section className="admin-section">
        <div className="admin-section-heading">
          <div><span className="admin-eyebrow">JETZT IM EINGANG</span><h2>Bestellungen</h2></div>
          <span className="admin-section-count">{orders.length}</span>
        </div>
        {orders.length === 0 ? (
          <p className="admin-empty">Noch keine Bestellungen eingegangen.</p>
        ) : (
          <div className="admin-order-list">
            {orders.map((order) => (
              <article className={`admin-order-card ${order.status === "pending" ? "order-pending" : ""}`} key={order.id}>
                <div className="admin-order-head">
                  <div>
                    <span className="admin-order-number">BESTELLUNG #{order.id}</span>
                    <h3>{order.customer_name}</h3>
                    <p>{new Date(order.created_at).toLocaleString("de-DE")} · {order.delivery_type === "pickup" ? "Abholung" : `Lieferung · ${order.postal_code ?? ""}`}</p>
                  </div>
                  <div className="admin-order-total">
                    <strong>{money(order.total_price)}</strong>
                    <span>{order.payment_method === "cash" ? "Barzahlung" : order.payment_method === "paypal" ? "PayPal" : "Karte"} · {order.payment_status}</span>
                    <span className={`admin-order-status status-${order.status}`}>{order.status}</span>
                  </div>
                </div>
                <div className="admin-order-body">
                  <div>
                    <p><b>Telefon:</b> {order.customer_phone || "—"}</p>
                    {order.customer_address && <p><b>Adresse:</b> {order.customer_address} {order.postal_code}</p>}
                    <ul>
                      {order.items.map((item, index) => (
                        <li key={`${order.id}-${index}`}>
                          {item.quantity} × Nr. {item.product_number ?? "—"} · {item.product_name ?? `Produkt ${item.product_id}`}
                          {item.selected_options?.length > 0 && <small> ({item.selected_options.map((option) => option.name).join(", ")})</small>}
                          <span>{money(item.unit_price * item.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                    {order.delivery_fee > 0 && <p className="admin-fee">Liefergebühr: {money(order.delivery_fee)}</p>}
                    {order.prep_minutes && <p className="admin-fee">Zubereitungszeit: ca. {order.prep_minutes} Min.</p>}
                  </div>
                  <div className="admin-order-buttons">
                    {order.status === "pending" && (
                      <>
                        <button className="admin-accept-button" type="button" onClick={() => changeOrder(order, "accepted")}>Annehmen & Zeit festlegen</button>
                        <button className="admin-reject-button" type="button" onClick={() => changeOrder(order, "rejected")}>Ablehnen</button>
                      </>
                    )}
                    {(order.status === "accepted" || order.status === "preparing") && (
                      <button className="admin-accept-button" type="button" onClick={() => changeOrder(order, "ready")}>Als fertig markieren</button>
                    )}
                    {order.status === "ready" && (
                      <button className="admin-accept-button" type="button" onClick={() => changeOrder(order, "completed")}>Abgeschlossen</button>
                    )}
                    <button className="admin-secondary-button" type="button" onClick={() => printReceipt(order)}><Printer size={15} /> Bon drucken</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="admin-grid">
        <section className="admin-section">
          <div className="admin-section-heading"><div><span className="admin-eyebrow">SPEISEKARTE</span><h2>Produkt anlegen</h2></div></div>
          <form className="admin-form-grid" onSubmit={createProduct}>
            <label>Nr. (Telefonbestellung)<input type="number" min="1" value={productForm.number} onChange={(event) => setProductForm({ ...productForm, number: event.target.value })} placeholder="z. B. 12" /></label>
            <label>Produktname<input required value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} /></label>
            <label>Preis in €<input type="number" min="0" step="0.01" required value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} /></label>
            <label>Kategorie<select required value={productForm.category_id} onChange={(event) => setProductForm({ ...productForm, category_id: event.target.value })}><option value="">Kategorie wählen</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            <label className="admin-wide">Beschreibung<input value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} /></label>
            <label>MwSt.-Satz (%)<input type="number" min="0" max="100" step="0.01" value={productForm.vat_rate} onChange={(event) => setProductForm({ ...productForm, vat_rate: event.target.value })} placeholder="Steuerberatung fragen" /></label>
            <label>Pfand (€)<input type="number" min="0" step="0.01" value={productForm.deposit_amount} onChange={(event) => setProductForm({ ...productForm, deposit_amount: event.target.value })} /></label>
            <label>Allergene<input value={productForm.allergens} onChange={(event) => setProductForm({ ...productForm, allergens: event.target.value })} placeholder="Z. B. Gluten, Milch (prüfen)" /></label>
            <label>Zusatzstoffe<input value={productForm.additives} onChange={(event) => setProductForm({ ...productForm, additives: event.target.value })} placeholder="Angaben gemäß Kennzeichnung" /></label>
            <fieldset className="admin-checklist admin-wide"><legend>Wiederverwendbare Optionsgruppen</legend>{groups.map((group) => <label key={group.id}><input type="checkbox" checked={productForm.option_group_ids.includes(group.id)} onChange={(event) => setProductForm({ ...productForm, option_group_ids: event.target.checked ? [...productForm.option_group_ids, group.id] : productForm.option_group_ids.filter((id) => id !== group.id) })} />{group.name} · {group.choices.length} Auswahlmöglichkeiten</label>)}</fieldset>
            <button className="admin-primary-button admin-wide" type="submit">Produkt speichern</button>
          </form>
          <div className="admin-product-list">
            {products.map((product) => (
              <div className="admin-product-row" key={product.id}>
                <span className="product-nr">Nr. {product.number ?? "—"}</span>
                <div><strong>{product.name}{product.is_sample ? " · BEISPIEL" : product.needs_review ? " · PRÜFEN" : ""}</strong><small>Nr. {product.number ?? "—"} · {money(product.price)} · MwSt. {product.vat_rate == null ? "offen" : `${product.vat_rate}%`} · Pfand {money(product.deposit_amount)}{product.review_note ? ` · ${product.review_note}` : ""}</small></div>
                <button type="button" className="admin-edit-button" onClick={() => editProduct(product)}>Bearbeiten</button>
                {product.is_sample && <button type="button" className="admin-edit-button" onClick={() => { if (!window.confirm("Nur freigeben, wenn Produktname, Preis, Zutaten, Steuer und Kennzeichnungen geprüft sind. Freigeben?")) return; void runAction(async () => { await api(`/api/admin/products/${product.id}`, { method: "PATCH", body: JSON.stringify({ is_sample: false }) }); setProducts(await api<Product[]>("/api/admin/products")); }, "Beispielprodukt freigegeben."); }}>Als echt freigeben</button>}
                {product.needs_review && <button type="button" className="admin-edit-button" onClick={() => { if (!window.confirm(`Prüfung für „${product.name}“ wirklich abschließen? Bitte offene Nr./Inhalts-/Pfandangaben zuerst klären.`)) return; void runAction(async () => { await api(`/api/admin/products/${product.id}`, { method: "PATCH", body: JSON.stringify({ needs_review: false, review_note: null }) }); setProducts(await api<Product[]>("/api/admin/products")); }, "Produktprüfung abgeschlossen."); }}>Prüfung abschließen</button>}
                <button type="button" className={`stock-toggle ${product.is_available ? "in-stock" : "out-stock"}`} onClick={() => toggleStock(product)}>{product.is_available ? "Verfügbar" : "Ausverkauft"}</button>
              </div>
            ))}
          </div>
        </section>

        <section className="admin-section">
          <div className="admin-section-heading"><div><span className="admin-eyebrow">WIEDERVERWENDBAR</span><h2>Optionsgruppen</h2></div></div>
          <p className="admin-help">Einmal anlegen und mehreren Produkten zuordnen. Preise jeder Auswahl sind frei änderbar. Format je Zeile: „Name|Extra-Preis in €“, zum Beispiel „Salami|0,50“.</p>
          <form className="admin-form-grid" onSubmit={createGroup}>
            <label className="admin-wide">Gruppenname<input required value={groupForm.name} onChange={(event) => setGroupForm({ ...groupForm, name: event.target.value })} placeholder="Sauce nach Wahl" /></label>
            <label>Mindest-Auswahl<input type="number" min="0" value={groupForm.min} onChange={(event) => setGroupForm({ ...groupForm, min: event.target.value })} /></label>
            <label>Maximal-Auswahl<input type="number" min="1" value={groupForm.max} onChange={(event) => setGroupForm({ ...groupForm, max: event.target.value })} /></label>
            <label className="admin-wide">Auswahlmöglichkeiten und Extra-Preis je Auswahl (€)<textarea rows={5} required value={groupForm.choices} onChange={(event) => setGroupForm({ ...groupForm, choices: event.target.value })} /></label>
            <label className="admin-check admin-wide"><input type="checkbox" checked={groupForm.required} onChange={(event) => setGroupForm({ ...groupForm, required: event.target.checked, min: event.target.checked && groupForm.min === "0" ? "1" : groupForm.min })} /> Auswahl erforderlich</label>
            <label className="admin-check admin-wide"><input type="checkbox" checked={groupForm.is_sample} onChange={(event) => setGroupForm({ ...groupForm, is_sample: event.target.checked })} /> Als Entwurf markieren (Checkout bleibt gesperrt)</label>
            <button className="admin-primary-button admin-wide" type="submit">Optionsgruppe speichern</button>
          </form>
          <div className="admin-product-list">
            {groups.map((group) => <div className="admin-group-row" key={group.id}><strong>{group.name}{group.is_sample ? " · ENTWURF" : ""}</strong><small>{group.is_required ? "Pflicht" : "Optional"} · min. {group.min_selections} / max. {group.max_selections}</small><p>{group.choices.map((choice) => `${choice.name} (+${money(choice.price_delta)})`).join(" · ")}</p><button className="admin-edit-button" type="button" onClick={() => editOptionGroup(group)}>{group.is_sample ? "Preise bearbeiten & freigeben" : "Optionen & Preise bearbeiten"}</button></div>)}
          </div>
          <form className="admin-inline-form" onSubmit={async (event) => {
            event.preventDefault();
            await runAction(async () => {
              await api("/api/admin/categories", { method: "POST", body: JSON.stringify({ name: categoryForm.name, slug: categoryForm.slug || undefined }) });
              setCategories(await api<Category[]>("/api/categories"));
              setCategoryForm({ name: "", slug: "" });
            }, "Kategorie angelegt.");
          }}>
            <input required aria-label="Neue Kategorie" placeholder="Neue Kategorie" value={categoryForm.name} onChange={(event) => setCategoryForm({ name: event.target.value, slug: event.target.value.toLowerCase().replace(/\s+/g, "-") })} />
            <button className="admin-secondary-button" type="submit">Kategorie hinzufügen</button>
          </form>
        </section>

        <section className="admin-section">
          <div className="admin-section-heading"><div><span className="admin-eyebrow">ÖFFNUNGSZEITEN</span><h2>Wochenplan</h2></div></div>
          <form onSubmit={saveSchedule}>
            <div className="schedule-list">
              {openingHours.map((hour) => (
                <div className="schedule-row" key={hour.weekday}>
                  <strong>{weekdays[hour.weekday]}</strong>
                  <input aria-label={`${weekdays[hour.weekday]} öffnet`} type="time" disabled={hour.is_closed} value={hour.opens_at ?? ""} onChange={(event) => setOpeningHours((current) => current.map((entry) => entry.weekday === hour.weekday ? { ...entry, opens_at: event.target.value } : entry))} />
                  <span>bis</span>
                  <input aria-label={`${weekdays[hour.weekday]} schließt`} type="time" disabled={hour.is_closed} value={hour.closes_at ?? ""} onChange={(event) => setOpeningHours((current) => current.map((entry) => entry.weekday === hour.weekday ? { ...entry, closes_at: event.target.value } : entry))} />
                  <label><input type="checkbox" checked={hour.is_closed} onChange={(event) => setOpeningHours((current) => current.map((entry) => entry.weekday === hour.weekday ? { ...entry, is_closed: event.target.checked } : entry))} /> geschlossen</label>
                </div>
              ))}
            </div>
            <button className="admin-primary-button schedule-save" type="submit">Öffnungszeiten speichern</button>
          </form>
          <div className="admin-subsection">
            <h3>Feiertage & Schließtage</h3>
            <form className="admin-inline-form" onSubmit={saveHoliday}>
              <input required aria-label="Schließtag" type="date" value={holidayForm.closed_on} onChange={(event) => setHolidayForm({ ...holidayForm, closed_on: event.target.value })} />
              <input aria-label="Hinweis" placeholder="Hinweis (optional)" value={holidayForm.note} onChange={(event) => setHolidayForm({ ...holidayForm, note: event.target.value })} />
              <button className="admin-secondary-button" type="submit">Eintragen</button>
            </form>
            {holidays.map((holiday) => <div className="simple-list-row" key={holiday.id}><span>{holiday.closed_on} · {holiday.note || "Geschlossen"}</span><button type="button" onClick={() => runAction(async () => { await api(`/api/admin/holiday-closures/${holiday.id}`, { method: "DELETE" }); setHolidays(await api<Holiday[]>("/api/admin/holiday-closures")); }, "Schließtag entfernt.")}>Entfernen</button></div>)}
          </div>
        </section>

        <section className="admin-section">
          <div className="admin-section-heading"><div><span className="admin-eyebrow">LIEFERUNG</span><h2>PLZ-Gebiete</h2></div></div>
          <form className="admin-inline-form zone-admin-form" onSubmit={saveZone}>
            <input required pattern="\d{5}" maxLength={5} placeholder="PLZ" value={zoneForm.postal_code} onChange={(event) => setZoneForm({ ...zoneForm, postal_code: event.target.value.replace(/\D/g, "") })} />
            <input required type="number" min="0" step="0.01" placeholder="Mindestbestellwert €" value={zoneForm.minimum_order} onChange={(event) => setZoneForm({ ...zoneForm, minimum_order: event.target.value })} />
            <input required type="number" min="0" step="0.01" placeholder="Liefergebühr €" value={zoneForm.delivery_fee} onChange={(event) => setZoneForm({ ...zoneForm, delivery_fee: event.target.value })} />
            <button className="admin-secondary-button" type="submit">PLZ speichern</button>
          </form>
          {zones.map((zone) => <div className="simple-list-row" key={zone.id}><span>{zone.postal_code} · Mindestbestellwert {money(zone.minimum_order)} · Gebühr {money(zone.delivery_fee)}</span><button type="button" onClick={() => runAction(async () => { await api(`/api/admin/delivery-zones/${zone.id}`, { method: "DELETE" }); setZones(await api<DeliveryZone[]>("/api/admin/delivery-zones")); }, "Liefergebiet entfernt.")}>Entfernen</button></div>)}
        </section>

        <section className="admin-section admin-report-section">
          <div className="admin-section-heading"><div><span className="admin-eyebrow">TAGESÜBERSICHT</span><h2>Umsatzbericht</h2></div></div>
          <form className="admin-inline-form" onSubmit={loadReport}>
            <input type="date" aria-label="Berichtsdatum" value={reportDate} onChange={(event) => setReportDate(event.target.value)} />
            <button className="admin-secondary-button" type="submit">Bericht laden</button>
          </form>
          {report && <div className="report-stats"><div><span>Bestellungen</span><strong>{report.orders_count}</strong></div><div><span>Bruttoumsatz</span><strong>{money(report.gross_revenue)}</strong></div><div><span>Bar</span><strong>{report.cash_orders}</strong></div><div><span>Online</span><strong>{report.online_orders}</strong></div></div>}
        </section>
      </div>

      {printingOrder && (
        <section className="receipt-print">
          <h1>HABO DÖNER</h1>
          <p>BESTELLUNG #{printingOrder.id}</p>
          <hr />
          <p>{new Date(printingOrder.created_at).toLocaleString("de-DE")}</p>
          <p>{printingOrder.customer_name}</p>
          {printingOrder.customer_phone && <p>{printingOrder.customer_phone}</p>}
          {printingOrder.customer_address && <p>{printingOrder.customer_address} {printingOrder.postal_code}</p>}
          <p>{printingOrder.delivery_type === "pickup" ? "ABHOLUNG" : "LIEFERUNG"} · {printingOrder.payment_method.toUpperCase()}</p>
          <hr />
          {printingOrder.items.map((item, index) => (
            <div className="receipt-item" key={index}>
              <span>{item.quantity} × {item.product_name ?? `Produkt ${item.product_id}`}</span>
              <b>{money((item.unit_price - item.deposit_amount) * item.quantity)}</b>
              {item.selected_options?.map((option, optionIndex) => <small key={optionIndex}>  · {option.group}: {option.name}</small>)}
              {item.deposit_amount > 0 && <small>  · Pfand: {money(item.deposit_amount * item.quantity)}</small>}
              {item.vat_rate != null && <small>  · MwSt. {item.vat_rate}%</small>}
            </div>
          ))}
          {printingOrder.delivery_fee > 0 && <p>Liefergebühr: {money(printingOrder.delivery_fee)}</p>}
          <hr />
          <h2>GESAMT: {money(printingOrder.total_price)}</h2>
          {printingOrder.prep_minutes && <p>Vorbereitung: {printingOrder.prep_minutes} Minuten</p>}
          <p>Vielen Dank und guten Appetit!</p>
        </section>
      )}
    </main>
  );
}
