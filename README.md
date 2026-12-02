# GTNH wiki pro začátečníky

Česká wiki pro začátečníky v modpacku **GregTech: New Horizons** + přihláška na server + admin s přehledem odpovědí a doporučením, jaký server pořídit.

- `/` – wiki (instalace, první dny, NEI/Quest Book/JourneyMap, tiery, Stone → MV, elektřina, znečištění, jídlo, server, slovníček)
- `/prihlaska` – přihláška (hraní, čas, styl, server, rozpočet, vzdělání, waiver)
- `/admin` – přihlášení heslem, statistiky, heatmapa kdy se hraje, doporučení serveru (RAM/CPU/typ), nábor (přihláška → pohovor → přijat → 🏆 Stargate), poznámky z pohovoru, export CSV

## Technika

Cloudflare Worker se statickými soubory (`public/`) a jedním **SQLite Durable Objectem** na přihlášky – není potřeba zakládat žádnou databázi ani kopírovat ID.

Obrázky se načítají přímo z GTNH wiki (CC BY-SA 4.0) a každý odkazuje na svůj zdroj.

## Nasazení

### Přes Cloudflare dashboard (Git)
1. Workers & Pages → Create → Import a repository → `adamdao-tech/gregtech`.
2. Deploy command nech `npx wrangler deploy`.
3. Po prvním nasazení: Worker → Settings → Variables and Secrets → přidej **Secret** `ADMIN_PASSWORD` (heslo do adminu).
4. Volitelně Settings → Domains & Routes → vlastní doména (např. `gtnh.daotech.dev`).

### Přes CLI
```bash
npm install
npx wrangler deploy
npx wrangler secret put ADMIN_PASSWORD
```

### Lokálně
```bash
echo 'ADMIN_PASSWORD=test' > .dev.vars
npm install && npm run dev
```

## Úpravy

- Volby ve formuláři: `public/js/options.js` (sdílí je formulář, admin i validace ve Workeru).
- Obsah wiki: `public/index.html` (každá stránka je `<section class="page">`, menu v `<aside>`).
- Logika doporučení serveru: funkce `recommendation()` v `public/js/admin.js`.
