# CODEX analytics and Telegram setup

## Telegram visit notifications

In Vercel → Project → Settings → Environment Variables, add:

- `TELEGRAM_BOT_TOKEN`: the token from BotFather
- `TELEGRAM_CHAT_ID`: your private chat ID (or the destination group ID)

Add both to Production and Preview, save, then redeploy. Never paste either value into browser JavaScript or commit them to GitHub.

Start a private chat with your bot and press Start before testing. The notification endpoint sends a minimal page/project notification; it does not send visitor names, IP addresses, or browser IDs to Telegram. The endpoint has a basic per-instance rate limit. For a high-traffic public deployment, move rate limiting to a shared store.

## Projects already connected\n\nThe tracker script has been added to the root `index.html` of HIK-DEV, WATER, Flora Fashion Hijab, Arkan Real Estate, Doco, and Roua. Their hosting providers need to finish their normal Git deployments before new site visits appear. ATHAR is not connected yet because its source repository was not found in the available GitHub repositories.\n\n## Count actual visits on each external project website

The portfolio can count its own visits and clicks immediately. An external site's actual visits can only be counted after installing the tracker on that site's code.

Add this module script near the end of the site's HTML, replacing the project ID/name with the matching Firestore project document ID and display name:

```html
<script type="module"
  src="https://karimmohammedkadry-alt.github.io/PROTOFLIO-CODEX/codex-project-tracker.js"
  data-codex-project="roua"
  data-codex-project-name="Roua"></script>
```

Project IDs currently seeded in the CODEX dashboard:
- `flora-fashion` — Flora Fashion
- `hik-dev` — HIK-DEV
- `water` — WATER
- `arkan-real-estate` — Arkan Real Estate
- `roua` — Roua
- `doco` — Doco
- `athar` — Athar

If a project was manually created with a different Firestore document ID, use that exact ID instead. Keep the `firestore.rules` analyticsEvents create rule published. It permits anonymous analytics event creation only for the approved event shape; dashboard reads remain owner/admin-only.

## What the dashboard numbers mean

- Portfolio visitors: distinct browser IDs that have generated a portfolio event.
- Total portfolio views: successfully stored portfolio page-view events (one per browser session).
- Outbound clicks: clicks from the portfolio to a project website.
- Project site visitors: unique browser IDs recorded by the tracker on each project site. This stays zero until the tracker is installed on that site's HTML.

These are privacy-friendly browser-based estimates, not person-level identity or guaranteed unique human counts. Ad blockers, disabled storage, and network restrictions can reduce counts.
