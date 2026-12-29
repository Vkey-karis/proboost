# ProBoost AI

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env.local` and configure:
   - `VITE_GEMINI_API_KEY` — Gemini API key (users can also supply their own key in Settings)
   - `VITE_SUPABASE_URL` — Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — Supabase anon/public key
   - `VITE_PAYPAL_CLIENT_ID` — *(optional)* PayPal client ID for checkout
3. Run the app:
   `npm run dev`

> **Security note:** Any `VITE_*` variable is bundled into the client build. Avoid shipping privileged keys in production; prefer a backend proxy / edge function for Gemini requests in public deployments.
