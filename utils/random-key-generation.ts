import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';

// random Keypair
export function generateRandomKeypair() {
  const keypair = new Ed25519Keypair();
  console.log('private key:', keypair.getSecretKey());
  console.log('public address:', keypair.getPublicKey().toIotaAddress());
}

// keypair1 (testnet)
export const ENCODE_PRIVATE_KEY_1 = 'iotaprivkey1qz5gv2jyp309y8vz234ajpmppt8qn57mw8wflwp7p7hxpxgz8xnr7pvzyuw';
// private key: iotaprivkey1qz5gv2jyp309y8vz234ajpmppt8qn57mw8wflwp7p7hxpxgz8xnr7pvzyuw
// public address: 0xc835e8d09adefbfe20ea3a9174fe4c3c5eaa70ec8285226614c80c6b067cac87

// keypair2 (testnet)
export const ENCODE_PRIVATE_KEY_2 = 'iotaprivkey1qz7ztqy6dyqaeucfd2h2pvfwdyppgfa3zamqa0xgdekuj034rmyuxnpymn2';
// private key: iotaprivkey1qz7ztqy6dyqaeucfd2h2pvfwdyppgfa3zamqa0xgdekuj034rmyuxnpymn2
// public address: 0x3c3efeffa72744c3530b6142c3c27f16a5310bfc715d7d22e21f459295307ec4
