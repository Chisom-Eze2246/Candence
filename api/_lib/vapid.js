// Shared helpers for the phone notification (VAPID) keys. Files in api/_lib are not deployed as
// endpoints; Vercel only bundles them into the functions that import them.

import { createECDH } from 'node:crypto';

/** Env values pasted with spaces, new lines or quotes around them still work. */
export const cleanEnv = (v) => String(v || '').trim().replace(/^["']+|["']+$/g, '').trim();

/** VAPID subject must be a URL or mailto:. Accept a bare email too. */
export const vapidSubject = (fallback) => {
  const s = cleanEnv(process.env.VAPID_SUBJECT);
  if (!s) return fallback;
  if (/^(https?:|mailto:)/i.test(s)) return s;
  return s.includes('@') ? `mailto:${s}` : fallback;
};

/**
 * Explains what is wrong with the VAPID key pair, without revealing either key:
 * wrong format, wrong length, or a private key that doesn't belong to the public key.
 */
export const vapidProblem = (publicKey, privateKey) => {
  const b64 = /^[A-Za-z0-9_-]+$/;
  if (!b64.test(publicKey)) return 'VITE_VAPID_PUBLIC_KEY has characters a key cannot have (check for spaces or "=").';
  if (!b64.test(privateKey)) return 'VAPID_PRIVATE_KEY has characters a key cannot have (check for spaces or "=").';
  const pub = Buffer.from(publicKey, 'base64url');
  const priv = Buffer.from(privateKey, 'base64url');
  if (pub.length !== 65) return 'VITE_VAPID_PUBLIC_KEY is the wrong length. It should be the public key (about 87 characters).';
  if (priv.length !== 32) {
    return priv.length === 65
      ? 'VAPID_PRIVATE_KEY looks like the public key. Paste the private key (about 43 characters).'
      : 'VAPID_PRIVATE_KEY is the wrong length. It should be the private key (about 43 characters).';
  }
  try {
    const ecdh = createECDH('prime256v1');
    ecdh.setPrivateKey(priv);
    if (!ecdh.getPublicKey().equals(pub)) {
      return 'VAPID_PRIVATE_KEY and VITE_VAPID_PUBLIC_KEY are from different key pairs. Use both halves of the same pair.';
    }
  } catch {
    return 'VAPID_PRIVATE_KEY is not a valid key.';
  }
  return null;
};
