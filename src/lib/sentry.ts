import * as Sentry from '@sentry/react';

/**
 * Truncate a wallet address to first 4 + last 4 characters so the full
 * address is never sent to the error tracker.
 */
export function truncateWalletAddress(address: string): string {
  if (!address) return '';
  if (address.length <= 8) return address;
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

/**
 * Initialise frontend error tracking (Sentry / GlitchTip).
 * Skips initialisation entirely when VITE_SENTRY_DSN is unset or empty so
 * local development and tests are unaffected.
 */
export function initSentry(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0,
    beforeSend(event) {
      // Ensure no full wallet address leaks through tags/extra/contexts.
      const wallet =
        (event.tags?.wallet as string | undefined) ??
        (event.extra?.wallet as string | undefined);
      if (wallet) {
        const truncated = truncateWalletAddress(wallet);
        if (event.tags) event.tags.wallet = truncated;
        if (event.extra) event.extra.wallet = truncated;
      }
      return event;
    },
  });
}

/**
 * Attach the connected wallet address (truncated) as Sentry context/tags.
 */
export function setSentryWalletContext(address: string | null | undefined): void {
  if (!address) {
    Sentry.setTag('wallet', undefined as unknown as string);
    Sentry.setUser(null);
    return;
  }
  const truncated = truncateWalletAddress(address);
  Sentry.setTag('wallet', truncated);
  Sentry.setContext('wallet', { address: truncated });
}
