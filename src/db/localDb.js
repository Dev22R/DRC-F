import Dexie from 'dexie';

export const localDb = new Dexie('drc_secure_chat_db');

localDb.version(1).stores({
  // Device E2EE keypairs (never leave this device unencrypted)
  keys: 'userId',
  // Cached decrypted messages so sender & receiver see history offline too
  messages: 'id, conversationId, createdAt',
  // Cached recipient public identity keys
  peerKeys: 'userId',
});
