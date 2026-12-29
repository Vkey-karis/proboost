import React, { useEffect, useRef } from 'react';
import { useCredits } from '../../hooks/useCredits.ts';

// ─────────────────────────────────────────────────────────────────────────────
// MONETAG BANNER ZONE CONFIGURATION
//
// This component handles BANNER zones only.
// The In-Page Push zone is already live in index.html.
//
// HOW TO ADD YOUR VIGNETTE / INTERSTITIAL BANNER ZONES:
//   1. In Monetag dashboard → Ad Units → Create Zone → "Vignette Banner" or "Interstitial"
//   2. Copy the embed code — it looks like:
//        (function(s){ s.dataset.zone='XXXXXXX', s.src='https://nap5k.com/tag.min.js' })(...)
//   3. Paste the numeric Zone ID into BANNER_ZONES below
//   4. The CDN is already set to 'nap5k.com' (from your In-Page Push code)
// ─────────────────────────────────────────────────────────────────────────────

const MONETAG_CDN = 'nap5k.com';  // ✅ confirmed from your embed code

const BANNER_ZONES: Record<string, string> = {
  'dashboard-sidebar':  '',   // 👈 paste Vignette/Interstitial Zone ID here
  'job-search-sidebar': '',   // 👈 paste Vignette/Interstitial Zone ID here
  'default':            '',
};

// ─────────────────────────────────────────────────────────────────────────────

interface AdUnitProps {
  placement?: keyof typeof BANNER_ZONES;
  className?: string;
}

export const AdUnit: React.FC<AdUnitProps> = ({
  placement = 'default',
  className = '',
}) => {
  const { tier } = useCredits();
  const containerRef = useRef<HTMLDivElement>(null);
  const scriptInjected = useRef(false);

  // ── Gate: never show banner ads to paid subscribers ────────────────────────
  const isPaidUser = tier && tier !== 'free';

  const zoneId = BANNER_ZONES[placement] ?? BANNER_ZONES['default'];
  const isConfigured = zoneId !== '';

  // ── Inject Monetag zone script using their exact pattern ───────────────────
  useEffect(() => {
    if (!isConfigured || scriptInjected.current || !containerRef.current || isPaidUser) return;

    // Matches Monetag's exact injection pattern:
    // (function(s){ s.dataset.zone='ZONE', s.src='https://CDN/tag.min.js' })(container.appendChild(script))
    const script = document.createElement('script');
    script.dataset.zone = zoneId;
    script.src = `https://${MONETAG_CDN}/tag.min.js`;
    containerRef.current.appendChild(script);
    scriptInjected.current = true;

    return () => {
      if (containerRef.current) containerRef.current.innerHTML = '';
      scriptInjected.current = false;
    };
  }, [isConfigured, zoneId, isPaidUser]);

  // ── Nothing rendered for paid users or unconfigured zones ────────────────
  if (isPaidUser || !isConfigured) return null;

  // ── Live Monetag banner container ─────────────────────────────────────────
  return (
    <div className={`monetag-wrapper overflow-hidden ${className}`} aria-label="Advertisement">
      <p className="text-[8px] font-bold uppercase tracking-[0.15em] text-slate-300 dark:text-slate-600 mb-1 text-center">
        Sponsored
      </p>
      <div ref={containerRef} className="monetag-zone" data-zone={zoneId} />
    </div>
  );
};
