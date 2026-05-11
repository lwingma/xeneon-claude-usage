# xeneon-claude-usage

Native iCUE widget for the Corsair Xeneon Edge that shows live Claude.ai usage limits. Two parts:

1. **The widget** (`widget/`): an `.icuewidget` bundle that runs inside iCUE's QtWebEngine renderer. Polls a local server every 60s.
2. **The scraper** (`src/`): a Node + Playwright script that logs into claude.ai every 15 minutes via a persistent Chrome profile, parses the settings/usage page, and serves the result as JSON on `localhost:7878`.

## Stack

- Node + TypeScript (run via `tsx`, no build step)
- Playwright with installed Chrome + persistent profile (Cloudflare-friendly)
- Express on `127.0.0.1:7878` serving `usage.json`
- iCUE widget (HTML/CSS/JS, packaged via Corsair's `icuewidget` CLI)

## Prerequisites

- Node 18+
- Google Chrome installed
- iCUE 5.44+
- Corsair WidgetBuilder Kit (for the `icuewidget` CLI). Download from:
  https://www.corsair.com/us/en/explorer/documents/181/WidgetBuilder-kit.zip

## First-time setup

```powershell
cd xeneon-claude-usage
npm install
npm run login         # opens Chrome, log in to claude.ai, press enter
```

## Daily use

Two things need to be running:

```powershell
npm run start         # scraper + JSON server (keep this open)
```

Then in iCUE, the widget shows live data. Server logs each scrape so you can see it working.

## Building the widget bundle (one time)

After installing the Corsair WidgetBuilder Kit and making sure `icuewidget` is on your PATH:

```powershell
npm run widget:validate
npm run widget:package
```

This produces `widget/net.wingstudios.claude-usage-0.1.0.icuewidget` (or similar). Double-click it to import into iCUE, or use iCUE's Widgets panel "+" button.

## Architecture

```
┌─────────────────────────┐         ┌───────────────────────┐
│ src/scrape.ts (every    │ writes  │ public/usage.json     │
│ 15 min via setInterval) │────────▶│                       │
└─────────────────────────┘         └──────────┬────────────┘
                                               │ served by
                                               ▼
┌─────────────────────────┐         ┌───────────────────────┐
│ widget (in iCUE,        │ fetches │ Express on            │
│ polls every 60s)        │◀────────│ 127.0.0.1:7878        │
└─────────────────────────┘         └───────────────────────┘
```

The widget shows an "offline" indicator dot if the server isn't reachable, so you'll know if `npm run start` has died.

## File layout

```
xeneon-claude-usage/
├── src/
│   ├── config.ts           paths, intervals, port
│   ├── login.ts            one-time auth
│   ├── scrape.ts           Playwright scraper
│   ├── debug.ts            dumps page text (for tuning parser)
│   └── server.ts           Express + scrape loop
├── public/
│   ├── index.html          legacy browser-preview dashboard
│   └── usage.json          latest scrape (gitignored)
├── widget/                 ← the iCUE widget bundle
│   ├── manifest.json
│   ├── index.html
│   └── resources/icon.svg
└── .profile/               persistent Chrome profile (gitignored)
```

## Useful commands

```powershell
npm run scrape                                  # one-shot scrape
npm run login                                   # re-auth
curl http://localhost:7878/usage.json           # check current snapshot
curl -X POST http://localhost:7878/refresh      # force a scrape now
npx tsx src/debug.ts                            # dump usage page text
```

## Auto-start on boot (optional)

To have the scraper run on Windows startup, create a shortcut in
`shell:startup` that runs:

```
powershell.exe -WindowStyle Hidden -Command "cd C:\path\to\xeneon-claude-usage; npm run start"
```

## Troubleshooting

- **Widget shows "Offline" dot**: scraper isn't running. Run `npm run start`.
- **Scraper logs `null` for values**: Anthropic changed the page DOM. Run `npx tsx src/debug.ts`, look at the output, and tune the anchors in `src/scrape.ts`.
- **"no profile at ..."**: run `npm run login`.
- **Cookies expired**: re-run `npm run login`.

## Notes

- The widget's Extra Large slot on Xeneon Edge is 2536x696, which the design uses natively.
- Fonts load from Google Fonts CDN at runtime. If you want fully offline, bundle Fraunces and JetBrains Mono into `widget/resources/` and update the `<link>` tags.
