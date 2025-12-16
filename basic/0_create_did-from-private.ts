// Copyright 2020-2023 IOTA Stiftung
// SPDX-License-Identifier: Apache-2.0

import { IotaDID } from "@iota/identity-wasm/node";
import { IotaClient } from "@iota/iota-sdk/client";
import { createDocumentForNetworkWithKey, getFundedClientV2, getMemstorage, NETWORK_URL } from "../utils";
import { ENCODE_PRIVATE_KEY_2 } from "../utils/random-key-generation";
import { encodePrivateToJwk } from "../utils/private-to-jwk";

const EncodedPrivateKey = ENCODE_PRIVATE_KEY_2;

/** Demonstrate how to create a DID Document and publish it. */
export async function createIdentity(): Promise<void> {
    // create new client to connect to IOTA network
    const iotaClient = new IotaClient({ url: NETWORK_URL });
    const network = await iotaClient.getChainIdentifier();

    // create new client that offers identity related functions
    const storage = getMemstorage();
    const { identityClient } = await getFundedClientV2(storage, EncodedPrivateKey);

    // create new unpublished document
    const [unpublished] = await createDocumentForNetworkWithKey(storage, network, encodePrivateToJwk(EncodedPrivateKey));
    console.log(`Unpublished DID document: ${JSON.stringify(unpublished, null, 2)}`);
    let did: IotaDID;

    console.log("Creating new identity");
    const { output: identity } = await identityClient
        .createIdentity(unpublished)
        .finish()
        .buildAndExecute(identityClient);
    did = identity.didDocument().id();

    // check if we can resolve it via client
    const resolved = await identityClient.resolveDid(did);
    console.log(`Resolved DID document: ${JSON.stringify(resolved, null, 2)}`);
}

createIdentity()