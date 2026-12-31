import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { GoogleGenAI } from 'npm:@google/genai@^1.20.0';

const ALLOWED_CONTENT_MODELS = new Set([
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-3-pro-preview',
  'gemini-2.5-flash-image',
]);

function getErrorStatus(err: unknown): number {
  if (typeof (err as { status?: unknown })?.status === 'number') {
    return (err as { status: number }).status;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('429') || msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('rate limit')) return 429;
  if (msg.includes('404') || msg.toLowerCase().includes('not found')) return 404;
  return 500;
}

function stripTools(config?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!config) return undefined;
  const { tools: _tools, ...rest } = config;
  return Object.keys(rest).length > 0 ? rest : undefined;
}

function stripThinking(config?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!config) return undefined;
  const { thinkingConfig: _thinking, ...rest } = config;
  return Object.keys(rest).length > 0 ? rest : undefined;
}

const ALLOWED_IMAGE_MODELS = new Set([
  'imagen-4.0-generate-001',
]);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');

  if (!geminiApiKey || !supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Server is missing required configuration.' }, 500);
  }

  // Require an authenticated Supabase session
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'Unauthorized: missing Authorization header.' }, 401);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return jsonResponse({ error: 'Unauthorized: invalid or expired session.' }, 401);
  }

  // Enforce 24-hour free trial OR paid tier server-side (using server clock)
  const twentyFourHoursMs = 24 * 60 * 60 * 1000;
  const createdAtMs = user.created_at ? new Date(user.created_at).getTime() : 0;
  const isTrialActive = createdAtMs > 0 && (Date.now() - createdAtMs) < twentyFourHoursMs;

  if (!isTrialActive) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('tier')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      return jsonResponse({ error: 'Unable to verify subscription status.' }, 500);
    }

    const tier = (profile?.tier || 'free').toLowerCase();
    const hasPaidTier = tier === 'hunter' || tier === 'authority' || tier === 'agency';

    if (!hasPaidTier) {
      return jsonResponse(
        { error: 'Your 24-hour free trial has ended. Please upgrade your plan to continue.' },
        403
      );
    }
  }

  let payload: {
    action?: 'generateContent' | 'generateImages';
    model?: string;
    contents?: unknown;
    prompt?: string;
    config?: Record<string, unknown>;
  };

  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const { action, model, contents, prompt, config } = payload;
  if (!action || !model) {
    return jsonResponse({ error: 'Missing required fields: action and model.' }, 400);
  }

  const ai = new GoogleGenAI({ apiKey: geminiApiKey });

  try {
    if (action === 'generateContent') {
      if (!ALLOWED_CONTENT_MODELS.has(model)) {
        return jsonResponse({ error: `Model not allowed: ${model}` }, 400);
      }

      // Build progressive fallback attempts for quota (429) / unavailable (404) errors,
      // especially common with preview models and Google Search grounding on free-tier keys.
      const attempts: Array<{ model: string; config?: Record<string, unknown> }> = [
        { model, config },
      ];

      const hasTools = Boolean(config && 'tools' in config && config.tools);
      const isImageModel = model === 'gemini-2.5-flash-image';

      if (!isImageModel) {
        if (hasTools) {
          attempts.push({ model, config: stripTools(config) });
        }
        const cleanConfig = stripThinking(stripTools(config));
        if (model !== 'gemini-2.5-flash') {
          attempts.push({ model: 'gemini-2.5-flash', config: cleanConfig });
        }
        if (model !== 'gemini-2.5-flash-lite') {
          attempts.push({ model: 'gemini-2.5-flash-lite', config: cleanConfig });
        }
      }

      let lastError: unknown;
      for (const attempt of attempts) {
        try {
          const response = await ai.models.generateContent({
            model: attempt.model,
            contents: contents as never,
            config: attempt.config as never,
          });

          const attemptHasTools = Boolean(attempt.config && 'tools' in attempt.config && attempt.config.tools);
          const groundingChunks = (response.candidates?.[0] as { groundingMetadata?: { groundingChunks?: unknown[] } } | undefined)
            ?.groundingMetadata?.groundingChunks;
          const grounded = attemptHasTools && Array.isArray(groundingChunks) && groundingChunks.length > 0;

          return jsonResponse({
            text: response.text ?? '',
            candidates: response.candidates ?? [],
            grounded,
          });
        } catch (err) {
          lastError = err;
          const status = getErrorStatus(err);
          console.warn(`Gemini attempt failed (model=${attempt.model}, status=${status}):`, err);
          if (status !== 429 && status !== 404 && status !== 503 && status !== 400) {
            throw err;
          }
        }
      }

      throw lastError;
    }

    if (action === 'generateImages') {
      if (!ALLOWED_IMAGE_MODELS.has(model)) {
        return jsonResponse({ error: `Model not allowed: ${model}` }, 400);
      }

      if (!prompt || typeof prompt !== 'string') {
        return jsonResponse({ error: 'Missing required field: prompt.' }, 400);
      }

      const response = await ai.models.generateImages({
        model,
        prompt,
        config: config as never,
      });

      return jsonResponse({
        generatedImages: response.generatedImages ?? [],
      });
    }

    return jsonResponse({ error: `Unsupported action: ${action}` }, 400);
  } catch (err) {
    console.error('Gemini Edge Function error:', err);
    const status = typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 500;
    const message = err instanceof Error ? err.message : 'AI request failed.';
    return jsonResponse({ error: message }, status >= 400 && status < 600 ? status : 500);
  }
});
