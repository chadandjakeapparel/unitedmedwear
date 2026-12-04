# United Medwear landing page

A standalone Next.js landing page for United Medwear, LLC: custom lab coats,
scrubs and outfitting programs for practices, hospitals and university medical
programs. It deploys to Vercel as a standard Next.js project.

## Local development

```bash
npm install
npm run dev
```

## Editing

- Copy, product line, process steps and ceremony schedule:
  `src/content/site.ts`. Values marked `CONFIRM` are placeholders to verify
  before launch (quote inbox, ceremony lead times).
- Styles: `src/app/globals.css`
- Hero embroidery preview: `src/components/coat-studio.tsx`
- Design studio (logo upload, placement, sizing, proofs):
  `src/components/studio/`. Garment drawings, fabric colors and placement
  sizes live in `garments.tsx`; logo handling runs entirely in the browser
  in `logo-processing.ts`.
- White coat ceremony back-scheduler: `src/components/ceremony-planner.tsx`
- Group orders (`/order`): logo choices, coat styles and sizes live in
  `src/content/order.ts`, with logo files in `public/logos/`. Roster import
  and validation are in `src/components/order/roster.ts`; the order
  spreadsheet and email are built in `src/components/order/order-export.ts`.
- Quote form: `src/components/quote-form.tsx`. There is no backend yet; it
  opens a pre-filled email to the quote inbox.

## Quality checks

```bash
npm run verify
```

## Order management (admin + customer order pages)

Group orders submitted at `/order` are saved to Postgres. Each customer gets a
private link (`/order/<token>`) where they can track status, message United
Medwear, and edit their details and roster until the order reaches
*In production*. Staff manage everything at `/admin`.

Setup in the Vercel project:

1. **Storage → Create Database → Neon (Postgres)** and connect it to the
   project. This adds `DATABASE_URL`. Tables are created automatically on
   first use.
2. **Settings → Environment Variables → `ADMIN_PASSWORD`**: one shared staff
   password. Changing it signs everyone out.
3. Redeploy.

Until both are set, the order form falls back to downloading the
spreadsheet and opening an email, and `/admin` shows these steps.

Local development: `DATABASE_URL=postgres://… ADMIN_PASSWORD=… npm run dev`.
