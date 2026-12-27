# SavorDeck — System Architecture (`savordeck.sutraflow.us`)

> **Last Updated:** December 26, 2026  
> **Live URL:** `https://savordeck.sutraflow.us` (Cloudflare Worker `savordeck-sutraflow`, Version `447bba34-9c16-48fa-b746-c96101f2d62c`)  
> **Local Repo:** `C:\00 apps\savordeck` · **Google Drive Mirror:** `G:\My Drive\.GENIEFLOW_MASTER\03_APPS\savordeck`

---

## 1. Thin-Client / Fat-MCP Role
SavorDeck is the food & meal-prep front-door app of the **SutraFlow Deck Suite** (`Universal Deck Protocol v1.2`):
- **Core Capabilities:** 1-tap recipe extraction from TikTok (full WebVTT ASR spoken transcripts), Instagram Reels (inline `.mp4` video AI) & IG Carousels (up to 8 photos via `gemini-3.5-flash-lite` Vision OCR), YouTube, and recipe sites; smart `(est.)` ingredient quantities when creators omit measurements; `0.5x–3x` serving scaler; Creator Avatars + `All Creators` filter; `+ My Recipe` manual builder; grocery checklists; and 1-tap Google Calendar / Apple `.ics` meal scheduling.
- **Pricing & Limits:** `5` free server-gated AI pulls (`10` local free cards); **SavorDeck Plus** = `$4.99/mo` or `$29.99/yr`. Master Admins (`apexcg25@gmail.com`, `pinnacleconsulting432@gmail.com`) retain unlimited `admin` access via server-side `MASTER_ADMIN_EMAILS`.

## 2. Backend & Edge Worker Topology (`worker.mjs` + `wrangler.jsonc`)
- **Edge Runtime:** Cloudflare Workers + Static Assets (`savordeck-sutraflow`). Secrets: `GEMINI_API_KEY`, `APIFY_API_TOKEN`, `VITE_SUPABASE_URL`.
- **API Routes:** `/api/extract`, `/api/parse-caption`, `/api/image-proxy`, `/api/entitlement`.
- **AI Model Priority:** `['gemini-3.5-flash-lite', 'gemini-3.8-flash']` (no `thinkingConfig` on 3.5-flash-lite).

## 3. Supabase Schema (`qxuctbccoilkvxlkkziy.supabase.co`)
- Strictly prefixed tables (`savordeck_profiles`, `savordeck_vip_allowlist`, `savordeck_sync_state`, `savordeck_usage_events`) coexisting cleanly with `actiondeck_*` on shared `auth.users`.
- Top-of-Settings 2-tab Sign In / Create Account / Magic Link / **Reset Password** UI + 2-second debounced Auto Cloud Sync (`supabaseSync.ts`).
- **Required Supabase Dashboard Setting:** Add `https://*.sutraflow.us/**` under **Authentication → URL Configuration → Redirect URLs**.

## 4. Deploy Command (Direct Cloudflare — Zero Netlify Credits)
```powershell
cd "C:\00 apps\savordeck"
npm run build
Remove-Item "dist\_redirects","dist\desktop.ini" -Force -ErrorAction SilentlyContinue
$env:NODE_OPTIONS = '--use-system-ca'
npx -y wrangler deploy
```
