import { OPTIONS } from "./options.js";

const form = document.getElementById("form");
const msg = document.getElementById("msg");
const btn = document.getElementById("submitBtn");

// Vygeneruj volby z OPTIONS
document.querySelectorAll(".options[data-group]").forEach((box) => {
  const group = box.dataset.group;
  const type = box.dataset.type;
  box.setAttribute("role", type === "radio" ? "radiogroup" : "group");
  box.innerHTML = OPTIONS[group]
    .map(([v, l]) => `<label class="opt"><input type="${type}" name="${group}" value="${v}"><span>${l}</span></label>`)
    .join("");
});

const showMsg = (text, kind) => {
  msg.textContent = text;
  msg.className = `form-msg show ${kind}`;
};

form.addEventListener("change", (e) => {
  e.target.closest(".field")?.classList.remove("invalid");
});

function collect() {
  const fd = new FormData(form);
  const one = (k) => fd.get(k) || null;
  const many = (k) => fd.getAll(k);
  return {
    website: fd.get("website") || "",
    nick: (fd.get("nick") || "").trim(),
    discord: (fd.get("discord") || "").trim(),
    education: one("education"),
    experience: one("experience"),
    modded: one("modded"),
    hours: one("hours"),
    days: many("days"),
    times: many("times"),
    playstyle: one("playstyle"),
    roles: many("roles"),
    hosting: one("hosting"),
    budget: one("budget"),
    alwaysOn: one("alwaysOn"),
    ram: one("ram"),
    canHost: one("canHost"),
    note: (fd.get("note") || "").trim(),
    waiver: !!fd.get("waiver"),
    consent: !!fd.get("consent"),
  };
}

function localErrors(d) {
  const e = [];
  if (!/^[A-Za-z0-9_]{3,16}$/.test(d.nick)) e.push("nick");
  for (const k of ["education", "experience", "modded", "hours", "playstyle", "hosting", "budget", "alwaysOn", "ram", "canHost"])
    if (!d[k]) e.push(k);
  if (!d.days.length) e.push("days");
  if (!d.times.length) e.push("times");
  if (!d.waiver) e.push("waiver");
  if (!d.consent) e.push("consent");
  return e;
}

function markInvalid(fields) {
  document.querySelectorAll(".field.invalid").forEach((f) => f.classList.remove("invalid"));
  fields.forEach((k) => document.querySelector(`.field[data-field="${k}"]`)?.classList.add("invalid"));
  const first = document.querySelector(".field.invalid");
  first?.scrollIntoView({ behavior: "smooth", block: "center" });
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = collect();
  const errs = localErrors(data);
  if (errs.length) {
    markInvalid(errs);
    showMsg(
      errs.includes("waiver") && errs.length === 1
        ? "Bez podepsaného waiveru tě do GregTechu pustit nemůžeme. Je to pro tvé dobro."
        : "Vyplň prosím všechna povinná pole (označená červeně).",
      "err"
    );
    return;
  }
  btn.disabled = true;
  btn.textContent = "Odesílám…";
  try {
    const res = await fetch("/api/apply", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (out.fields) markInvalid(out.fields);
      showMsg(out.error || "Něco se pokazilo, zkus to znovu.", "err");
      return;
    }
    document.getElementById("formWrap").hidden = true;
    document.getElementById("done").hidden = false;
    document.getElementById("doneText").textContent = out.updated
      ? `Přihláška pro ${data.nick} byla aktualizována.`
      : `Díky, ${data.nick}! Ozveme se ohledně pohovoru.`;
    window.scrollTo({ top: 0 });
  } catch {
    showMsg("Nepodařilo se spojit se serverem. Zkus to za chvíli.", "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "Odeslat přihlášku";
  }
});
