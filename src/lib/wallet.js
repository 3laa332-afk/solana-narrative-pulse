/**
 * Solana wallet helpers.
 *
 * Detects an injected Solana provider in priority order:
 *   1. Phantom  — window.phantom?.solana (also sets window.solana)
 *   2. Solflare — window.solflare
 *   3. Any other wallet exposing window.solana (Backpack, Glow, etc.)
 *
 * No wallet library / RPC is required to *connect* and read the public key —
 * the injected provider handles the signing prompt natively in the extension.
 */

export function getSolanaProvider() {
  if (typeof window === 'undefined') return null;

  const phantom = window.phantom?.solana;
  if (phantom) return { provider: phantom, name: 'Phantom' };

  if (window.solana) {
    const name = window.solana.isPhantom ? 'Phantom' : window.solana.isSolflare ? 'Solflare' : 'Solana Wallet';
    return { provider: window.solana, name };
  }

  if (window.solflare) return { provider: window.solflare, name: 'Solflare' };

  return null;
}

export async function connectWallet() {
  const detected = getSolanaProvider();
  if (!detected) {
    const err = new Error('No Solana wallet detected. Install Phantom or Solflare to connect.');
    err.code = 'NO_WALLET';
    throw err;
  }

  const { provider, name } = detected;
  const response = await provider.connect({ onlyIfTrusted: false });
  const address = response?.publicKey?.toString() ?? provider.publicKey?.toString() ?? null;
  if (!address) {
    throw new Error('Wallet connected but no public key was returned.');
  }
  return { address, providerName: name, provider };
}

export async function disconnectWallet(provider) {
  try {
    if (provider?.disconnect) await provider.disconnect();
  } catch {
    // User may have already disconnected in the extension — ignore.
  }
}

/** Subscribe to account changes; returns an unsubscribe function. */
export function onAccountChanged(provider, handler) {
  if (!provider || typeof provider.on !== 'function') return () => {};
  const listener = (publicKey) => handler(publicKey ? publicKey.toString() : null);
  provider.on('accountChanged', listener);
  return () => {
    if (typeof provider.removeListener === 'function') {
      provider.removeListener('accountChanged', listener);
    } else if (typeof provider.off === 'function') {
      provider.off('accountChanged', listener);
    }
  };
}
