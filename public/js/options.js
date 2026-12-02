// Sdílené definice formuláře – používá je přihláška, admin i Worker (validace).
export const OPTIONS = {
  experience: [
    ["none", "Nikdy jsem GTNH nehrál/a"],
    ["stone", "Začínám (Stone Age)"],
    ["steam", "Došel/la jsem do Steam Age"],
    ["lvmv", "LV–MV"],
    ["hv", "HV a dál"],
    ["veteran", "Mám za sebou GTNH nebo jiný velký GregTech pack"],
  ],
  modded: [
    ["none", "Skoro žádné"],
    ["some", "Pár modpacků"],
    ["lots", "Hodně (Nomifactory, E2E, FTB…)"],
  ],
  hours: [
    ["lt5", "Méně než 5 h"],
    ["5to10", "5–10 h"],
    ["10to20", "10–20 h"],
    ["20plus", "20+ h (pomoc)"],
  ],
  days: [
    ["po", "Po"], ["ut", "Út"], ["st", "St"], ["ct", "Čt"], ["pa", "Pá"], ["so", "So"], ["ne", "Ne"],
  ],
  times: [
    ["rano", "Ráno (6–12)"],
    ["odpoledne", "Odpoledne (12–18)"],
    ["vecer", "Večer (18–23)"],
    ["noc", "Noc (23–6)"],
  ],
  playstyle: [
    ["together", "Jedna společná základna"],
    ["neighbors", "Vlastní základny kousek od sebe"],
    ["solo", "Každý sám, jen sdílíme suroviny"],
    ["any", "Je mi to jedno"],
  ],
  roles: [
    ["mining", "Těžba a průzkum"],
    ["building", "Stavění a design"],
    ["automation", "Automatizace a elektřina"],
    ["chem", "Chemie a ropa"],
    ["magic", "Magie (Thaumcraft, Blood Magic…)"],
    ["farming", "Farmy, jídlo, včely"],
    ["logistics", "Logistika a sklady"],
  ],
  hosting: [
    ["hosted", "Pronajatý server (hosting)"],
    ["selfhost", "Server na PC někoho z nás"],
    ["vps", "VPS (Linux)"],
    ["lan", "Stačí Open to LAN"],
    ["any", "Je mi to jedno"],
  ],
  budget: [
    ["0", "Nic"],
    ["50", "Do 50 Kč"],
    ["100", "Do 100 Kč"],
    ["200", "Do 200 Kč"],
    ["300", "Víc než 200 Kč"],
  ],
  alwaysOn: [
    ["yes", "Ano, ať to jede pořád (chunkloading)"],
    ["no", "Stačí, když někdo hraje"],
    ["any", "Je mi to jedno"],
  ],
  ram: [
    ["8", "8 GB"],
    ["16", "16 GB"],
    ["32", "32 GB"],
    ["64", "64 GB a víc"],
    ["unknown", "Nevím"],
  ],
  canHost: [
    ["yes", "Ano, klidně na svém PC"],
    ["maybe", "Možná, když bude potřeba"],
    ["no", "Ne"],
  ],
  education: [
    ["zakladni", "Základní"],
    ["vyucen", "Vyučen/a"],
    ["maturita", "Maturita"],
    ["bc", "Bc."],
    ["mgr", "Mgr. / Ing."],
    ["phd", "Ph.D."],
    ["nei", "Čestný doktorát z NEI (umím R a U)"],
    ["quest", "Absolvent Quest Booku (přečetl/a jsem ho celý)"],
  ],
};

export const STATUSES = [
  ["new", "Nová přihláška"],
  ["interview", "Pozvat na pohovor"],
  ["scheduled", "Pohovor naplánován"],
  ["accepted", "Přijat/a"],
  ["rejected", "Zamítnut/a"],
  ["stargate", "🏆 Dokončil/a GTNH (Stargate)"],
];

export const label = (group, value) => {
  const list = group === "status" ? STATUSES : OPTIONS[group] || [];
  const hit = list.find(([v]) => v === value);
  return hit ? hit[1] : value ?? "";
};
