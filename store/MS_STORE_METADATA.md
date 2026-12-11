# ItinAI — Microsoft Store Metadata (EN)

> All user-visible store copy is English. Product name: **ItinAI**. Publisher: **LxStudio**.

## Identity

| Field | Value |
|---|---|
| Product name | ItinAI — Local AI trip planner & budget |
| Publisher | LxStudio |
| Category | Productivity |
| Age rating | Everyone (E) — no adult content, no data collection beyond local processing |
| Primary language | English (United States) |
| Price tier | Free with optional one-time Pro upgrade ($14 one-time) via Paddle (out-of-band) |

## PWABuilder inputs

| Field | Value |
|---|---|
| App URL | https://lm203688.github.io/itinai-lx/ |
| Web manifest URL | https://lm203688.github.io/itinai-lx/manifest.webmanifest |
| Package name | com.lxstudio.itinai |
| Publisher display name | LxStudio |
| Support URL | https://lm203688.github.io/itinai-lx/ |

## Short description (30 chars, limit 100)

> Local AI trip planner & budget

## Long description

Plan trips locally. Enter a destination, days, budget, and preferences; generate a day-by-day itinerary with cost estimates using your own Gemini key; edit it, then export CSV. No servers, no accounts, no telemetry.

**Everything is stored on your device.** No servers, no accounts, no telemetry. AI features use your own key (Google Gemini); requests go directly from your app to that provider — we are not in the middle.

**Free** — no account, no sign-up:
- Manual trip planning (up to 5/month) + AI generation (up to 20/month)
- up to 20 AI generations per month

**Pro (one-time, via Paddle)**: Everything in Free, no monthly limits ($14 once).

**FAQ**

- **Where is my data stored?** On your device in IndexedDB. Nothing is uploaded.
- **Does it use AI?** Yes — itinerary generation with your own Gemini key. Requests go directly from your browser to Google; we are not in the middle.
- **Is there a free version?** Yes — manual trip planning (up to 5/month) and AI generation (up to 20/month) are free. Pro removes the limits.
- **What does Pro cost?** $14 one-time, no subscription.

## Keywords (8)

trip planner, itinerary, travel planning, budget, local, offline, privacy, ai itinerary

## Screenshots (1920×1080, English captions — CAPTURE ON A REAL DEVICE BEFORE SUBMITTING)

| File | Caption |
|---|---|
| `screenshots/01-shot1.png` | Destination + days + budget + preferences → day-by-day itinerary with cost estimates |
| `screenshots/02-shot2.png` | Manual edit: add, remove, reorder activities per day |
| `screenshots/03-shot3.png` | Per-activity cost tracking against your budget |
| `screenshots/04-shot4.png` | CSV / JSON export in clean columns |
| `screenshots/05-shot5.png` | IndexedDB local storage — zero upload |

## Icons

- 44×44 (store), 50×50, 120×120, 192×192, 512×512 (repo `icons/`, all generated at assembly).
- Design: product icon glyph, no text.

## Legal / privacy URLs (live)

- Privacy policy: https://lm203688.github.io/itinai-lx/pages/privacy.html
- Terms of service: https://lm203688.github.io/itinai-lx/pages/terms.html
- Refund policy: https://lm203688.github.io/itinai-lx/pages/refund.html

## Release notes

v1.0.0 initial release.

## Open item — out-of-band Paddle (O3)

The Pro upgrade is purchased through **Paddle** (out-of-band checkout), not Microsoft IAP. This path is validated live on PicPress Pro and TextLoom (both MSIX + out-of-band Paddle). If certification flags in-app payments, submit the free-tier store build and keep the PWA (with Paddle Pro) as the full version.
