const pages = [...document.querySelectorAll(".page")];
const navLinks = [...document.querySelectorAll(".sidebar a.nav[href^='#']")];
const pager = document.getElementById("pager");
const order = navLinks.map((a) => a.getAttribute("href").slice(1));

function show(id) {
  if (!pages.some((p) => p.id === id)) id = "uvod";
  pages.forEach((p) => p.classList.toggle("active", p.id === id));
  navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + id));
  const page = document.getElementById(id);
  document.title = `${page.dataset.title} – GTNH wiki pro začátečníky`;

  const i = order.indexOf(id);
  const prev = order[i - 1], next = order[i + 1];
  const t = (pid) => document.getElementById(pid).dataset.title;
  pager.innerHTML =
    (prev ? `<a href="#${prev}"><span>← Předchozí</span>${t(prev)}</a>` : "<i></i>") +
    (next ? `<a href="#${next}" style="text-align:right"><span>Další →</span>${t(next)}</a>` : "<i></i>");

  document.body.classList.remove("menu-open");
  window.scrollTo({ top: 0, behavior: "instant" });
}

window.addEventListener("hashchange", () => show(location.hash.slice(1)));
show(location.hash.slice(1) || "uvod");

/* ---------- vyhledávání ---------- */
const index = pages.map((p) => ({ id: p.id, text: p.textContent.toLowerCase() }));
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
index.forEach((x) => (x.norm = norm(x.text)));
document.getElementById("search").addEventListener("input", (e) => {
  const q = norm(e.target.value.trim());
  navLinks.forEach((a) => {
    const id = a.getAttribute("href").slice(1);
    const hit = !q || index.find((x) => x.id === id)?.norm.includes(q);
    a.classList.toggle("hidden", !hit);
  });
});

/* ---------- checklist ---------- */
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

/* ---------- lightbox ---------- */
const lb = document.getElementById("lightbox");
const lbImg = lb.querySelector("img");
const lbTxt = lb.querySelector("p");
document.addEventListener("click", (e) => {
  const img = e.target.closest(".shot img");
  if (!img) return;
  // větší verze: z náhledu /thumb/a/ab/X.png/250px-X.png udělej originál
  const src = img.src.includes("/thumb/") ? img.src.replace("/thumb/", "/").replace(/\/[^/]+$/, "") : img.src;
  lbImg.referrerPolicy = "no-referrer";
  lbImg.src = src;
  lbTxt.textContent = img.alt;
  lb.classList.add("open");
});
lb.addEventListener("click", () => lb.classList.remove("open"));
document.addEventListener("keydown", (e) => e.key === "Escape" && lb.classList.remove("open"));

/* ---------- obrázek se nenačetl ---------- */
document.querySelectorAll(".shot img").forEach((img) =>
  img.addEventListener("error", () => {
    img.style.display = "none";
    const cap = img.parentElement.querySelector("figcaption");
    if (cap) cap.insertAdjacentHTML("afterbegin", "⚠️ Obrázek se nepodařilo načíst. ");
  }, { once: true })
);

/* ---------- mobilní menu ---------- */
document.getElementById("menuBtn").addEventListener("click", () => document.body.classList.toggle("menu-open"));
