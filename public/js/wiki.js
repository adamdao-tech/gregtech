const WIKI = "https://wiki.gtnewhorizons.com";
const API = WIKI + "/w/api.php";

const pages = [...document.querySelectorAll(".page")];
const navLinks = [...document.querySelectorAll(".sidebar a.nav[href^='#']")];
const pager = document.getElementById("pager");
const gtBody = document.getElementById("gtwikiBody");
const gtSection = document.getElementById("gtwiki");
const order = navLinks.map((a) => a.getAttribute("href").slice(1)).filter((h) => !h.includes("/") && h !== "hledat");

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toSlug = (title) => encodeURIComponent(title.replace(/ /g, "_"));
const fromSlug = (slug) => decodeURIComponent(slug).replace(/_/g, " ");

/* ================================================================ ROUTER */
function route() {
  const hash = location.hash.slice(1) || "uvod";
  if (hash.startsWith("wiki/")) return showArticle(hash.slice(5));
  if (hash === "hledat" || hash.startsWith("hledat/")) return showSearch(hash.slice(7));
  show(hash);
}

function activate(id, navMatch) {
  pages.forEach((p) => p.classList.toggle("active", p.id === id));
  navLinks.forEach((a) => a.classList.toggle("active", navMatch(a)));
  document.body.classList.remove("menu-open");
  hideSuggest();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function show(id) {
  if (!pages.some((p) => p.id === id) || id === "gtwiki") id = "uvod";
  activate(id, (a) => a.getAttribute("href") === "#" + id);
  const page = document.getElementById(id);
  document.title = `${page.dataset.title} – GTNH wiki pro začátečníky`;

  const i = order.indexOf(id);
  const prev = order[i - 1], next = order[i + 1];
  const t = (pid) => document.getElementById(pid).dataset.title;
  pager.hidden = false;
  pager.innerHTML =
    (prev ? `<a href="#${prev}"><span>← Předchozí</span>${t(prev)}</a>` : "<i></i>") +
    (next ? `<a href="#${next}" style="text-align:right"><span>Další →</span>${t(next)}</a>` : "<i></i>");
}

window.addEventListener("hashchange", route);

/* ================================================================ GTNH WIKI – API */
const cache = new Map();
async function api(params) {
  const qs = new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...params });
  const key = qs.toString();
  if (cache.has(key)) return cache.get(key);
  const p = fetch(`${API}?${key}`).then((r) => {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  });
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  return p;
}

/* ================================================================ ČLÁNEK */
let articleToken = 0;
async function showArticle(slug) {
  const [rawTitle, rawAnchor] = slug.split("#");
  const anchor = rawAnchor ? decodeURIComponent(rawAnchor) : "";
  const title = fromSlug(rawTitle);
  activate("gtwiki", (a) => a.dataset.route === "wiki" && title === "Main Page");
  pager.hidden = true;
  document.title = `${title} – GTNH wiki`;
  const token = ++articleToken;
  gtBody.innerHTML = `<div class="kicker">GTNH wiki</div><h1>${esc(title)}</h1><p class="loading">Načítám článek…</p>`;

  try {
    const data = await api({ action: "parse", page: title, prop: "text|displaytitle", redirects: "1", disableeditsection: "1" });
    if (token !== articleToken) return;
    if (data.error) {
      gtBody.innerHTML = `<h1>${esc(title)}</h1>
        <div class="callout warn">Článek „${esc(title)}“ na GTNH wiki neexistuje.</div>
        <p><a class="btn" href="#hledat/${toSlug(title)}">🔎 Hledat „${esc(title)}“</a></p>`;
      return;
    }
    const realTitle = data.parse.title;
    const url = `${WIKI}/wiki/${realTitle.replace(/ /g, "_")}`;
    const tr = `https://wiki-gtnewhorizons-com.translate.goog/wiki/${encodeURI(realTitle.replace(/ /g, "_"))}?_x_tr_sl=en&_x_tr_tl=cs&_x_tr_hl=cs`;
    gtBody.innerHTML = `
      <div class="wiki-head">
        <div>
          <div class="kicker">GTNH wiki · anglicky</div>
          <h1>${esc(realTitle)}</h1>
        </div>
        <div class="wiki-actions">
          <a class="btn ghost small" href="#hledat">🔎 Hledat</a>
          <a class="btn ghost small" href="#wiki/Main_Page">📚 Rozcestník</a>
          <a class="btn ghost small" href="${tr}" target="_blank" rel="noopener">🇨🇿 Přeložit</a>
          <a class="btn ghost small" href="${url}" target="_blank" rel="noopener">↗ Originál</a>
        </div>
      </div>
      <div class="wikitext">${clean(data.parse.text)}</div>
      <p class="wiki-license">Obsah: <a href="${url}" target="_blank" rel="noopener">GTNH wiki – ${esc(realTitle)}</a>, licence <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p>`;
    document.title = `${realTitle} – GTNH wiki`;
    if (anchor) document.getElementById("w-" + anchor)?.scrollIntoView();
  } catch (err) {
    if (token !== articleToken) return;
    gtBody.innerHTML = `<h1>${esc(title)}</h1>
      <div class="callout bad">GTNH wiki se nepodařilo načíst. Zkus to za chvíli, nebo otevři <a href="${WIKI}/wiki/${toSlug(title)}" target="_blank" rel="noopener">originál</a>.</div>`;
  }
}

// Vyčištění HTML z MediaWiki – bezpečně a ve stylu našeho webu
function clean(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const root = doc.body;

  root.querySelectorAll("script, style, link, meta, iframe, object, embed, form, input, button, noscript, .navbox, .mw-editsection, .toctogglecheckbox, .toctogglespan").forEach((el) => el.remove());

  root.querySelectorAll("*").forEach((el) => {
    for (const attr of [...el.attributes]) {
      const n = attr.name.toLowerCase();
      if (n.startsWith("on") || n === "bgcolor" || n === "color") el.removeAttribute(attr.name);
    }
    // id prefix, ať se nepere s našimi stránkami
    if (el.id) el.id = "w-" + el.id;
    // inline barvy pryč (světlé pozadí by bylo nečitelné), rozměry a zarovnání nech
    const st = el.getAttribute("style");
    if (st) {
      const kept = st
        .split(";")
        .filter((d) => d.trim() && !/^\s*(background|color|border-color|filter)/i.test(d))
        .join(";");
      kept ? el.setAttribute("style", kept) : el.removeAttribute("style");
    }
  });

  root.querySelectorAll("img").forEach((img) => {
    const fix = (u) => (u && u.startsWith("//") ? "https:" + u : u);
    img.setAttribute("src", fix(img.getAttribute("src")));
    if (img.getAttribute("srcset"))
      img.setAttribute("srcset", img.getAttribute("srcset").replace(/(^|\s|,)\/\//g, "$1https://"));
    img.setAttribute("loading", "lazy");
    img.setAttribute("referrerpolicy", "no-referrer");
  });

  root.querySelectorAll("a[href]").forEach((a) => {
    const href = a.getAttribute("href");
    let m;
    if (a.classList.contains("new") || /[?&]redlink=1/.test(href)) {
      const span = doc.createElement("span");
      span.className = "redlink";
      span.textContent = a.textContent;
      a.replaceWith(span);
    } else if (href.startsWith("#")) {
      a.setAttribute("href", "#");
      a.dataset.anchor = "w-" + decodeURIComponent(href.slice(1));
    } else if ((m = href.match(/^(?:https?:\/\/wiki\.gtnewhorizons\.com)?\/wiki\/([^?#]+)(?:#(.*))?$/))) {
      const target = decodeURIComponent(m[1]);
      if (/^File:/i.test(target) && a.querySelector("img")) {
        a.setAttribute("href", "#");
        a.dataset.zoom = "1";
      } else if (/^(File|Category|Special|Template|User|Talk|MediaWiki|Help|Module|GTNH_Wiki)[ _]?/i.test(target) && target.includes(":")) {
        a.setAttribute("href", WIKI + "/wiki/" + m[1]);
        a.setAttribute("target", "_blank");
        a.setAttribute("rel", "noopener");
      } else {
        a.setAttribute("href", "#wiki/" + toSlug(target) + (m[2] ? "#" + encodeURIComponent(decodeURIComponent(m[2])) : ""));
      }
    } else if (href.startsWith("/")) {
      a.setAttribute("href", WIKI + href);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    } else {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener nofollow");
    }
  });

  return root.innerHTML;
}

gtBody.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-anchor]");
  if (a) {
    e.preventDefault();
    document.getElementById(a.dataset.anchor)?.scrollIntoView({ behavior: "smooth" });
    return;
  }
  const z = e.target.closest("a[data-zoom]");
  if (z) {
    e.preventDefault();
    const img = z.querySelector("img");
    if (img) openLightbox(img);
  }
});

/* ================================================================ VYHLEDÁVÁNÍ */
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const localIndex = pages
  .filter((p) => p.id !== "gtwiki")
  .map((p) => ({ id: p.id, title: p.dataset.title, text: norm(p.textContent) }));

// shoda na začátku slova (ať „tin“ nenajde „nástroje“)
function localHits(q) {
  const n = norm(q).trim();
  if (!n) return [];
  const re = new RegExp("(^|[^a-z0-9])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return localIndex.filter((x) => re.test(x.text) || re.test(norm(x.title)));
}

// Snippet z MediaWiki – nech jen zvýraznění
function snippet(html) {
  const d = new DOMParser().parseFromString(html || "", "text/html").body;
  let out = "";
  const strip = (t) => t.replace(/<\/?[a-z][^>]*>/gi, " ").replace(/'{2,}/g, "");
  d.childNodes.forEach((n) => n.nodeType === 3 && (n.textContent = strip(n.textContent)));
  d.childNodes.forEach((n) => {
    if (n.nodeType === 3) out += esc(n.textContent);
    else if (n.classList?.contains("searchmatch")) out += `<mark>${esc(n.textContent)}</mark>`;
    else out += esc(n.textContent);
  });
  return out.replace(/[|{}\[\]=]+/g, " ").replace(/\s+/g, " ").trim();
}

let searchToken = 0;
async function showSearch(slug, offset = 0) {
  const q = slug ? decodeURIComponent(slug) : "";
  activate("gtwiki", (a) => a.dataset.route === "hledat");
  pager.hidden = true;
  document.title = (q ? `„${q}“ – ` : "") + "Hledat v GTNH wiki";
  gtBody.innerHTML = `
    <div class="kicker">Oficiální GTNH wiki</div>
    <h1>Hledat v GTNH wiki</h1>
    <form class="big-search" id="bigSearch">
      <input type="search" id="bigQ" value="${esc(q)}" placeholder="např. Electric Blast Furnace, cín, Steam Grinder…" autocomplete="off" autofocus>
      <button class="btn" type="submit">Hledat</button>
    </form>
    <p class="hint">GTNH wiki je anglicky – hledej anglické názvy (tin, copper, boiler…). Česká slova najdou hlavně stránky téhle wiki.</p>
    <div id="results"></div>`;
  document.getElementById("bigSearch").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = document.getElementById("bigQ").value.trim();
    location.hash = "hledat/" + encodeURIComponent(v);
  });
  const box = document.getElementById("results");
  if (!q) {
    box.innerHTML = `
      <h2>Oblíbené stránky</h2>
      <div class="cards">
        ${[
          ["Beginner_Tips", "Beginner Tips", "Velký průvodce pro nováčky"],
          ["Stone_Age", "Stone Age", "První tier krok za krokem"],
          ["Steam_Age", "Steam Age", "Kotle, parní stroje, ocel"],
          ["Ore_Processing", "Ore Processing", "Jak zpracovávat rudy"],
          ["Multiblock_Machines", "Multiblock Machines", "Jak fungují multibloky"],
          ["Electricity", "Electricity", "Napětí, proud, kabely"],
          ["Quest_Book", "Quest Book", "Jak číst a používat questy"],
          ["Main_Page", "Rozcestník", "Všechny stránky podle tierů"],
        ]
          .map(([s, t, d]) => `<a class="card" href="#wiki/${s}"><h4>${t}</h4><p>${d}</p></a>`)
          .join("")}
      </div>`;
    return;
  }

  const token = ++searchToken;
  const local = localHits(q);
  box.innerHTML =
    (local.length
      ? `<p class="local-hits">Na téhle wiki: ${local
          .map((x) => `<a class="chip" href="#${x.id}">${esc(x.title)}</a>`)
          .join(" ")}</p>`
      : "") + `<h2>Na GTNH wiki</h2><p class="loading">Hledám…</p>`;

  try {
    const [titleRes, prefixRes, textRes] = await Promise.all([
      offset ? null : api({ action: "query", list: "search", srsearch: q, srwhat: "title", srlimit: "15", srprop: "", srnamespace: "0" }).catch(() => null),
      offset ? null : api({ action: "opensearch", search: q, limit: "10", namespace: "0" }).catch(() => null),
      api({ action: "query", list: "search", srsearch: q, srwhat: "text", srlimit: "20", sroffset: String(offset), srprop: "snippet", srnamespace: "0" }).catch(() => null),
    ]);
    if (token !== searchToken) return;
    if (!titleRes && !prefixRes && !textRes) throw new Error("offline");

    const titles = [...new Set([...(prefixRes?.[1] || []), ...(titleRes?.query?.search || []).map((h) => h.title)])];
    const textHits = textRes?.query?.search || [];
    const total = textRes?.query?.searchinfo?.totalhits ?? textHits.length;
    let html = "";
    if (titles.length)
      html += `<h3>Shoda v názvu</h3><div class="title-hits">${titles
        .map((t) => `<a class="chip" href="#wiki/${toSlug(t)}">📖 ${esc(t)}</a>`)
        .join(" ")}</div>`;
    if (textHits.length)
      html += `<h3>Zmínky v článcích <span class="hint">(${total})</span></h3><ol class="results" start="${offset + 1}">${textHits
        .map((h) => `<li><a href="#wiki/${toSlug(h.title)}">${esc(h.title)}</a><p>${snippet(h.snippet)}</p></li>`)
        .join("")}</ol>` +
        (textRes.continue ? `<button class="btn ghost" id="moreRes">Další výsledky</button>` : "");
    if (!html)
      html = `<div class="callout">Na GTNH wiki nic. Zkus anglický název nebo jiné slovo${
        q.length < 4 ? " – krátká slova (do 3 písmen) hledá wiki v textu špatně, zkus delší, třeba „cassiterite“ místo „tin“" : ""
      }.</div>`;
    else if (q.length < 4 && !textHits.length)
      html += `<p class="hint">Krátká slova (do 3 písmen) wiki v textu nehledá – zkus delší výraz.</p>`;
    box.querySelector(".loading").outerHTML = html;
    document.getElementById("moreRes")?.addEventListener("click", () => showSearch(slug, textRes.continue.sroffset));
  } catch {
    if (token !== searchToken) return;
    box.querySelector(".loading").outerHTML = `<div class="callout bad">GTNH wiki teď neodpovídá. Zkus to za chvíli.</div>`;
  }
}

/* ---------- našeptávač v postranním panelu ---------- */
const input = document.getElementById("search");
const suggest = document.getElementById("suggest");
let sugTimer, sugToken = 0, sugIndex = -1;

function hideSuggest() {
  suggest.hidden = true;
  sugIndex = -1;
}

input.addEventListener("input", () => {
  const q = input.value.trim();
  // filtr našeho menu
  const nq = norm(q);
  navLinks.forEach((a) => {
    const id = a.getAttribute("href").slice(1);
    const x = localIndex.find((p) => p.id === id);
    a.classList.toggle("hidden", !!nq && !!x && !x.text.includes(nq) && !norm(x.title).includes(nq));
  });
  clearTimeout(sugTimer);
  if (q.length < 2) return hideSuggest();
  sugTimer = setTimeout(async () => {
    const token = ++sugToken;
    let titles = [];
    const [pre, full, txt] = await Promise.all([
      api({ action: "opensearch", search: q, limit: "8", namespace: "0" }).catch(() => null),
      api({ action: "query", list: "search", srsearch: q, srwhat: "title", srlimit: "8", srprop: "", srnamespace: "0" }).catch(() => null),
      api({ action: "query", list: "search", srsearch: q, srwhat: "text", srlimit: "8", srprop: "", srnamespace: "0" }).catch(() => null),
    ]);
    const nq2 = q.toLowerCase();
    const fullTitles = (full?.query?.search || []).map((h) => h.title);
    // nejdřív začátek názvu, pak názvy obsahující výraz, pak ostatní výsledky
    titles = [...new Set([
      ...(pre?.[1] || []),
      ...fullTitles.filter((t) => t.toLowerCase().includes(nq2)),
      ...fullTitles,
      ...(txt?.query?.search || []).map((h) => h.title),
    ])].slice(0, 8);
    if (token !== sugToken) return;
    suggest.innerHTML =
      titles.map((t) => `<a href="#wiki/${toSlug(t)}">📖 ${esc(t)}</a>`).join("") +
      `<a href="#hledat/${encodeURIComponent(q)}" class="all">🔎 Hledat „${esc(q)}“ v celé GTNH wiki</a>`;
    suggest.hidden = false;
    sugIndex = -1;
  }, 200);
});

input.addEventListener("keydown", (e) => {
  const items = [...suggest.querySelectorAll("a")];
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (suggest.hidden || !items.length) return;
    e.preventDefault();
    sugIndex = (sugIndex + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items.forEach((a, i) => a.classList.toggle("sel", i === sugIndex));
  } else if (e.key === "Enter") {
    e.preventDefault();
    const q = input.value.trim();
    if (!suggest.hidden && sugIndex >= 0) location.hash = items[sugIndex].getAttribute("href").slice(1);
    else if (q) location.hash = "hledat/" + encodeURIComponent(q);
    input.blur();
  } else if (e.key === "Escape") hideSuggest();
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-box")) hideSuggest();
});

/* ================================================================ CHECKLIST */
const KEY = "gtnh-checklist";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
const boxes = [...document.querySelectorAll("#checklist input")];
const bar = document.getElementById("checkBar");
const update = () => {
  const done = boxes.filter((b) => b.checked).length;
  bar.style.width = `${(done / boxes.length) * 100}%`;
};
boxes.forEach((b) => {
  b.checked = !!saved[b.dataset.id];
  b.addEventListener("change", () => {
    saved[b.dataset.id] = b.checked;
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
    update();
  });
});
update();

/* ================================================================ LIGHTBOX */
const lb = document.getElementById("lightbox");
const lbImg = lb.querySelector("img");
const lbTxt = lb.querySelector("p");
function openLightbox(img) {
  const src = img.src.includes("/thumb/") ? img.src.replace("/thumb/", "/").replace(/\/[^/]+$/, "") : img.src;
  lbImg.referrerPolicy = "no-referrer";
  lbImg.src = src;
  lbTxt.textContent = img.alt || "";
  lb.classList.add("open");
}
document.addEventListener("click", (e) => {
  const img = e.target.closest(".shot img");
  if (img) openLightbox(img);
});
lb.addEventListener("click", () => lb.classList.remove("open"));
document.addEventListener("keydown", (e) => e.key === "Escape" && lb.classList.remove("open"));

/* ================================================================ OSTATNÍ */
// odkazy na GTNH wiki v našem obsahu otevírej uvnitř webu
document.querySelectorAll(".page:not(#gtwiki) a[href^='https://wiki.gtnewhorizons.com/wiki/']").forEach((a) => {
  const t = a.getAttribute("href").split("/wiki/")[1];
  if (!/^File:/i.test(t)) {
    a.setAttribute("href", "#wiki/" + t);
    a.removeAttribute("target");
  }
});

document.querySelectorAll(".shot img").forEach((img) =>
  img.addEventListener("error", () => {
    img.style.display = "none";
    const cap = img.parentElement.querySelector("figcaption");
    if (cap) cap.insertAdjacentHTML("afterbegin", "⚠️ Obrázek se nepodařilo načíst. ");
  }, { once: true })
);

document.getElementById("menuBtn").addEventListener("click", () => document.body.classList.toggle("menu-open"));

route();
