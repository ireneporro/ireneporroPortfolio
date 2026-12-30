# Design sources

HTML sources for the recreated product screens and boards used in the case studies.
Each folder renders one app; pass `?s=<screen-id>` to show a screen
(for example `screens/certa-app/index.html?s=dashboard`).

| Folder | Case | Screens |
|---|---|---|
| certa-app | Certa Admin | dashboard, applications, detail, templates, visits, roles, platform, client, supervisor, login, states |
| relay-app | Relay | manage, status, detail, company, system, training, candidate, account, calls |
| meralis-app | Meralis | dashboard, requests, deposit, esign, roles, payroll, address, ended, celebrate |
| kairo-app | Kairo | dashboard, week, timecard, export, scheduler, kiosk (1180×820), people, settings, myday |
| spark-app | Spark | teacher, explore, messages, opps, trials, onboard |
| haven-app | Haven | agent, member, listing, onboard, admin, brand |
| ds-app | Foundry | themes, tokens, scales, contrast, rules, process |
| ds1-app | Design System 1.0 | colors, type, buttons, forms, feedback, nav, data |
| brand-app | Brand & visual work | identity, system |

TalentHub (`assets/talenthub/`) and HRLat (`assets/hrlat/`) have no recreation here: their screens are captured from the real coded products (HRLat from its demo mode), with every real name swapped for an invented one at capture time. The capture scripts stay outside this repo on purpose, because their swap lists name the real products and companies.

`tools/` has the Puppeteer scripts that capture the screens at 2x as WebP
(`npm install puppeteer-core`, uses the local Chrome). Paths inside them point to
the original working folder and may need adjusting.

## Portfolio PDF

`pdf/portfolio.html` is the print source for the curated portfolio PDF (16 pages, 1440 × 900). Open it in a
browser through a local server to preview. Build it with:

    python3 design-sources/tools/build_portfolio_pdf.py

It shrinks the images into a temporary folder and prints the page with headless Chrome into
`assets/Irene_Porro_Portfolio.pdf` (needs Pillow and Google Chrome). Copy comes from the case pages; keep the
same rule as the site: portfolio names and invented data only. The resume PDF is printed the same way from
`cv/resume-print.html`.

This folder is excluded from the Vercel deploy via `.vercelignore`.
