# ProBoost AI

AI-powered career toolkit for job search, interview prep, LinkedIn optimization and content generation, resume/cover letter building, networking, and case studies.

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 3
- **AI:** `@google/genai` (supports user-supplied BYOK keys in **Settings**)
- **Auth & Credits:** Supabase (`@supabase/supabase-js`)
- **Documents:** `jspdf`, `docx`, `jszip`, `mammoth`, `pdfjs-dist`
- **Payments:** PayPal (`@paypal/react-paypal-js`, optional)

## Run Locally

**Prerequisites:** Node.js 20+

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your values:
   - `VITE_SUPABASE_URL` — Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — Supabase anon/publishable key
   - `VITE_PAYPAL_CLIENT_ID` — *(optional)* PayPal client ID for checkout
3. Deploy the Gemini Edge Function secret in Supabase (so your Gemini key stays server-side):
   ```bash
   supabase secrets set GEMINI_API_KEY=your_gemini_api_key_here
   supabase functions deploy gemini
   ```
   *(Users can also optionally enter their own Gemini key in **Settings → BYOK**.)*
4. Start the dev server:
   ```bash
   npm run dev
   ```

> If Supabase env vars are omitted locally, the app still boots with a console warning, and auth/credits features remain disabled until configured.

## Scripts
- `npm run dev` — Start Vite dev server on `http://localhost:3000`
- `npm run typecheck` — Run TypeScript check (`tsc --noEmit`)
- `npm run build` — Typecheck and build production bundle to `dist/`
- `npm run preview` — Preview the production build locally

## Supabase Setup
1. Create a Supabase project (or open your existing one).
2. In **SQL Editor**, run [database/schema.sql](database/schema.sql).
   - Creates the `profiles` table with RLS enabled (`auth.uid() = id`).
   - Prevents clients from directly editing `credits`, `tier`, or `email`.
   - Sets up the `handle_new_user()` trigger and atomic `decrease_credits(amount)` RPC.
3. Under **Authentication → URL Configuration**:
   - Set **Site URL** to your production URL (e.g., `https://your-app.vercel.app`).
   - Add **Redirect URLs** for both production (`https://your-app.vercel.app`) and local dev (`http://localhost:3000`).
4. *(Optional)* Under **Authentication → Providers → Google**, enable Google OAuth and configure your Google Cloud Client ID / Secret with the callback URL shown in Supabase (`https://<your-project-ref>.supabase.co/auth/v1/callback`).

## Deploying on Vercel
1. Add the following **Environment Variables** in **Vercel → Project Settings → Environment Variables** (for Production, Preview, and Development as needed):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_PAYPAL_CLIENT_ID` *(optional)*
2. Do **not** add `VITE_GEMINI_API_KEY` in Vercel — keep `GEMINI_API_KEY` only in Supabase Edge Function secrets.
3. Trigger a **Redeploy** so Vite bakes the `VITE_*` variables into the build.

## Security Notes
- Any `VITE_*` variable is bundled into the public client JavaScript. For public production traffic, proxy Gemini API requests through a backend or serverless/edge function instead of exposing `VITE_GEMINI_API_KEY`.
- Never place your Supabase `service_role` key in frontend code or `VITE_*` variables.
- Plan upgrades (`profiles.tier`) must be performed server-side (e.g., via a PayPal webhook/verification endpoint using the `service_role` key).
