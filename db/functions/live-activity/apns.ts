// Laissez-passer (JWT) demandé par Apple pour chaque envoi. Apple refuse les envois (429 TooManyProviderTokenUpdates)
// quand il change plus d'une fois toutes les 20 min. Or la fonction tourne en plusieurs exemplaires, sans mémoire
// commune : chacun fabriquait le sien. Ici l'heure est arrondie et la signature déterministe (RFC 6979) : tous les
// exemplaires fabriquent exactement le même laissez-passer, qui change toutes les 40 min (Apple l'accepte 1 h).
import { p256 } from "npm:@noble/curves@1.9.7/p256";

const SLOT = 40 * 60;
const b64 = (d: Uint8Array | string) =>
  btoa(typeof d === "string" ? d : String.fromCharCode(...d)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let made = { slot: 0, jwt: "" };
export async function providerToken(p8: string, kid: string, iss: string, now = Date.now()): Promise<string> {
  const slot = Math.floor(now / 1000 / SLOT) * SLOT;
  if (made.slot === slot) return made.jwt;
  const der = Uint8Array.from(atob(p8.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const d = (await crypto.subtle.exportKey("jwk", key)).d!.replace(/-/g, "+").replace(/_/g, "/");
  const body = b64(JSON.stringify({ alg: "ES256", kid })) + "." + b64(JSON.stringify({ iss, iat: slot }));
  const sig = p256.sign(new TextEncoder().encode(body), Uint8Array.from(atob(d), (c) => c.charCodeAt(0)), { prehash: true });
  made = { slot, jwt: body + "." + b64(sig.toCompactRawBytes()) };
  return made.jwt;
}
