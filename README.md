# Nirn Adventurer's Folio (PWA)

A mobile-first character sheet + Dungeon Master panel, built with React + Vite.
Uses the "Weathered Explorer's Folio" artwork from `assets/`.

## Run it on your computer

```
npm run dev
```
Then open http://localhost:5173/ . To try it on your phone (same Wi-Fi), open the "Network" address Vite prints.

> On Windows PowerShell, if `npm` is blocked by a script policy, use `npm.cmd run dev`.

## Using it

- **Player** → pick a character → 4 tabs: Combat, Faith, Gear, Grimoire. Everything is tap-to-edit and saves automatically.
- **Dungeon Master** → passphrase `afshin` (preview only) → live dashboard, open any sheet, DM Toolbox, DM-only secret notes.
- Open the app in two browser windows to watch the DM dashboard update live when a player changes something.

## Rules built in

- HP: **Bloodied** at ≤ 50%, **Critical** at ≤ 25%, **Down** at 0 (temp HP absorbs damage first).
- Stress 0–10: each time Stress climbs past **2, 4, 6, 8, 10** the character loses **1 Resolve** (max 6). Lowering Stress never gives Resolve back.
- Carrying capacity = 15 × STR. Attunement max 3. Divine Standing −2 Forsaken … +2 Blessed.

## Project map

| File | What it does |
|---|---|
| `src/model.js` | Game rules & maths (modifiers, stress/resolve, weight…) |
| `src/store.js` | Where characters are saved (browser storage for now) |
| `src/sampleCharacters.js` | The 5 test characters |
| `src/art.jsx` | Medallions, AC shield, HP bar, Stress/Resolve meters |
| `src/tabs/*.jsx` | The 4 sheet pages |
| `src/DmPanel.jsx` | DM dashboard + toolbox + secret notes |
| `src/styles.css` | Parchment / sepia look |
| `public/art/` | Web-ready artwork (made by `tools/prepare-art.ps1`) |

## Important: what is NOT real yet

Right now data lives **only in the browser on each device**, so phones do not share data and the DM passphrase / secret notes are not truly secure. To go live with real players on their own phones, the next step is an online database + logins (`src/store.js` is the one file to swap).
