import { OPTIONS, STATUSES, label } from "./options.js";

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let items = [];
let filter = "all";

/* ---------------- API ---------------- */
async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { "content-type": "application/json", ...(opts.headers || {}) },
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.endsWith("/login")) {
    showLogin();
    throw new Error("unauthorized");
  }
  if (!res.ok) throw new Error(data.error || "Chyba");
  return data;
}

function showLogin() {
  $("dashView").hidden = true;
  $("loginView").hidden = false;
  $("password").focus();
}

async function showDash() {
  $("loginView").hidden = true;
  $("dashView").hidden = false;
  await load();
}

async function load() {
  const { items: list } = await api("/api/admin/submissions");
  items = list;
  render();
}

/* ---------------- Login ---------------- */
$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const m = $("loginMsg");
  m.className = "form-msg";
  try {
    await api("/api/admin/login", { method: "POST", body: JSON.stringify({ password: $("password").value }) });
    $("password").value = "";
    await showDash();
  } catch (err) {
    m.textContent = err.message;
    m.className = "form-msg show err";
  }
});
$("logoutBtn").addEventListener("click", async () => {
  await api("/api/admin/logout", { method: "POST" }).catch(() => {});
  showLogin();
});
$("refreshBtn").addEventListener("click", () => load());

/* ---------------- Výpočty ---------------- */
const active = () => items.filter((i) => i.status !== "rejected");
const count = (list, key, multi = false) => {
  const c = {};
  for (const it of list) {
    const v = it.data[key];
    for (const x of multi ? v || [] : [v]) if (x != null) c[x] = (c[x] || 0) + 1;
  }
  return c;
};

function recommendation() {
  const accepted = items.filter((i) => i.status === "accepted" || i.status === "stargate");
  const pool = accepted.length ? accepted : active();
  const n = pool.length;
  if (!n) return `<h3>🧠 Doporučení serveru</h3><p>Zatím žádné přihlášky. Pošli lidem odkaz na <a href="/prihlaska">/prihlaska</a>.</p>`;

  const ramEarly = Math.ceil((6 + 0.5 * (n - 1)) * 2) / 2;
  const ramLate = 6 + 1 * (n - 1);
  const budget = pool.reduce((s, i) => s + Number(i.data.budget || 0), 0);
  const host = count(pool, "hosting");
  const always = count(pool, "alwaysOn");
  const wants247 = (always.yes || 0) > (always.no || 0);
  const hosters = pool.filter((i) => i.data.canHost === "yes");
  const strongHosters = hosters.filter((i) => ["32", "64"].includes(i.data.ram));
  const topHost = Object.entries(host).filter(([k]) => k !== "any").sort((a, b) => b[1] - a[1])[0];

  let verdict, why = [];
  if (wants247 && budget >= 150) {
    verdict = "Pronajatý GTNH hosting";
    why.push("většina chce, aby server běžel 24/7", `rozpočet dohromady až ~${budget} Kč/měsíc`);
  } else if (strongHosters.length && !wants247) {
    verdict = `Self-host na PC (${strongHosters.map((h) => esc(h.data.nick)).join(", ")})`;
    why.push("někdo má dost RAM a nabízí hostování", "24/7 provoz není priorita", "připojení přes Tailscale místo port forwardu");
  } else if (budget >= 100) {
    verdict = wants247 ? "Levnější hosting nebo Linux VPS" : "Linux VPS nebo levnější hosting";
    why.push(`rozpočet ~${budget} Kč/měsíc`);
  } else if (hosters.length) {
    verdict = `Self-host u ${hosters.map((h) => esc(h.data.nick)).join(", ")}`;
    why.push("malý rozpočet, ale někdo může hostovat");
  } else {
    verdict = "Nejdřív se domluvit – nikdo nehostuje a rozpočet je malý";
    why.push("zvažte Oracle Cloud Free Tier (složitější nastavení)");
  }
  if (topHost) why.push(`nejvíc hlasů: ${label("hosting", topHost[0])} (${topHost[1]}×)`);

  return `
    <h3>🧠 Doporučení serveru ${accepted.length ? "(podle přijatých)" : "(podle všech nezamítnutých)"}</h3>
    <p style="font-size:1.25rem;margin:.2rem 0 .6rem"><b>${verdict}</b></p>
    <ul>${why.map((w) => `<li>${w}</li>`).join("")}</ul>
    <ul>
      <li><b>RAM:</b> ${ramEarly} GB na začátek pro ${n} ${n === 1 ? "hráče" : "hráčů"}, později počítej s ~${ramLate} GB.</li>
      <li><b>CPU:</b> co nejvyšší single-thread výkon (takt), počet jader není důležitý.</li>
      <li><b>Disk:</b> 20 GB+ SSD a místo na zálohy.</li>
      <li><b>Pozor:</b> Open to LAN nepodporuje společné questy – potřebujeme dedikovaný server.</li>
    </ul>`;
}

function bars(el, counts, group) {
  const list = OPTIONS[group];
  const max = Math.max(1, ...Object.values(counts));
  $(el).innerHTML = list
    .map(([v, l]) => {
      const c = counts[v] || 0;
      return `<div class="row"><span>${esc(l)}</span><div class="bar"><div style="width:${(c / max) * 100}%"></div></div><span class="c">${c}</span></div>`;
    })
    .join("");
}

function heatmap(list) {
  const grid = {};
  let max = 1;
  for (const it of list)
    for (const d of it.data.days || [])
      for (const t of it.data.times || []) {
        const k = d + "|" + t;
        grid[k] = (grid[k] || 0) + 1;
        max = Math.max(max, grid[k]);
      }
  const head = `<tr><th></th>${OPTIONS.days.map(([, l]) => `<th>${l}</th>`).join("")}</tr>`;
  const rows = OPTIONS.times
    .map(([t, tl]) => {
      const cells = OPTIONS.days
        .map(([d]) => {
          const c = grid[d + "|" + t] || 0;
          const a = c ? 0.15 + 0.85 * (c / max) : 0.05;
          return `<td><div style="background:rgba(214,145,63,${a})" title="${c} hráčů">${c || ""}</div></td>`;
        })
        .join("");
      return `<tr><th style="text-align:right">${tl.split(" ")[0]}</th>${cells}</tr>`;
    })
    .join("");
  $("heat").innerHTML = `<table class="heat">${head}${rows}</table>`;
}

/* ---------------- Render ---------------- */
function render() {
  const act = active();
  const budget = act.reduce((s, i) => s + Number(i.data.budget || 0), 0);
  const st = (s) => items.filter((i) => i.status === s).length;
  $("stats").innerHTML = [
    ["Přihlášek celkem", items.length],
    ["Přijato", st("accepted") + st("stargate")],
    ["Na pohovor", st("interview") + st("scheduled")],
    ["Rozpočet (max/měs.)", `${budget} Kč`],
    ["Chce 24/7", count(act, "alwaysOn").yes || 0],
    ["Může hostovat", act.filter((i) => i.data.canHost === "yes").length],
  ]
    .map(([k, v]) => `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`)
    .join("");

  $("reco").innerHTML = recommendation();
  heatmap(act);
  bars("barHosting", count(act, "hosting"), "hosting");
  bars("barBudget", count(act, "budget"), "budget");
  bars("barAlways", count(act, "alwaysOn"), "alwaysOn");
  bars("barStyle", count(act, "playstyle"), "playstyle");
  bars("barRoles", count(act, "roles", true), "roles");
  bars("barExp", count(act, "experience"), "experience");
  bars("barHours", count(act, "hours"), "hours");
  bars("barEdu", count(act, "education"), "education");

  const pc = { all: items.length };
  for (const [s] of STATUSES) pc[s] = st(s);
  $("pipeline").innerHTML = [["all", "Všichni"], ...STATUSES]
    .map(([s, l]) => `<button data-s="${s}" class="${filter === s ? "active" : ""}">${l}<b>${pc[s]}</b></button>`)
    .join("");

  renderList();
}

function renderList() {
  const q = $("q").value.trim().toLowerCase();
  const list = items.filter(
    (i) =>
      (filter === "all" || i.status === filter) &&
      (!q || i.data.nick.toLowerCase().includes(q) || (i.data.discord || "").toLowerCase().includes(q))
  );
  if (!list.length) {
    $("list").innerHTML = `<div class="empty">${items.length ? "Nic neodpovídá filtru." : "Zatím žádné přihlášky."}</div>`;
    return;
  }
  $("list").innerHTML = list.map(card).join("");
}

const fmt = (ts) => new Date(ts).toLocaleString("cs-CZ", { dateStyle: "short", timeStyle: "short" });
const many = (group, arr) => (arr || []).map((v) => label(group, v)).join(", ") || "–";

function card(i) {
  const d = i.data;
  const interview = i.interview_at ? new Date(i.interview_at).toLocaleString("cs-CZ", { dateStyle: "medium", timeStyle: "short" }) : "";
  return `
  <details class="applicant" data-id="${i.id}">
    <summary>
      <div><div class="nick">${esc(d.nick)}</div><div class="sub">${esc(d.discord || "bez Discordu")}</div></div>
      <div class="hide-m"><div>${esc(label("experience", d.experience))}</div><div class="sub">zkušenost</div></div>
      <div class="hide-m"><div>${esc(label("hosting", d.hosting))}</div><div class="sub">${esc(label("budget", d.budget))} / měs.</div></div>
      <div class="hide-m"><div>${interview ? "📅 " + esc(interview) : "–"}</div><div class="sub">přihlášen ${fmt(i.created_at)}</div></div>
      <span class="badge ${i.status}">${esc(label("status", i.status))}</span>
    </summary>
    <div class="body">
      <dl class="kv">
        <dt>Vzdělání</dt><dd>${esc(label("education", d.education))}</dd>
        <dt>GTNH</dt><dd>${esc(label("experience", d.experience))}</dd>
        <dt>Jiné modpacky</dt><dd>${esc(label("modded", d.modded))}</dd>
        <dt>Hodin týdně</dt><dd>${esc(label("hours", d.hours))}</dd>
        <dt>Dny</dt><dd>${esc(many("days", d.days))}</dd>
        <dt>Denní doba</dt><dd>${esc(many("times", d.times))}</dd>
        <dt>Styl</dt><dd>${esc(label("playstyle", d.playstyle))}</dd>
        <dt>Role</dt><dd>${esc(many("roles", d.roles))}</dd>
        <dt>Server</dt><dd>${esc(label("hosting", d.hosting))}</dd>
        <dt>Rozpočet</dt><dd>${esc(label("budget", d.budget))}</dd>
        <dt>24/7</dt><dd>${esc(label("alwaysOn", d.alwaysOn))}</dd>
        <dt>RAM v PC</dt><dd>${esc(label("ram", d.ram))}</dd>
        <dt>Může hostovat</dt><dd>${esc(label("canHost", d.canHost))}</dd>
        <dt>Waiver</dt><dd>${d.waiver ? "✅ podepsán" : "❌"}</dd>
        <dt>Poznámka</dt><dd>${esc(d.note || "–")}</dd>
        <dt>Aktualizováno</dt><dd>${fmt(i.updated_at)}</dd>
      </dl>
      <div class="manage">
        <div class="field">
          <label>Stav náboru</label>
          <select data-k="status">${STATUSES.map(([v, l]) => `<option value="${v}" ${v === i.status ? "selected" : ""}>${l}</option>`).join("")}</select>
        </div>
        <div class="field">
          <label>Termín pohovoru</label>
          <input type="datetime-local" data-k="interview_at" value="${esc(i.interview_at || "")}">
        </div>
        <div class="field">
          <label>Poznámky z pohovoru</label>
          <textarea data-k="notes" placeholder="Jak dopadl pohovor, otázka na Forge Hammer…">${esc(i.notes || "")}</textarea>
        </div>
        <div class="actions">
          <button class="btn small" data-act="save">Uložit</button>
          <button class="btn danger small" data-act="delete">Smazat</button>
          <span class="saved">✓ Uloženo</span>
        </div>
      </div>
    </div>
  </details>`;
}

/* ---------------- Události ---------------- */
$("pipeline").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-s]");
  if (!b) return;
  filter = b.dataset.s;
  render();
});
$("q").addEventListener("input", renderList);

$("list").addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;
  const box = btn.closest(".applicant");
  const id = box.dataset.id;
  const it = items.find((x) => x.id === id);
  if (btn.dataset.act === "delete") {
    if (!confirm(`Opravdu smazat přihlášku ${it.data.nick}? Nejde to vrátit.`)) return;
    await api(`/api/admin/submissions/${id}`, { method: "DELETE" });
    items = items.filter((x) => x.id !== id);
    render();
    return;
  }
  const patch = {};
  box.querySelectorAll("[data-k]").forEach((el) => (patch[el.dataset.k] = el.value));
  btn.disabled = true;
  try {
    await api(`/api/admin/submissions/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    Object.assign(it, patch, { interview_at: patch.interview_at || null });
    const saved = box.querySelector(".saved");
    saved.classList.add("show");
    setTimeout(() => {
      render();
      document.querySelector(`.applicant[data-id="${id}"]`)?.setAttribute("open", "");
    }, 700);
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
  }
});

$("csvBtn").addEventListener("click", () => {
  const cols = ["nick", "discord", "education", "experience", "modded", "hours", "days", "times", "playstyle", "roles", "hosting", "budget", "alwaysOn", "ram", "canHost", "note"];
  const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [
    [...cols, "status", "interview_at", "notes", "created_at"].map(cell).join(";"),
    ...items.map((i) =>
      [
        ...cols.map((c) => {
          const v = i.data[c];
          return Array.isArray(v) ? many(c, v) : OPTIONS[c] ? label(c, v) : v;
        }),
        label("status", i.status),
        i.interview_at,
        i.notes,
        new Date(i.created_at).toISOString(),
      ]
        .map(cell)
        .join(";")
    ),
  ];
  const blob = new Blob(["﻿" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "gtnh-prihlasky.csv" });
  a.click();
  URL.revokeObjectURL(a.href);
});

/* ---------------- Start ---------------- */
api("/api/admin/me").then(showDash).catch(() => showLogin());
