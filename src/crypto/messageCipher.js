import { x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import {
  bytesToBase64,
  base64ToBytes,
  randomBytes,
  utf8ToBytes,
  bytesToUtf8,
} from './encoding.js';

const HKDF_INFO = utf8ToBytes('DRC-E2EE-MSG-V1');

async function importAesKey(rawKeyBytes) {
  return crypto.subtle.importKey(
    'raw',
    rawKeyBytes,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt plaintext string for a recipient's X25519 identity public key.
 * Uses ephemeral X25519 keypair + HKDF-SHA256 + AES-256-GCM.
 */
export async function encryptForRecipient(plaintext, recipientPublicKeyB64) {
  const ephPriv = x25519.utils.randomSecretKey();
  const ephPub = x25519.getPublicKey(ephPriv);
  const recipientPub = base64ToBytes(recipientPublicKeyB64);

  const sharedSecret = x25519.getSharedSecret(ephPriv, recipientPub);
  const msgKeyBytes = hkdf(sha256, sharedSecret, undefined, HKDF_INFO, 32);
  const aesKey = await importAesKey(msgKeyBytes);

  const iv = randomBytes(12);
  const ciphertextBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    utf8ToBytes(plaintext)
  );

  return {
    ciphertext: bytesToBase64(new Uint8Array(ciphertextBuf)),
    iv: bytesToBase64(iv),
    senderEphKey: bytesToBase64(ephPub),
  };
}

/**
 * Decrypt incoming ciphertext using recipient's own X25519 identity private key
 * and the sender's ephemeral public key attached to the message.
 */
export async function decryptFromSender(
  ciphertextB64,
  ivB64,
  senderEphKeyB64,
  myIdentityPrivateKeyB64
) {
  const myPriv = base64ToBytes(myIdentityPrivateKeyB64);
  const ephPub = base64ToBytes(senderEphKeyB64);

  const sharedSecret = x25519.getSharedSecret(myPriv, ephPub);
  const msgKeyBytes = hkdf(sha256, sharedSecret, undefined, HKDF_INFO, 32);
  const aesKey = await importAesKey(msgKeyBytes);

  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(ivB64) },
    aesKey,
    base64ToBytes(ciphertextB64)
  );

  return bytesToUtf8(new Uint8Array(plainBuf));
}
