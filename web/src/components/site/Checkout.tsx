"use client";

import { PRICE, byId, useBag } from "./bag";
import { TURN } from "./bottle";
import "./site.css";

/**
 * One-page checkout: contact, delivery, payment, with the order beside it.
 * The payment provider is still to be chosen with the client, so the payment fields are placeholders
 * and nothing is charged or sent: the order is completed on the current shop until checkout goes live.
 */
const SHOP = "https://maliksaroma.com";

export function Checkout() {
  const { lines, gift, count } = useBag();
  const items = Object.entries(lines).map(([id, n]) => ({ p: byId(id)!, n })).filter((x) => x.p);
  const total = count * PRICE;
  return (
    <div className="v co" data-tone="light">
      <header className="co-top">
        <a href="/" className="co-brand"><img src="/brand/mark-alpha.png" alt="" width={26} height={24} />MALIK&apos;S AROMA</a>
        <a href="/" className="v-mono co-back">← Back to the house</a>
      </header>
      <main className="co-grid">
        <div className="co-form">
          <h1 className="co-h">Checkout</h1>
          <p className="v-mono co-steps"><b>01 Contact</b> · 02 Delivery · 03 Payment</p>
          <p className="co-note" role="note">Payments are not connected yet, so nothing on this page is sent or charged. To order today, complete it on <a href={SHOP}>maliksaroma.com</a>.</p>
          <div className="co-express">
            <button type="button" className="co-apple" disabled>Apple Pay</button>
            <button type="button" className="co-wa" disabled title="The WhatsApp link is still to come">Order on WhatsApp</button>
          </div>
          <p className="v-mono co-or"><span>or pay by card</span></p>
          <fieldset disabled>
            <legend>Contact</legend>
            <div className="co-row">
              <label>Email<input type="email" placeholder="you@example.com" autoComplete="off" /></label>
              <label>Phone (for delivery updates)<input type="tel" placeholder="07…" autoComplete="off" /></label>
            </div>
          </fieldset>
          <fieldset disabled>
            <legend>Delivery</legend>
            <div className="co-row">
              <label>First name<input autoComplete="off" /></label>
              <label>Last name<input autoComplete="off" /></label>
            </div>
            <label>Address<input placeholder="Start typing your postcode" autoComplete="off" /></label>
            <div className="co-row co-row3">
              <label>Town or city<input autoComplete="off" /></label>
              <label>Postcode<input autoComplete="off" /></label>
              <label>Country<input value="United Kingdom" readOnly /></label>
            </div>
            <p className="co-free"><span>UK delivery</span><span>Free</span></p>
          </fieldset>
          <fieldset disabled>
            <legend>Payment</legend>
            <label>Card number<input placeholder="1234 1234 1234 1234" autoComplete="off" /></label>
            <div className="co-row">
              <label>Expiry<input placeholder="MM / YY" autoComplete="off" /></label>
              <label>Security code<input placeholder="CVC" autoComplete="off" /></label>
            </div>
          </fieldset>
        </div>
        <aside className="co-sum" aria-label="Your order">
          <h2>Your order</h2>
          {items.length === 0 ? (
            <p className="co-empty">Your bag is empty. <a href="/#house">Find an oil →</a></p>
          ) : (
            <ul>
              {items.map(({ p, n }) => (
                <li key={p.id}>
                  <img src={TURN.light[2]} alt="" />
                  <div><p className="co-name">{p.name}</p><p className="v-mono co-meta">{p.family} · 12ml · ×{n}</p></div>
                  <p className="co-price">£{n * PRICE}</p>
                </li>
              ))}
            </ul>
          )}
          {gift.on && (
            <p className="co-gift"><em>A gift</em>{gift.note ? ` Handwritten note: “${gift.note}”` : " With a handwritten note."}</p>
          )}
          <dl>
            <div><dt>Subtotal · {count} {count === 1 ? "oil" : "oils"}</dt><dd>£{total}</dd></div>
            <div><dt>UK delivery</dt><dd>Free</dd></div>
            <div className="co-total"><dt>Total</dt><dd>£{total}</dd></div>
          </dl>
          <a className="co-pay" href={SHOP}>Complete your order on maliksaroma.com <span aria-hidden="true">→</span></a>
          <p className="co-small">Card payments open here once the shop&apos;s payment provider is connected.</p>
        </aside>
      </main>
    </div>
  );
}

/** The order-confirmed screen, as designed. Shown here as a design preview: no order exists behind it. */
export function Confirmed() {
  return (
    <div className="v cf" data-tone="dark">
      <p className="v-mono cf-preview" role="note">Design preview · no order has been placed</p>
      <div className="cf-text">
        <p className="v-mono">Order confirmed</p>
        <h1>Thank <em>you.</em></h1>
        <p className="cf-p">Your oils are being prepared in our London atelier. We&apos;ll email your receipt, and message you when it ships.</p>
        <div className="cf-act">
          <a href="/" className="cf-home">Back to the house</a>
          <a href="/#find" className="v-link">Find your next scent <span aria-hidden="true">→</span></a>
        </div>
      </div>
      <img className="cf-bottle" src={TURN.dark[2]} alt="" />
    </div>
  );
}
