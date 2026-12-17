import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
} from "node:crypto";

const sha256 = (data: string | Buffer) =>
  createHash("sha256").update(data).digest();
const bytes = (value: string) => Buffer.from(value, "hex");

// Minimal ES256 virtual authenticator. Exercise real CBOR, origins, challenges,
// user-verification flags and signatures through the provider's HTTP endpoints.
export function testPasskey() {
  const { cose, privateKey } = createTestKey();
  const rawId = randomBytes(32);
  const id = rawId.toString("base64url");
  const key = { type: "public-key", id, rawId: id, clientExtensionResults: {} };
  const rp = sha256("localhost");
  return {
    id,
    register(challenge: string, origin: string) {
      const auth = Buffer.concat([
        rp,
        bytes("4500000000"),
        Buffer.alloc(16),
        bytes("0020"),
        rawId,
        cose,
      ]);
      // {fmt:"none", attStmt:{}, authData: bytes}
      const attestation = Buffer.concat([
        bytes("a363666d74646e6f6e656761747453746d74a068617574684461746158"),
        Buffer.from([auth.length]),
        auth,
      ]);
      return {
        ...key,
        response: {
          clientDataJSON: clientData(
            "webauthn.create",
            challenge,
            origin,
          ).toString("base64url"),
          attestationObject: attestation.toString("base64url"),
          transports: ["internal"],
        },
      };
    },
    authenticate(challenge: string, origin: string, counter = 1) {
      const client = clientData("webauthn.get", challenge, origin);
      const auth = Buffer.concat([rp, bytes("0500000000")]);
      auth.writeUInt32BE(counter, 33);
      const signature = sign(
        "sha256",
        Buffer.concat([auth, sha256(client)]),
        privateKey,
      );
      return {
        ...key,
        response: {
          authenticatorData: auth.toString("base64url"),
          clientDataJSON: client.toString("base64url"),
          signature: signature.toString("base64url"),
        },
      };
    },
  };
}

function createTestKey() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const { x, y } = publicKey.export({ format: "jwk" });
  const cose = Buffer.concat([
    bytes("a5010203262001215820"),
    Buffer.from(x!, "base64url"),
    bytes("225820"),
    Buffer.from(y!, "base64url"),
  ]);
  return { cose, privateKey };
}

function clientData(type: string, challenge: string, origin: string) {
  return Buffer.from(
    JSON.stringify({ type, challenge, origin, crossOrigin: false }),
  );
}
