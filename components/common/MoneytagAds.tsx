import React, { useEffect, useRef } from 'react';
import { useAppContext } from '../../contexts/AppContext.tsx';
import { useCredits } from '../../hooks/useCredits.ts';

/**
 * MoneytagAds
 * ───────────────────────────────────────────────────────────────────
 * Injects Monetag ad scripts ONLY for free / unauthenticated users.
 * Paid subscribers (Hunter, Authority, Agency) never load these scripts,
 * giving them a genuinely ad-free experience.
 *
 * Formats active:
 *   1. In-Page Push  — Zone 10749432 — small dismissible corner notification
 *   2. Vignette      — Zone 10749456 — appears between navigation actions
 *
 * To disable an individual format, comment out the relevant object in ZONES.
 */

const ZONES = [
  {
    id: 'in-page-push',
    zone: '10749432',
    src: 'https://nap5k.com/tag.min.js',
  },
  {
    id: 'vignette',
    zone: '10749456',
    src: 'https://gizokraijaw.net/vignette.min.js',
  },
];

export const MoneytagAds: React.FC = () => {
  const { user, authResolved } = useAppContext();
  const { tier, tierLoaded } = useCredits();
  const injected = useRef(false);

  // Wait until auth resolves and, for signed-in users, profile tier finishes loading
  const isReady = authResolved && (!user || tierLoaded);
  const isPaidUser = tier === 'hunter' || tier === 'authority' || tier === 'agency';

  useEffect(() => {
    if (!isReady || injected.current || isPaidUser) return;

    ZONES.forEach(({ zone, src }) => {
      const existing = document.querySelector(`script[data-monetag-zone="${zone}"]`);
      if (existing) return; // don't double-inject on hot reload

      const s = document.createElement('script');
      s.dataset.zone = zone;
      s.dataset.monetagZone = zone; // our own marker for dedup check
      s.src = src;
      s.async = true;
      (document.body || document.documentElement).appendChild(s);
    });

    injected.current = true;
  }, [isReady, isPaidUser]);

  // This component renders nothing visible
  return null;
};

export default MoneytagAds;
