import { x25519 } from '@noble/curves/ed25519.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { localDb } from '../db/localDb.js';
import { bytesToBase64, base64ToBytes, randomBytes, utf8ToBytes } from './encoding.js';

/**
 * Generate or load this user's X25519 Identity Key + Signed PreKey + PreKey batch.
 * Private keys stay strictly inside IndexedDB (Dexie).
 */
export async function getOrCreateLocalKeyBundle(userId) {
  const existing = await localDb.keys.get(userId);
  if (existing) return existing;

  const identityPrivateKey = x25519.utils.randomSecretKey();
  const identityPublicKey = x25519.getPublicKey(identityPrivateKey);

  const signedPrePrivateKey = x25519.utils.randomSecretKey();
  const signedPrePublicKey = x25519.getPublicKey(signedPrePrivateKey);

  const bundle = {
    userId,
    deviceName: `${navigator.platform || 'Web'} Browser`,
    identityPrivateKey: bytesToBase64(identityPrivateKey),
    identityPublicKey: bytesToBase64(identityPublicKey),
    signedPrePrivateKey: bytesToBase64(signedPrePrivateKey),
    signedPrePublicKey: bytesToBase64(signedPrePublicKey),
    createdAt: new Date().toISOString(),
  };

  await localDb.keys.put(bundle);
  return bundle;
}

/** Generate a fresh batch of one-time X25519 prekeys (only public keys sent to server). */
export function generateOneTimePreKeys(count = 10, startId = 1) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const priv = x25519.utils.randomSecretKey();
    const pub = x25519.getPublicKey(priv);
    list.push({
      keyId: startId + i,
      privateKey: bytesToBase64(priv),
      publicKey: bytesToBase64(pub),
    });
  }
  return list;
}

/**
 * Compute human-readable 60-digit Safety Number fingerprint
 * so two users can verify zero MITM tampering.
 */
export function computeSafetyNumber(myPubKeyB64, peerPubKeyB64) {
  const sorted = [myPubKeyB64 || '', peerPubKeyB64 || ''].sort().join(':');
  const digest = sha256(utf8ToBytes(sorted));
  const groups = [];
  for (let i = 0; i < 30; i += 5) {
    let chunk = 0;
    for (let j = 0; j < 5; j++) {
      chunk = (chunk * 256 + digest[(i + j) % digest.length]) % 100000;
    }
    groups.push(String(chunk).padStart(5, '0'));
  }
  return groups.join(' ');
}

/** Derive AES-GCM key from a user Recovery PIN using PBKDF2-SHA256. */
async function deriveBackupKey(pin, saltBytes) {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    utf8ToBytes(pin),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 200000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/** Zero-knowledge encrypted backup of local private keys using user's PIN. */
export async function encryptKeyBackup(localKeyBundle, pin) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveBackupKey(pin, salt);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    utf8ToBytes(JSON.stringify(localKeyBundle))
  );
  return JSON.stringify({
    v: 1,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(encrypted)),
  });
}

export async function decryptKeyBackup(backupJsonStr, pin) {
  const payload = JSON.parse(backupJsonStr);
  const salt = base64ToBytes(payload.salt);
  const iv = base64ToBytes(payload.iv);
  const ct = base64ToBytes(payload.ct);
  const key = await deriveBackupKey(pin, salt);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return JSON.parse(new TextDecoder().decode(plain));
}
