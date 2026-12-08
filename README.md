# NRW Explorer – Cyprus water utilities

An installable web app (PWA), in English and Greek, for exploring system input volume (SIV), non-revenue water (NRW), NRW as a share of SIV and NRW per km of mains, 2024–2042, with and without the WSI investment plans of 10 Cyprus water utilities.

Everything runs in the browser. There is no server and no tracking, and it works offline once loaded.

## Put it on GitHub Pages

1. Create a new repository on GitHub, for example `nrw-explorer`.
2. Upload the **contents** of this folder to the root of the repository: `index.html`, `.nojekyll`, the folders and the other files. Either:
   - drag and drop them in the web interface (Add file → Upload files), or
   - from a terminal:
     ```bash
     git init && git add . && git commit -m "NRW Explorer"
     git branch -M main
     git remote add origin https://github.com/<your-account>/nrw-explorer.git
     git push -u origin main
     ```
3. In the repository, go to **Settings → Pages**. Under "Build and deployment", choose **Deploy from a branch**, then branch **main** and folder **/ (root)**, and save.
4. After a minute the app is live at `https://<your-account>.github.io/nrw-explorer/`.

To install it, open that address and use the browser's install option ("Install app", or "Add to Home Screen" on a phone).

To try it locally first, run `python3 -m http.server` in this folder and open http://localhost:8000. Opening `index.html` directly from disk works too, but without offline caching.

## Using it

- **EN / ΕΛ**: switch between English and Greek. The app opens in Greek when the browser language is Greek, remembers the choice, and includes it in shared links.
- **Organisation**: pick the organisation to show.
- **Plan delivery**: share of the budget delivered, a delay applied to every intervention, and whether spending above the national plan's rate counts.
- **Demand and deterioration** and **Effect of a full plan**: min / likely / max of each uncertain parameter.
- **Simulation and target**: show bands or most-likely values only, the number of runs, the target and the target year. **Draw new random runs** changes the random set.
- **Effect groups** and **National reference plan** (collapsed): change which WSI categories act on which losses, and the national plan used as the reference.
- **Copy link to this view** gives a URL that reopens the exact settings. **Download results (CSV)** exports every series for the organisation shown.
- Select a row in the table to show that organisation.

## How the numbers are calculated

For each year t (k = t − 2024), starting from the 2024 water balance:

- **Without the plan:** B = B₀(1+g_B)^k, RL = RL₀(1+d_R)^k, AL = AL₀(1+d_A)^k, unbilled = u·B with u = UAC₀/B₀, NRW = RL + AL + unbilled, SIV = B + NRW, mains length L = L₀(1+g_L)^k.
- **Plan scale:** s_g = plan spend in group g per unit ÷ national plan spend per unit. Units are customer meters for group 1 and km of mains for groups 2–3. The result is multiplied by the share of budget delivered.
- **Delivered share:** f_g,t = plan spend in group g up to year t ÷ total plan spend in group g. Costs are spread evenly over each intervention and shifted by the delay.
- **With the plan:** AL × (1 − e₁f₁) and RL × (1 − e₂f₂)(1 − e₃f₃), where e_g = H_g·min(1, s_g). With the cap off, e_g = min(H_g·s_g, top of the H_g range).
- **Groups (default):** 1 = R1, R7 (apparent losses); 2 = R2, R3, R4, R5, R8 (active real-loss control); 3 = R6 (pipe replacement). P- and S-categories have no direct effect.
- **Uncertainty:** the eight parameters are drawn independently from triangular distributions. Bands are the 10th–90th percentiles and lines the medians. "Most likely" puts every parameter at its likely value.

## Sources

- 2024 water balance by organisation: table supplied by the user.
- Investment plans: `WSI_Intervention_Scorecard_*` files for Nicosia, Limassol, Larnaca, Paphos, Ammochostos, Chloraka, Empa, Pano & Kato Deftera, Parekklisia and Pyrgos Lemesou. Interventions without an initiation year are excluded, as in those files.
- Parameter ranges and national reference plan: `NRW_Tech_Cost_Model_KIOS_25`, sheets `uncertainties` and `02 Budget Planning`.

## Limitations

- **Effect sizes:** they come from the national workbook. The data contain no other evidence on what interventions achieve.
- **Persistence:** savings are assumed to last after a plan ends.
- **No floor:** there is no lower limit on real losses. The app flags when real losses per connection fall below the lowest value in the 2024 data.
- **Independence:** parameters are drawn independently of each other.

## Updating

- **Data** is in `data.js`: the 2024 baseline of each organisation, and its plan spend per WSI category and year for 2027–2042.
- **After changing any file**, raise `VERSION` in `sw.js` (for example to `nrw-explorer-v2`). Installed copies then pick up the new files.

## Files

| File | Purpose |
|---|---|
| `index.html`, `styles.css` | Page and layout |
| `app.js` | Controls, charts, table, sharing and export |
| `model.js` | The model (pure functions) |
| `data.js` | Embedded data |
| `i18n.js` | All interface text, in English and Greek |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support and installation |
| `vendor/chart.umd.min.js` | Chart.js 4.6.3 (MIT licence, see `vendor/chart.js-LICENSE.md`) |
| `fonts/` | IBM Plex Sans (SIL Open Font License, see `fonts/IBM-Plex-OFL-LICENSE.txt`) |
