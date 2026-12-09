# Impact estimation of strategic investment plan

An installable web app (PWA), in English and Greek, for exploring system input volume (SIV), non-revenue water (NRW), NRW as a share of SIV and NRW per km of mains, 2024–2042, with and without the TSI local water loss reduction plans of 10 Cyprus water utilities.

Everything runs in the browser. There is no server and no tracking, and it works offline once loaded.

## Put it on GitHub Pages

1. Create a new repository on GitHub, for example `nrw-explorer`.
2. Upload the **contents** of this folder to the root of the repository: `index.html`, `.nojekyll`, the folders and the other files. Either:
   - drag and drop them in the web interface (Add file → Upload files), or
   - from a terminal:
     ```bash
     git init && git add . && git commit -m "Initial commit"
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
- **Plan delivery**: share of the budget delivered, a delay applied to every intervention, and whether each category's reduction is limited to the national plan's level.
- **Demand and deterioration** and **Reduction from a plan at national spending level**: min / likely / max of each uncertain parameter.
- **Simulation and target**: show bands or most-likely values only, the number of runs, the target and the target year. **Draw new random runs** changes the random set.
- **Effect groups** and **National reference plan** (collapsed): change which intervention categories act on which losses, and the national plan used as the reference.
- **Copy link to this view** gives a URL that reopens the exact settings. **Download results (CSV)** exports every series for the organisation shown.
- Select a row in the table to show that organisation. NRW is reported per km of mains (m³/km/yr), with the share of SIV in brackets.

## Methodology

The app projects, for one organisation at a time, the annual water balance from 2024 to 2042 with and without its TSI local water loss reduction plan, and repeats the calculation over many random draws of the uncertain parameters. All formulas below are implemented in `model.js`.

### 1. Notation

| Symbol | Meaning |
|---|---|
| $`t \in \{2024,\dots,2042\}`$ | Projection year; $`t_0 = 2024`$ is the baseline year and $`k = t - t_0`$ |
| $`y \in \{2027,\dots,2042\}`$ | Plan year (years covered by the local plans) |
| $`\tau`$ | Target year (default 2041) |
| $`c`$ | Intervention category: P1–P6, R1–R8, S1–S3 |
| $`g \in \{1,2,3\}`$ | Effect group: 1 apparent losses (metering), 2 real losses (active leakage control), 3 real losses (pipe replacement) |
| $`G(c)`$ | Effect group of category $`c`$; empty for enabling measures |
| $`j`$ | Individual intervention, with category $`c_j`$, budget $`C_j`$ (€), start year $`s_j`$ and duration $`d_j`$ (years) |
| $`r \in \{0,1,\dots,N\}`$ | Model run; $`r = 0`$ is the most-likely run, $`r = 1..N`$ are random runs |

### 2. Data

**Baseline (2024), per organisation**, from the 2024 water balance table:

| Symbol | Variable | Unit |
|---|---|---|
| $`B_0`$ | Billed authorised consumption (revenue water) | m³/yr |
| $`RL_0`$ | Real losses | m³/yr |
| $`AL_0`$ | Apparent losses | m³/yr |
| $`UAC_0`$ | Unbilled authorised consumption | m³/yr |
| $`L_0`$ | Length of mains | km |
| $`N_0`$ | Service connections | – |
| $`M_0`$ | Customer meters (number of customers) | – |

By definition $`NRW_0 = RL_0 + AL_0 + UAC_0`$ and $`SIV_0 = B_0 + NRW_0`$. In the 2024 data $`UAC_0 = 0.005\,B_0`$ for every DLGO and community, and $`RL_0`$ is the balancing item.

**Local plans.** Only interventions with a start year and $`d_j > 0`$ are scheduled. Costs are spread evenly over each intervention's duration:

```math
X_{c,y} = \sum_{j:\,c_j = c} \frac{C_j}{d_j}\,\mathbf{1}\left[s_j \le y \le s_j + d_j - 1\right]
```

**National reference plan.** For each group $`g`$: national CAPEX $`C^{nat}_g`$ and national driver units $`U^{nat}_g`$, giving the national intensity

```math
I^{nat}_g = \frac{C^{nat}_g}{U^{nat}_g}
```

### 3. Parameters

**Uncertain parameters** $`\theta = (g_B, g_N, d_R, d_A, g_L, H_1, H_2, H_3)`$. Each follows a triangular distribution $`\mathrm{Tri}(a, m, b)`$ with minimum $`a`$, mode $`m`$ and maximum $`b`$:

| Parameter | Meaning | $`a`$ | $`m`$ | $`b`$ |
|---|---|---|---|---|
| $`g_B`$ | Billed consumption growth (/yr) | 0.75% | 1.75% | 3.5% |
| $`g_N`$ | Service connection growth (/yr) | 0.75% | 1.3% | 2.2% |
| $`d_R`$ | Real-loss deterioration (/yr) | 0.75% | 1.5% | 2.5% |
| $`d_A`$ | Apparent-loss deterioration (/yr) | 0.3% | 0.75% | 1.5% |
| $`g_L`$ | Network (mains) growth (/yr) | 0.4% | 0.8% | 1.2% |
| $`H_1`$ | Apparent-loss reduction of a full plan at national intensity | 50% | 65% | 75% |
| $`H_2`$ | Real-loss reduction from active leakage control at national intensity | 35% | 50% | 60% |
| $`H_3`$ | Real-loss reduction from pipe replacement at national intensity | 20% | 30% | 35% |

**Scenario settings:**

| Symbol | Meaning | Default |
|---|---|---|
| $`\beta`$ | Share of plan budget delivered | 100% |
| $`\delta`$ | Delay applied to every intervention (years) | 0 |
| cap | Limit each category's reduction to the national plan's level | on |
| $`N`$ | Number of random runs | 1,000 |
| $`\kappa^*`$ | Target NRW per km of mains | 2,100 m³/km/yr |
| $`\tau`$ | Target year | 2041 |

### 4. Plan representation

**Spend by effect group.** Default mapping: R1, R7 → $`g=1`$; R2, R3, R4, R5, R8 → $`g=2`$; R6 → $`g=3`$. P- and S-categories have no direct effect.

```math
X_{g,y} = \sum_{c:\,G(c) = g} X_{c,y}, \qquad S_g = \sum_{y} X_{g,y}
```

**Delivered share** (cumulative fraction of the group's plan spent by year $`t`$, after the delay):

```math
f_{g,t} = \begin{cases} \dfrac{1}{S_g}\displaystyle\sum_{y:\,y + \delta \le t} X_{g,y} & S_g > 0 \\[2ex] 0 & S_g = 0 \end{cases}
```

**Plan intensity relative to the national plan.** Driver units are $`U_1 = M_0`$ (customer meters) and $`U_2 = U_3 = L_0`$ (km of mains):

```math
I_g = \frac{\beta\, S_g}{U_g}, \qquad \rho_g = \frac{I_g}{I^{nat}_g}
```

**Effect of the full plan in run $`r`$:**

```math
e_{g,r} = \begin{cases} H_{g,r}\,\min(1, \rho_g) & \text{cap on} \\[1ex] \min\left(H_{g,r}\,\rho_g,\ b_{H_g}\right) & \text{cap off} \end{cases}
```

where $`b_{H_g}`$ is the maximum of the range of $`H_g`$.

### 5. Projections

**Without the plan (business as usual)**, for run $`r`$ and year $`t`$:

```math
B_t = B_0 (1 + g_B)^k, \qquad RL^{0}_t = RL_0 (1 + d_R)^k, \qquad AL^{0}_t = AL_0 (1 + d_A)^k
```

```math
UAC_t = u\,B_t, \quad u = \frac{UAC_0}{B_0}, \qquad L_t = L_0 (1 + g_L)^k, \qquad N_t = N_0 (1 + g_N)^k
```

```math
NRW^{0}_t = RL^{0}_t + AL^{0}_t + UAC_t, \qquad SIV^{0}_t = B_t + NRW^{0}_t
```

**With the plan:**

```math
AL_t = AL^{0}_t \left(1 - e_1 f_{1,t}\right)
```

```math
RL_t = RL^{0}_t \left(1 - e_2 f_{2,t}\right)\left(1 - e_3 f_{3,t}\right)
```

```math
NRW_t = RL_t + AL_t + UAC_t, \qquad SIV_t = B_t + NRW_t
```

The two real-loss effects are combined multiplicatively, so the same leak is not counted twice and the total reduction stays below 100%. Billed and unbilled consumption are the same in both scenarios.

### 6. Indicators

For both scenarios and every year:

```math
\pi_t = \frac{NRW_t}{SIV_t} \quad \text{(NRW as share of SIV)}
```

```math
\kappa_t = \frac{NRW_t}{L_t} \quad \text{(NRW per km of mains, m³/km/yr)}
```

```math
\lambda_t = \frac{10^3\, RL_t}{365\, N_t} \quad \text{(real losses per connection, L/connection/day)}
```

### 7. Uncertainty (Monte Carlo)

1. A seeded pseudo-random generator (mulberry32) produces uniform numbers $`U \sim \mathcal{U}(0,1)`$, so results are reproducible for a given seed. "Draw new random runs" changes the seed.
2. Each parameter is drawn independently through the inverse triangular CDF:

```math
x = \begin{cases} a + \sqrt{U (b - a)(m - a)} & U < \dfrac{m - a}{b - a} \\[2ex] b - \sqrt{(1 - U)(b - a)(b - m)} & \text{otherwise} \end{cases}
```

3. The same $`N`$ parameter sets are used for every organisation (common random numbers), so organisations are compared under identical draws.
4. Run $`r = 0`$ sets every parameter to its mode ("most likely").
5. For every indicator and year, the random runs $`r = 1..N`$ are sorted ($`x_{(0)} \le \dots \le x_{(N-1)}`$). Percentiles use linear interpolation:

```math
h = (N - 1)\,p, \qquad Q_p = x_{(\lfloor h \rfloor)} + \left(h - \lfloor h \rfloor\right)\left(x_{(\lfloor h \rfloor + 1)} - x_{(\lfloor h \rfloor)}\right)
```

The charts show $`Q_{0.5}`$ (median) as lines and $`[Q_{0.1}, Q_{0.9}]`$ as bands. The "most likely" view shows run $`r = 0`$ instead.

### 8. Summary measures (target year $`\tau`$)

**Water saved:**

```math
\Delta_r = NRW^{0}_{\tau,r} - NRW_{\tau,r}, \qquad \tilde{\Delta} = Q_{0.5}(\Delta_1,\dots,\Delta_N)
```

In the "most likely" view, $`\tilde{\Delta} = \Delta_0`$.

**Cost per unit of annual saving** (€ per m³/yr), using the whole scheduled plan budget, enabling measures included:

```math
CE = \frac{\beta \sum_j C_j}{\tilde{\Delta}}
```

$`CE`$ is capital per m³/yr of NRW removed in the target year. It is not a cost per m³. Annualising it over an asset life of $`n`$ years at discount rate $`i`$ would multiply it by $`\frac{i}{1 - (1+i)^{-n}}`$; the app does not do this.

**Target check:** the result is reported as below target when $`\kappa_\tau \le \kappa^*`$.

**Plausibility flag:** the app warns when $`\lambda_\tau`$ falls below the lowest real losses per connection in the 2024 data:

```math
\lambda_\tau < \min_{o}\ \lambda_{o,2024} \approx 99 \text{ L/connection/day (Nicosia)}
```

### 9. National reference values (defaults)

| Group | National CAPEX (€) | Driver units | National intensity |
|---|---|---|---|
| 1 Metering (R1 + R7 equivalents) | 33,904,020 | 565,067 customer meters | €60.0 per meter |
| 2 Active leakage control | 80,380,660 | 9,040 km | €8,891.7 per km |
| 3 Pipe replacement | 162,720,000 | 9,040 km | €18,000 per km |

### 10. Assumptions and limitations

- **Effect sizes:** $`H_g`$ come from the national water loss reduction cost model; there is no Cyprus-specific evidence on what each intervention achieves.
- **Scale:** effects are proportional to spend per unit (meter or km) relative to the national plan, capped at the national intensity by default.
- **Timing:** effects start in the year the money is spent, with no lag.
- **Persistence:** savings are assumed to last after a plan ends, without continued spending.
- **No floor:** real losses have no lower limit. Results below observed performance are flagged, not prevented.
- **Uniform growth:** the same growth and deterioration ranges apply to every organisation.
- **Independence:** parameters are drawn independently of each other.
- **No pressure:** operating pressure is not represented.

### 11. Sources

- **2024 water balance of each organisation:** system input volume, billed consumption, real and apparent losses, unbilled consumption, length of mains, service connections and customers.
- **TSI local water loss reduction plans of the 10 organisations:** interventions, budgets, start years and durations. Interventions without a start year are excluded.
- **Parameter ranges and national reference plan:** national water loss reduction cost model.

## Updating

- **Data** is in `data.js`: the 2024 baseline of each organisation, and its plan spend per intervention category and year for 2027–2042.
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
