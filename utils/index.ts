// Copyright 2020-2025 IOTA Stiftung
// SPDX-License-Identifier: Apache-2.0

import {
    IdentityClient,
    IdentityClientReadOnly,
    IotaDID,
    IotaDocument,
    Jwk,
    JwkMemStore,
    JwsAlgorithm,
    KeyIdMemStore,
    MethodDigest,
    MethodScope,
    OnChainIdentity,
    Storage,
    StorageSigner,
    Transaction,
    VerificationMethod,
} from "@iota/identity-wasm/node";
import { CoreClientReadOnly } from "@iota/iota-interaction-ts/node/core_client";
import { getFullnodeUrl, IotaClient, Network, NetworkId, TransactionEffects } from "@iota/iota-sdk/client";
import { getFaucetHost, requestIotaFromFaucetV0 } from "@iota/iota-sdk/faucet";
import { IotaEvent } from "@iota/iota-sdk/src/client/types/generated";
import { Transaction as SdkTransaction } from "@iota/iota-sdk/transactions";
import { encodePrivateToJwk } from "./private-to-jwk";

export const NETWORK_NAME_FAUCET: NetworkId = globalThis?.process?.env?.NETWORK_NAME_FAUCET || Network.Testnet;
export const NETWORK_URL = globalThis?.process?.env?.NETWORK_URL || getFullnodeUrl(Network.Testnet);

export const TEST_GAS_BUDGET = BigInt(50_000_000);

export function getMemstorage(): Storage {
    return new Storage(new JwkMemStore(), new KeyIdMemStore());
}

export async function createDocumentForNetwork(storage: Storage, network: string): Promise<[IotaDocument, string]> {
    // Create a new DID document with a placeholder DID.
    const unpublished = new IotaDocument(network);

    const verificationMethodFragment = await unpublished.generateMethod(
        storage,
        JwkMemStore.ed25519KeyType(),
        JwsAlgorithm.EdDSA,
        "#key-1",
        MethodScope.VerificationMethod(),
    );

    return [unpublished, verificationMethodFragment];
}

export async function requestFunds(address: string) {
    await requestIotaFromFaucetV0({
        host: getFaucetHost(NETWORK_NAME_FAUCET),
        recipient: address,
    });
}

export async function getFundedClient(storage: Storage): Promise<IdentityClient> {
    const iotaClient = new IotaClient({ url: NETWORK_URL });

    const identityClientReadOnly = await IdentityClientReadOnly.create(iotaClient);

    // generate new key
    let generate = await storage.keyStorage().generate("Ed25519", JwsAlgorithm.EdDSA);

    let publicKeyJwk = generate.jwk().toPublic();
    if (typeof publicKeyJwk === "undefined") {
        throw new Error("failed to derive public JWK from generated JWK");
    }
    let keyId = generate.keyId();

    // create signer from storage
    let signer = new StorageSigner(storage, keyId, publicKeyJwk);
    const identityClient = await IdentityClient.create(identityClientReadOnly, signer);

    await requestFunds(identityClient.senderAddress());

    const balance = await iotaClient.getBalance({ owner: identityClient.senderAddress() });
    if (balance.totalBalance === "0") {
        throw new Error("Balance is still 0");
    } else {
        console.log(`Received gas from faucet: ${balance.totalBalance} for owner ${identityClient.senderAddress()}`);
    }

    return identityClient;
}

export class SendZeroCoinTx implements Transaction<string> {
    recipient: string;

    constructor(recipient: string) {
        this.recipient = recipient;
    }

    async buildProgrammableTransaction(_client: CoreClientReadOnly): Promise<Uint8Array> {
        const ptb = new SdkTransaction();

        const recipientAddress = ptb.pure.address(this.recipient);
        const zeroCoin = ptb.moveCall({ target: "0x2::coin::zero", typeArguments: ["0x2::iota::IOTA"] });

        ptb.transferObjects([zeroCoin], recipientAddress);

        const tx_bytes = await ptb
            .build({ onlyTransactionKind: true });
        return tx_bytes.slice(1);
    }

    async apply(effects: TransactionEffects, _client: CoreClientReadOnly): Promise<string> {
        return effects.created![0].reference.objectId;
    }

    async applyWithEvents(
        effects: TransactionEffects,
        _events: IotaEvent[],
        client: CoreClientReadOnly,
    ): Promise<string> {
        return await this.apply(effects, client);
    }
}

// =======
// 以下為自己額外寫的 function
// =======

export async function getClientFromSigner(storage: Storage, encodePrivateKey: string): Promise<{identityClient: IdentityClient, storageKeyId: string}> {
    const iotaClient = new IotaClient({ url: NETWORK_URL });

    const jwk = encodePrivateToJwk(encodePrivateKey)
    const storageKeyId = await storage.keyStorage().insert(jwk);
    const publicKeyJwk = jwk.toPublic();
    if (!publicKeyJwk) {
        throw new Error('無法從給定的 Base64 密鑰生成有效的 JWK');
    }
    const signer = new StorageSigner(storage, storageKeyId, publicKeyJwk);

    const identityClientReadOnly = await IdentityClientReadOnly.create(iotaClient);
    const identityClient = await IdentityClient.create(identityClientReadOnly, signer);

    return { identityClient, storageKeyId };
}

export async function getFundedClientV2(storage: Storage, encodePrivateKey: string): Promise<{identityClient: IdentityClient, storageKeyId: string}> {
    const iotaClient = new IotaClient({ url: NETWORK_URL });

    const { identityClient, storageKeyId } = await getClientFromSigner(storage, encodePrivateKey);

    await requestFunds(identityClient.senderAddress());

    const balance = await iotaClient.getBalance({ owner: identityClient.senderAddress() });
    if (balance.totalBalance === "0") {
        throw new Error("Balance is still 0");
    } else {
        console.log(`Received gas from faucet: ${balance.totalBalance} for owner ${identityClient.senderAddress()}`);
    }

    return { identityClient, storageKeyId };
}

export async function createDocumentForNetworkWithKey(
    storage: Storage,
    network: string,
    jwk: Jwk,
    fragment: string = '#key-1'
): Promise<[IotaDocument, string]> {
    const unpublished = new IotaDocument(network);
    
    const keyId = await storage.keyStorage().insert(jwk);
    const publicKeyJwk = jwk.toPublic();
    if (typeof publicKeyJwk === 'undefined') {
        throw new Error('failed to derive public key JWK from inserted JWK');
    }

    // Create a verification method from the public JWK and insert it into the document.
    const method = VerificationMethod.newFromJwk(unpublished.id(), publicKeyJwk, fragment);
    unpublished.insertMethod(method, MethodScope.VerificationMethod());

    // Map the inserted verification method to the keyId in KeyIdMemStore so it can be used for createJws.
    const methodDigest = new MethodDigest(method);
    await storage.keyIdStorage().insertKeyId(methodDigest, keyId);

    return [unpublished, method.id().fragment()!];
}

/**
 * 獲取鏈上身份
 * @param didUrl - DID URL
 * @returns OnChainIdentity
 */
export async function getOnChainIdentity(identityClient: IdentityClient, iotaDID: IotaDID): Promise<OnChainIdentity> {
    const identity = await identityClient.getIdentity(iotaDID.tag());
    const onChainIdentity = identity.toFullFledged();
    if (!onChainIdentity) {
        throw new Error(`無法獲取鏈上身份: ${iotaDID.tag()}`);
    }
    return onChainIdentity;
}