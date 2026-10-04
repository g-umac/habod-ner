"use client";

import {
  ArrowDownWideNarrow,
  ArrowRight,
  Check,
  Flame,
  Minus,
  Plus,
  ShoppingBag,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";
type SortMode = "popular" | "name" | "price-asc" | "price-desc" | "number";

type OptionChoice = {
  id: number;
  name: string;
  price_delta: number;
  allergens: string | null;
};

type OptionGroup = {
  id: number;
  name: string;
  is_sample: boolean;
  is_required: boolean;
  min_selections: number;
  max_selections: number;
  choices: OptionChoice[];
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
  popularity_count: number;
  is_sample: boolean;
  needs_review: boolean;
  review_note: string | null;
  vat_rate: number | null;
  allergens: string | null;
  additives: string | null;
  deposit_amount: number;
  option_groups: OptionGroup[];
};

type CartLine = {
  key: string;
  product: Product;
  quantity: number;
  choices: OptionChoice[];
};

type Zone = {
  postal_code: string;
  minimum_order: number;
  delivery_fee: number;
};

const money = (value: number) =>
  new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(value);

function unitPrice(product: Product, choices: OptionChoice[]) {
  return (
    product.price +
    product.deposit_amount +
    choices.reduce((sum, choice) => sum + choice.price_delta, 0)
  );
}

export default function OrderMenu() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeCategory, setActiveCategory] = useState<number | "all">("all");
  const [sortMode, setSortMode] = useState<SortMode>("popular");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orderType, setOrderType] = useState<"pickup" | "delivery">("pickup");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "paypal" | "cash">("cash");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [optionSelection, setOptionSelection] = useState<Record<number, number[]>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [zone, setZone] = useState<Zone | null>(null);
  const [zoneMessage, setZoneMessage] = useState("");
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [isOpen, setIsOpen] = useState<boolean | null>(null);
  const [scheduleConfigured, setScheduleConfigured] = useState<boolean | null>(null);
  const [canOrder, setCanOrder] = useState(false);
  const [onlinePaymentsAvailable, setOnlinePaymentsAvailable] = useState(false);
  const [isMenuLive, setIsMenuLive] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`${API_URL}/api/products`).then((response) => {
        if (!response.ok) throw new Error("Menu konnte nicht geladen werden");
        return response.json() as Promise<Product[]>;
      }),
      fetch(`${API_URL}/api/categories`).then((response) => {
        if (!response.ok) throw new Error("Kategorien konnten nicht geladen werden");
        return response.json() as Promise<Category[]>;
      }),
    ])
      .then(([loadedProducts, loadedCategories]) => {
        if (!active) return;
        setProducts(loadedProducts);
        setCategories(loadedCategories);
        setIsMenuLive(true);
      })
      .catch(() => {
        if (active) setMessage("Die Speisekarte kann gerade nicht geladen werden. Bitte versuche es später erneut.");
      });

    fetch(`${API_URL}/api/operating-status`)
      .then((response) => (response.ok ? response.json() : null))
      .then((value: { is_open: boolean; schedule_configured: boolean; can_order: boolean } | null) => {
        if (active && value) {
          setIsOpen(value.is_open);
          setScheduleConfigured(value.schedule_configured);
          setCanOrder(value.can_order);
        }
      })
      .catch(() => undefined);

    fetch(`${API_URL}/api/status`)
      .then((response) => (response.ok ? response.json() : null))
      .then((value: { payments?: { mollie_configured?: boolean } } | null) => {
        if (active && value) setOnlinePaymentsAvailable(Boolean(value.payments?.mollie_configured));
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (orderType !== "delivery" || !/^\d{5}$/.test(postalCode)) return;
    const controller = new AbortController();
    fetch(`${API_URL}/api/delivery-zones/${postalCode}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Für diese Postleitzahl bieten wir keine Lieferung an.");
        return (await response.json()) as Zone;
      })
      .then((value) => {
        setZone(value);
        setZoneMessage(`Lieferung möglich · ${money(value.delivery_fee)} Liefergebühr`);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name !== "AbortError") {
          setZone(null);
          setZoneMessage(error.message);
        }
      });
    return () => controller.abort();
  }, [orderType, postalCode]);

  const visibleProducts = useMemo(() => {
    const filtered = products.filter((product) =>
      !product.is_sample &&
      (activeCategory === "all" || product.category_id === activeCategory),
    );
    return [...filtered].sort((left, right) => {
      if (sortMode === "popular") {
        return right.popularity_count - left.popularity_count ||
          (left.number ?? Number.MAX_SAFE_INTEGER) - (right.number ?? Number.MAX_SAFE_INTEGER) ||
          left.id - right.id;
      }
      if (sortMode === "name") return left.name.localeCompare(right.name, "de");
      if (sortMode === "price-asc") return left.price - right.price || left.name.localeCompare(right.name, "de");
      if (sortMode === "price-desc") return right.price - left.price || left.name.localeCompare(right.name, "de");
      return (left.number ?? Number.MAX_SAFE_INTEGER) - (right.number ?? Number.MAX_SAFE_INTEGER) ||
        left.name.localeCompare(right.name, "de");
    });
  }, [activeCategory, products, sortMode]);

  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const foodSubtotal = cart.reduce(
    (sum, line) =>
      sum +
      (line.product.price +
        line.choices.reduce((choiceTotal, choice) => choiceTotal + choice.price_delta, 0)) *
        line.quantity,
    0,
  );
  const depositTotal = cart.reduce(
    (sum, line) => sum + line.product.deposit_amount * line.quantity,
    0,
  );
  const subtotal = foodSubtotal + depositTotal;
  const deliveryFee = orderType === "delivery" ? zone?.delivery_fee ?? 0 : 0;
  const total = subtotal + deliveryFee;
  const meetsMinimum = orderType !== "delivery" || !zone || foodSubtotal >= zone.minimum_order;
  const complianceReady = cart.length > 0 && cart.every(
    (line) =>
      !line.product.is_sample &&
    !line.product.needs_review &&
    line.product.vat_rate !== null &&
    Boolean(line.product.allergens?.trim()) &&
    Boolean(line.product.additives?.trim()) &&
    line.choices.every((choice) => Boolean(choice.allergens?.trim())) &&
    line.product.option_groups.every((group) => !group.is_sample),
  );

  function addToCart(product: Product, choices: OptionChoice[]) {
    const choiceIds = choices.map((choice) => choice.id).sort((a, b) => a - b);
    const key = `${product.id}:${choiceIds.join(",")}`;
    setCart((current) => {
      const existing = current.find((line) => line.key === key);
      if (existing) {
        return current.map((line) =>
          line.key === key ? { ...line, quantity: line.quantity + 1 } : line,
        );
      }
      return [...current, { key, product, quantity: 1, choices }];
    });
    setSelectedProduct(null);
    setOptionSelection({});
    setMessage("");
  }

  function adjustQuantity(key: string, delta: number) {
    setCart((current) =>
      current
        .map((line) => (line.key === key ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0),
    );
  }

  function toggleChoice(group: OptionGroup, choice: OptionChoice) {
    setOptionSelection((current) => {
      const selected = current[group.id] ?? [];
      const next = selected.includes(choice.id)
        ? selected.filter((id) => id !== choice.id)
        : group.max_selections === 1
          ? [choice.id]
          : [...selected, choice.id].slice(0, group.max_selections);
      return { ...current, [group.id]: next };
    });
  }

  const canAddOptions =
    selectedProduct?.option_groups.every((group) => {
      const count = optionSelection[group.id]?.length ?? 0;
      return (
        count >= Math.max(group.min_selections, group.is_required ? 1 : 0) &&
        count <= group.max_selections
      );
    }) ?? false;

  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!legalAccepted) {
      setMessage("Bitte bestätige AGB und Datenschutzhinweise.");
      return;
    }
    if (!canOrder || !complianceReady) {
      setMessage("Online-Bestellungen sind noch nicht freigeschaltet. Öffnungszeiten, Rechtstexte und Produktangaben müssen vollständig eingerichtet sein.");
      return;
    }
    if (orderType === "delivery" && !zone) {
      setMessage("Bitte gib eine gültige Liefer-Postleitzahl ein.");
      return;
    }
    if (!meetsMinimum) {
      setMessage(`Der Mindestbestellwert beträgt ${money(zone?.minimum_order ?? 0)}.`);
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_address: orderType === "delivery" ? customerAddress : null,
          postal_code: orderType === "delivery" ? postalCode : null,
          delivery_type: orderType,
          payment_method: paymentMethod,
          legal_accepted: legalAccepted,
          expected_delivery_fee: deliveryFee,
          items: cart.map((line) => ({
            product_id: line.product.id,
            quantity: line.quantity,
            expected_unit_price: unitPrice(line.product, line.choices),
            option_choice_ids: line.choices.map((choice) => choice.id),
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail ?? "Bestellung konnte nicht gesendet werden.");
      if (data.checkout_url) {
        window.location.assign(data.checkout_url as string);
        return;
      }
      setCart([]);
      setCheckoutOpen(false);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerAddress("");
      setLegalAccepted(false);
      setMessage(`Vielen Dank! Deine Bestellung Nr. ${data.order_id} ist eingegangen.`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Die Bestellung konnte nicht gesendet werden.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const cartContents = (
    <>
      {cart.length === 0 ? (
        <div className="cart-empty">
          <ShoppingBag size={26} />
          <p>Dein Warenkorb ist noch leer.</p>
          <span>Such dir etwas Leckeres aus unserer Karte aus.</span>
        </div>
      ) : (
        <div className="cart-lines">
          {cart.map((line) => (
            <article className="cart-line" key={line.key}>
              <div className="cart-line-info">
                <span className="product-nr">Nr. {line.product.number ?? "—"}</span>
                <h4>{line.product.name}</h4>
                {line.choices.length > 0 && (
                  <p>{line.choices.map((choice) => `${choice.name} (+${money(choice.price_delta)})`).join(", ")}</p>
                )}
                <strong>{money((unitPrice(line.product, line.choices) - line.product.deposit_amount) * line.quantity)}</strong>
                {line.product.deposit_amount > 0 && (
                  <p>Pfand: {money(line.product.deposit_amount * line.quantity)}</p>
                )}
              </div>
              <div className="quantity-stepper" aria-label={`Menge ${line.product.name}`}>
                <button
                  type="button"
                  aria-label="Menge verringern"
                  onClick={() => adjustQuantity(line.key, -1)}
                >
                  <Minus size={13} />
                </button>
                <span>{line.quantity}</span>
                <button
                  type="button"
                  aria-label="Menge erhöhen"
                  onClick={() => adjustQuantity(line.key, 1)}
                >
                  <Plus size={13} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="cart-total-block">
        <div className="cart-total-row"><span>Speisen & Optionen</span><span>{money(foodSubtotal)}</span></div>
        {depositTotal > 0 && <div className="cart-total-row"><span>Pfand</span><span>{money(depositTotal)}</span></div>}
        {orderType === "delivery" && (
          <div className="cart-total-row"><span>Liefergebühr</span><span>{money(deliveryFee)}</span></div>
        )}
        <div className="cart-total-row cart-grand-total"><span>Gesamt</span><span>{money(total)}</span></div>
        <small>MwSt.-Angaben werden vor dem Livebetrieb geprüft; Pfand wird separat ausgewiesen.</small>
        <button
          type="button"
          className="button button-dark checkout-trigger"
          disabled={!cart.length || !meetsMinimum || !canOrder || !complianceReady}
          onClick={() => {
            setCartOpen(false);
            setCheckoutOpen(true);
          }}
        >
          Zur Kasse <ArrowRight size={16} />
        </button>
      </div>
    </>
  );

  return (
    <>
      <header className="ordering-header">
        <Link className="brand ordering-brand" href="/" aria-label="Habo Döner Startseite">
          <span className="brand-mark">H</span>
          <span className="brand-name">HABO<span>DÖNER</span></span>
        </Link>
        <p className="ordering-header-note">FRISCH · LECKER · HABO</p>
        <Link className="admin-shortcut" href="/admin">Adminbereich <ArrowRight size={14} /></Link>
      </header>

      <section className="order-hero">
        <div className="order-hero-copy">
          <span className="order-hero-kicker">WILLKOMMEN BEI HABO</span>
          <h1>Gutes Essen.<br /><em>Gute Laune.</em></h1>
          <p>Dein Lieblingsessen ist nur ein paar Klicks entfernt.</p>
        </div>
        <div className="order-hero-photo" role="img" aria-label="Frisch zubereiteter Döner" />
        <div className="order-status-pill">
          <span className={`status-dot ${isOpen ? "is-open" : isOpen === false ? "is-closed" : ""}`} />
            {scheduleConfigured !== true
              ? "Öffnungszeiten werden eingerichtet"
              : isOpen
                ? canOrder
                  ? "Jetzt geöffnet"
                  : "Bestellungen noch nicht freigeschaltet"
                : "Derzeit geschlossen"}
        </div>
      </section>

      {message && <div className="order-notice" role="status">{message}</div>}
      {!isMenuLive && (
        <p className="sample-menu-note">
          Die Speisekarte ist gerade nicht erreichbar. Bitte versuche es später erneut.
        </p>
      )}
      {isMenuLive && products.some((product) => !product.is_sample && (product.needs_review || product.option_groups.some((group) => group.is_sample))) && (
        <p className="sample-menu-note">
          Einige Artikel und Auswahlgruppen sind noch in Prüfung und derzeit nicht online bestellbar.
        </p>
      )}
      {isMenuLive && !canOrder && (
        <p className="sample-menu-note">Online-Bestellungen sind derzeit nicht freigeschaltet. Bitte prüfe Öffnungszeiten und Betriebseinstellungen.</p>
      )}

      <div className="ordering-layout">
        <div className="menu-column">
          <div className="menu-toolbar">
            <div className="menu-toolbar-heading">
              <span className="menu-eyebrow">UNSERE SPEISEKARTE</span>
              <h2>Was darf’s heute sein?</h2>
              <p>{visibleProducts.length} Gerichte {activeCategory === "all" ? "auf der Karte" : `in ${categories.find((category) => category.id === activeCategory)?.name ?? "dieser Kategorie"}`}</p>
            </div>
            <label className="menu-sort-control">
              <ArrowDownWideNarrow size={16} aria-hidden="true" />
              <span className="visually-hidden">Speisen sortieren</span>
              <select value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)} aria-label="Speisen sortieren">
                <option value="popular">Am beliebtesten</option>
                <option value="number">Menü-Nummer</option>
                <option value="name">Name A–Z</option>
                <option value="price-asc">Preis: aufsteigend</option>
                <option value="price-desc">Preis: absteigend</option>
              </select>
            </label>
          </div>
          <nav className="category-bar" aria-label="Speisekarten-Kategorien">
            <button
              type="button"
              className={activeCategory === "all" ? "active" : ""}
              onClick={() => setActiveCategory("all")}
            >
              <span>Alles</span>
              <small>{products.filter((product) => !product.is_sample).length}</small>
            </button>
            {[...categories].sort((left, right) => left.id - right.id).map((category) => (
              <button
                type="button"
                key={category.id}
                className={activeCategory === category.id ? "active" : ""}
                onClick={() => setActiveCategory(category.id)}
              >
                <span>{category.name}</span>
                <small>{products.filter((product) => !product.is_sample && product.category_id === category.id).length}</small>
              </button>
            ))}
          </nav>
          {sortMode === "popular" && visibleProducts.every((product) => product.popularity_count === 0) && (
            <p className="menu-sort-note"><Flame size={14} /> Die Beliebtheit zeigt sich nach den ersten Bestellungen. Bis dahin sortieren wir nach Menü-Nummer.</p>
          )}
          <div className="menu-list">
            {visibleProducts.map((product) => {
              const reviewPending = product.needs_review || product.option_groups.some((group) => group.is_sample);
              return (
              <article className={`order-product ${product.is_available ? "" : "sold-out"}`} key={product.id}>
                <div className="order-product-topline">
                  <span className="product-nr">Nr. {product.number ?? "—"}</span>
                  {product.deposit_amount > 0 && (
                    <span className="deposit-label">+ {money(product.deposit_amount)} Pfand</span>
                  )}
                </div>
                <div className="order-product-copy">
                  <div className="order-product-name">
                    <h3>{product.name}</h3>
                    {product.option_groups.length > 0 && (
                      <span className="choose-tag">Wahlmöglichkeiten</span>
                    )}
                  </div>
                  <p>{product.description}</p>
                  {reviewPending && <p className="product-review-pending">Artikel/Option wird geprüft; Onlinebestellung derzeit nicht möglich.</p>}
                  <p className="allergen-note">
                    Allergene: {product.allergens || "Bitte frag unser Team."}
                    {product.additives ? ` · Zusatzstoffe: ${product.additives}` : ""}
                  </p>
                  <div className="order-product-bottom">
                    <strong>{money(product.price)}</strong>
                    <button
                      type="button"
                      className="add-product-button"
                      disabled={!product.is_available || reviewPending}
                      onClick={() => {
                        if (!product.is_available || reviewPending) return;
                        if (product.option_groups.length) {
                          setSelectedProduct(product);
                          setOptionSelection({});
                        } else {
                          addToCart(product, []);
                        }
                      }}
                    >
                      {!product.is_available
                        ? "Ausverkauft"
                        : reviewPending
                          ? "In Prüfung"
                          : <>Hinzufügen <Plus size={15} /></>}
                    </button>
                  </div>
                </div>
              </article>
              );
            })}
            {isMenuLive && visibleProducts.length === 0 && (
              <p className="empty-menu-state">In dieser Kategorie sind derzeit keine Speisen eingetragen.</p>
            )}
          </div>
          <aside className="tax-note">
            <strong>Hinweis:</strong> Umsatzsteuersätze, Allergen- und Zusatzstoffangaben werden vor dem Livebetrieb
            produktbezogen ergänzt und fachlich geprüft.
          </aside>
          <section className="order-legal-links" aria-label="Rechtliche Informationen">
            <a href="/impressum">Impressum</a>
            <a href="/datenschutz">Datenschutz</a>
            <a href="/agb">AGB</a>
          </section>
        </div>

        <aside className="cart-panel">
          <div className="cart-panel-heading">
            <div><span className="cart-kicker">DEINE AUSWAHL</span><h2>Warenkorb</h2></div>
            <span className="cart-count">{itemCount}</span>
          </div>
          <div className="order-type-switch" aria-label="Abholung oder Lieferung">
            <button
              type="button"
              className={orderType === "pickup" ? "selected" : ""}
              onClick={() => setOrderType("pickup")}
            >
              Abholung
            </button>
            <button
              type="button"
              className={orderType === "delivery" ? "selected" : ""}
              onClick={() => setOrderType("delivery")}
            >
              Lieferung
            </button>
          </div>
          {orderType === "delivery" && (
            <div className="zone-check">
              <label htmlFor="postal-code">Deine Postleitzahl</label>
              <input
                id="postal-code"
                inputMode="numeric"
                maxLength={5}
                value={postalCode}
                onChange={(event) => {
                  setPostalCode(event.target.value.replace(/\D/g, ""));
                  setZone(null);
                  setZoneMessage("");
                }}
                placeholder="z. B. 10115"
              />
              {zoneMessage && <p className={zone ? "zone-valid" : "zone-invalid"}>{zoneMessage}</p>}
              {zone && foodSubtotal < zone.minimum_order && (
                <p className="zone-invalid">Mindestbestellwert: {money(zone.minimum_order)}</p>
              )}
            </div>
          )}
          {cartContents}
        </aside>
      </div>

      <footer className="ordering-footer">
        <Link className="brand footer-brand" href="/" aria-label="Habo Döner Startseite">
          <span className="brand-mark">H</span><span className="brand-name">HABO<span>DÖNER</span></span>
        </Link>
        <span>Guten Appetit und bis bald bei Habo.</span>
        <small>© {new Date().getFullYear()} Habo Döner</small>
      </footer>

      {itemCount > 0 && (
        <button className="mobile-cart-button" type="button" onClick={() => setCartOpen(true)}>
          <ShoppingBag size={18} /> Warenkorb ansehen <span>{itemCount}</span><b>{money(total)}</b>
        </button>
      )}

      {cartOpen && (
        <div className="order-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCartOpen(false);
        }}>
          <section className="order-dialog cart-dialog" role="dialog" aria-modal="true" aria-label="Warenkorb">
            <button className="dialog-close" type="button" onClick={() => setCartOpen(false)} aria-label="Schließen"><X /></button>
            <div className="cart-panel-heading"><div><span className="cart-kicker">DEINE AUSWAHL</span><h2>Warenkorb</h2></div><span className="cart-count">{itemCount}</span></div>
            <div className="order-type-switch">
              <button type="button" className={orderType === "pickup" ? "selected" : ""} onClick={() => setOrderType("pickup")}>Abholung</button>
              <button type="button" className={orderType === "delivery" ? "selected" : ""} onClick={() => setOrderType("delivery")}>Lieferung</button>
            </div>
            {orderType === "delivery" && (
              <div className="zone-check">
                <label htmlFor="mobile-postal-code">Deine Postleitzahl</label>
                <input id="mobile-postal-code" inputMode="numeric" maxLength={5} value={postalCode} onChange={(event) => { setPostalCode(event.target.value.replace(/\D/g, "")); setZone(null); setZoneMessage(""); }} placeholder="z. B. 10115" />
                {zoneMessage && <p className={zone ? "zone-valid" : "zone-invalid"}>{zoneMessage}</p>}
              </div>
            )}
            {cartContents}
          </section>
        </div>
      )}

      {selectedProduct && (
        <div className="order-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedProduct(null);
        }}>
          <section className="order-dialog options-dialog" role="dialog" aria-modal="true" aria-labelledby="options-title">
            <button className="dialog-close" type="button" onClick={() => setSelectedProduct(null)} aria-label="Schließen"><X /></button>
            <span className="product-nr">Nr. {selectedProduct.number ?? "—"}</span>
            <h2 id="options-title">{selectedProduct.name}</h2>
            <p className="dialog-description">Wähle deine gewünschten Optionen.</p>
            {[...selectedProduct.option_groups]
              .sort((left, right) => Number(left.name.endsWith("Extras")) - Number(right.name.endsWith("Extras")))
              .map((group) => (
              <fieldset className={`option-fieldset ${group.name.endsWith("Extras") ? "extra-toppings-fieldset" : ""}`} key={group.id}>
                <legend>{group.name}<span>{group.is_required || group.min_selections > 0 ? "Pflicht" : "Optional"}</span></legend>
                {group.name.endsWith("Extras") && (
                  <p className="extra-toppings-prompt">Möchtest du noch etwas extra? Der jeweilige Aufpreis wird angezeigt.</p>
                )}
                {group.choices.map((choice) => {
                  const checked = (optionSelection[group.id] ?? []).includes(choice.id);
                  return (
                    <label className="option-choice" key={choice.id}>
                      <input
                        type={group.max_selections === 1 ? "radio" : "checkbox"}
                        name={`group-${group.id}`}
                        checked={checked}
                        onChange={() => toggleChoice(group, choice)}
                      />
                      <span>{choice.name}</span>
                      <small>{choice.price_delta ? `+ ${money(choice.price_delta)}` : "inklusive"}</small>
                      {choice.allergens && <small>Allergene: {choice.allergens}</small>}
                    </label>
                  );
                })}
                <small className="option-selection-hint">
                  {group.is_required || group.min_selections > 0
                    ? `Bitte mindestens ${Math.max(group.min_selections, 1)} auswählen`
                    : `Bis zu ${group.max_selections} auswählen`}
                </small>
              </fieldset>
            ))}
            <button
              className="button button-dark options-add-button"
              type="button"
              disabled={!canAddOptions}
              onClick={() => {
                const chosen = selectedProduct.option_groups.flatMap((group) =>
                  group.choices.filter((choice) => (optionSelection[group.id] ?? []).includes(choice.id)),
                );
                addToCart(selectedProduct, chosen);
              }}
            >
              In den Warenkorb · {money(unitPrice(selectedProduct, selectedProduct.option_groups.flatMap((group) =>
                group.choices.filter((choice) => (optionSelection[group.id] ?? []).includes(choice.id)),
              )))} <Plus size={16} />
            </button>
          </section>
        </div>
      )}

      {checkoutOpen && (
        <div className="order-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !submitting) setCheckoutOpen(false);
        }}>
          <section className="order-dialog checkout-dialog" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
            <button className="dialog-close" type="button" onClick={() => setCheckoutOpen(false)} aria-label="Schließen" disabled={submitting}><X /></button>
            <span className="cart-kicker">FAST GESCHAFFT</span>
            <h2 id="checkout-title">Deine Bestellung</h2>
            <p className="dialog-description">{orderType === "pickup" ? "Abholung bei Habo" : "Lieferung an deine Adresse"} · Gesamt {money(total)}</p>
            <form className="checkout-form" onSubmit={submitOrder}>
              <label>Name<input required maxLength={120} value={customerName} onChange={(event) => setCustomerName(event.target.value)} autoComplete="name" /></label>
              <label>Telefonnummer<input required type="tel" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} autoComplete="tel" /></label>
              {orderType === "delivery" && (
                <>
                  <label>Straße und Hausnummer<input required value={customerAddress} onChange={(event) => setCustomerAddress(event.target.value)} autoComplete="street-address" /></label>
                  <label>Postleitzahl<input required inputMode="numeric" maxLength={5} value={postalCode} onChange={(event) => { setPostalCode(event.target.value.replace(/\D/g, "")); setZone(null); setZoneMessage(""); }} autoComplete="postal-code" /></label>
                </>
              )}
              <fieldset className="payment-methods">
                <legend>Zahlungsart</legend>
                <label><input type="radio" name="payment" disabled={!onlinePaymentsAvailable} checked={paymentMethod === "card"} onChange={() => setPaymentMethod("card")} /> Karte <span>{onlinePaymentsAvailable ? "Apple Pay & Google Pay, sofern bei Mollie aktiviert" : "Onlinezahlung noch nicht eingerichtet"}</span></label>
                <label><input type="radio" name="payment" disabled={!onlinePaymentsAvailable} checked={paymentMethod === "paypal"} onChange={() => setPaymentMethod("paypal")} /> PayPal</label>
                <label><input type="radio" name="payment" checked={paymentMethod === "cash"} onChange={() => setPaymentMethod("cash")} /> Bar bei Abholung/Lieferung</label>
              </fieldset>
              <label className="legal-consent">
                <input type="checkbox" checked={legalAccepted} onChange={(event) => setLegalAccepted(event.target.checked)} />
                <span>Ich akzeptiere die <a href="/agb" target="_blank">AGB</a> und habe die <a href="/datenschutz" target="_blank">Datenschutzhinweise</a> gelesen.</span>
              </label>
              <p className="checkout-legal-note">Mit Klick auf „zahlungspflichtig bestellen“ gibst du eine verbindliche Bestellung ab.</p>
              {message && <p className="checkout-error" role="alert">{message}</p>}
              <button className="button button-dark submit-order-button" type="submit" disabled={submitting || !legalAccepted || !meetsMinimum}>
                {submitting ? "Wird übermittelt …" : "zahlungspflichtig bestellen"}
                {!submitting && <Check size={16} />}
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
