// "Enjoying Hub?": a small stack of two plates at the bottom of the session list, over ☰ and the limits. It appears once the
// hub's chat has given its first finished answer (the person has seen the hub work), not at install. In front: a review on
// Product Hunt; behind it, an empty strip that peeks out over it: a star on GitHub. The pointer over the stack (or the focus
// inside it) opens it: both plates whole, each with its cross. A touch screen has no hover: the first tap on the folded stack
// opens it, a tap elsewhere folds it. Nothing is requested from anywhere: a plate is a plain link that opens in a new tab;
// the page cannot know whether the star or the review was given, so a plate goes away for good after its link or its own
// cross, and the other one stays.
// "Gone" is kept per plate in this browser (localStorage): it is a matter of this screen, not of the hub's state. The former
// card was the star alone and wrote "hub.star" = "gone": that answer is kept as the star plate's, the review still shows.
import { $, el, icon, kit } from "./dom.js";
import { S } from "./state.js";
import { t } from "./i18n.js";

export const STAR_URL = "https://github.com/icons8/hub";
export const REVIEW_URL = "https://www.producthunt.com/products/hub-20/reviews";
export const STAR_KEY = "hub.star";   // "gone" — the star plate is closed for good in this browser
export const REVIEW_KEY = "hub.review";   // "gone" — the review plate is closed for good in this browser

// Product Hunt's own mark (a brand sign, not one of the page's icons): its red circle with the white P
const PH_MARK = '<svg viewBox="0 0 22 22" width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="8.8" fill="#FF5E50"/>'
  + '<path fill="#fff" fill-rule="evenodd" d="M9 6.6h3.1a2.8 2.8 0 0 1 0 5.6h-1.3v3.2H9zm1.8 1.7v2.2h1.3a1.1 1.1 0 0 0 0-2.2z"/></svg>';

// the signs are the page's own icons: the sprite's (Classic) or the theme's (Clean has its own star and cross)
// each sits in a white circle on the plate's right
const circle = (sign) => { const c = el("span", "star-sign"); c.append(sign); return c; };
const starSign = () => { const i = icon("star"); i.classList.add("star-ic"); return circle(i); };
const phSign = () => { const s = el("span", "star-ph"); s.innerHTML = PH_MARK; return circle(s); };

// the plates, the front one first (the order of the page and of Tab)
const PLATES = [
  { id: "review", key: REVIEW_KEY, url: REVIEW_URL, title: "web.star.review", text: "web.star.review_line", cls: "star-pr", sign: phSign },
  { id: "star", key: STAR_KEY, url: STAR_URL, title: "web.star.go", text: "web.star.star_line", cls: "star-go", sign: starSign },
];

const goneHere = new Set();   // closed in this page's life even where localStorage is not available

const gone = (p) => {
  try { return goneHere.has(p.id) || localStorage.getItem(p.key) === "gone"; } catch { return goneHere.has(p.id); }
};
function setGone(p) {
  goneHere.add(p.id);
  try { localStorage.setItem(p.key, "gone"); } catch { /* no storage — until the page is reloaded */ }
}

// the hub's chat answered the owner at least once (the core's `owner_out`: the seq of its last result for him)
const hubAnswered = () => !!S.snap?.sessions?.some((s) => s.kind === "hub" && s.owner_out > 0);

const noHover = () => matchMedia("(hover: none)").matches;

function plate(p, card) {
  const box = el("div", "star-plate");
  box.dataset.plate = p.id;
  const close = el("button", "star-x");
  close.type = "button";
  close.setAttribute("aria-label", t("web.star.close"));
  close.title = t("web.star.close");
  close.append(icon("close"));
  const shut = () => { setGone(p); starCard(); };
  close.addEventListener("click", shut);
  close.addEventListener("auxclick", (e) => { if (e.button === 1) shut(); });   // a middle click is an answer too
  const go = el("a", p.cls);
  go.href = p.url;
  go.target = "_blank";
  go.rel = "noopener noreferrer";
  const words = el("span", "star-w");
  words.append(el("span", "star-t", t(p.title)), el("span", "star-s", t(p.text)));
  go.append(words, p.sign());
  go.addEventListener("click", (e) => {
    // a touch screen, the stack folded: the tap opens it — the person sees the plates and their crosses before following one
    if (noHover() && card.dataset.open !== "1") {
      e.preventDefault();
      card.dataset.open = "1";
      return;
    }
    setTimeout(shut);   // the link opens the tab itself; the plate leaves right after
  });
  go.addEventListener("auxclick", (e) => { if (e.button === 1) setTimeout(shut); });   // a middle click opens the tab without a click
  box.append(close, go);
  return box;
}

// where the focus goes when a plate takes it away with it: the same control if it was only drawn again, else the cross of
// the plate that stays, else the session list — not the top of the page
function keepFocus(card) {
  const at = document.activeElement;
  if (!card.contains(at)) return () => {};
  const id = at.closest(".star-plate")?.dataset.plate, cls = [...at.classList].find((c) => /^star-(x|go|pr)$/.test(c));
  return () => {
    const c = $("star-card");
    const there = c?.querySelector(`[data-plate="${id}"] .${cls}`) || c?.querySelector(".star-x");
    if (there) return there.focus({ preventScroll: true });
    const list = $("list");
    if (!list) return;
    list.tabIndex = -1;   // the next Tab goes to the first row
    list.focus({ preventScroll: true });
  };
}

// a tap on the stack opens it (the strip of the plate behind too), a tap anywhere else folds it
function fold(e) {
  const c = $("star-card");
  if (c && !c.contains(e.target)) delete c.dataset.open;
}
function tap(e) {
  if (e.target.closest("a, button")) return;
  e.currentTarget.dataset.open = "1";
}

// called on every redraw of the list: puts the stack in or takes it out; the same node stays while it is shown
export function starCard() {
  const foot = $("aside-foot");
  if (!foot) return;
  let card = $("star-card");
  const shown = hubAnswered() ? PLATES.filter((p) => !gone(p)) : [];
  if (!shown.length) {
    const back = card ? keepFocus(card) : null;
    card?.remove();
    back?.();
    return;
  }
  if (!card) {
    card = el("div", "star-card");
    card.id = "star-card";
    card.setAttribute("role", "region");
    card.addEventListener("click", tap);
    document.addEventListener("pointerdown", fold, true);
    foot.before(card);
  }
  card.setAttribute("aria-label", t("web.star.title"));
  const plates = shown.map((p) => p.id).join(" "), look = `${kit.icons.star || ""}|${kit.icons.close || ""}`;
  if (card.dataset.plates === plates && card.dataset.look === look) return;   // nothing changed: the focus stays put
  card.dataset.plates = plates;
  card.dataset.look = look;   // the signs come from the page's theme: another theme draws them again
  const back = keepFocus(card);
  card.replaceChildren(...shown.map((p) => plate(p, card)));
  back();
}
