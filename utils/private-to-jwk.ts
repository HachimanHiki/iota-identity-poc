import { EdCurve, IJwkParams, Jwk, JwkOperation, JwkType, JwkUse, JwsAlgorithm } from "@iota/identity-wasm/node";
import { decodeIotaPrivateKey } from "@iota/iota-sdk/cryptography";
import { Ed25519Keypair } from "@iota/iota-sdk/keypairs/ed25519";
import { createHash } from "node:crypto";

export function encodePrivateToJwk(encodePrivateKey: string): Jwk {
  const { secretKey } = decodeIotaPrivateKey(encodePrivateKey);
  const keypair = Ed25519Keypair.fromSecretKey(secretKey);

  return keypairToJwk(keypair) 
}

/**
 * 將 Ed25519Keypair 轉換為 JWK
 * @param keypair Ed25519 密鑰對
 * @returns JSON Web Key (JWK)
 */
export function keypairToJwk(keypair: Ed25519Keypair): Jwk {
  // 從 keypair 獲取公鑰和私鑰
  const publicKey = keypair.getPublicKey().toRawBytes();
  const { secretKey } = decodeIotaPrivateKey(keypair.getSecretKey());

  // 基於公鑰計算 kid
  const hash = createHash('sha256').update(Buffer.from(publicKey)).digest();
  const kid = hash.toString('base64url');

  // 創建 JWK 物件
  const jwkOkp: IJwkParams = {
    kty: JwkType.Okp,
    use: JwkUse.Signature,
    key_ops: [JwkOperation.Sign, JwkOperation.Verify],
    alg: JwsAlgorithm.EdDSA,
    kid: kid,
    crv: EdCurve.Ed25519,
    x: Buffer.from(publicKey).toString('base64url'),
    d: Buffer.from(secretKey).toString('base64url'),
  };

  return new Jwk(jwkOkp);
}