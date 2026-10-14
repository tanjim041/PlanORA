import crypto from "crypto";

/**
 * Server-Side AES-256-GCM Token Encryption Manager
 * 
 * Security Policy:
 * 1. Cryptographic Standard: AES-256-GCM with unique 96-bit random IV per operation
 *    and 128-bit authentication tag to ensure confidentiality and integrity.
 * 2. Key Derivation: SHA-256 of a dedicated random 32-byte hexadecimal CALENDAR_ENCRYPTION_SECRET.
 * 3. Fail-Closed Design: If no encryption secret is configured in server environment,
 *    operations immediately throw an Error instead of using any hardcoded fallback.
 * 4. Secret Rotation Procedure:
 *    - Re-encrypt existing records with a controlled migration or reauthorize Calendar.
 *    - There is no automatic legacy-key fallback; Supabase keys are not encryption keys.
 * 5. Client Isolation: This module is strictly server-only. Never import in client components.
 */

function getEncryptionKey(): Buffer {
  if (typeof window !== "undefined") {
    throw new Error("Credential encryption is only available on the server.");
  }
  const secret = process.env.CALENDAR_ENCRYPTION_SECRET;

  if (!secret) {
    throw new Error(
      "Server encryption secret is not configured. Configure CALENDAR_ENCRYPTION_SECRET."
    );
  }

  if (!/^[a-fA-F0-9]{64}$/.test(secret) || new Set(secret.toLowerCase()).size < 8) {
    throw new Error("CALENDAR_ENCRYPTION_SECRET must be a randomly generated 32-byte secret encoded as 64 hexadecimal characters.");
  }
  return crypto.createHash("sha256").update(secret).digest();
}

/**
 * Encrypts sensitive credentials (such as OAuth refresh tokens) using AES-256-GCM.
 * Output format: base64(iv:authTag:ciphertext)
 */
export function encryptCredential(plainText: string): string {
  const key = getEncryptionKey();
  if (!plainText) throw new Error("Cannot encrypt an empty credential.");
  const iv = crypto.randomBytes(12); // Standard 96-bit IV for GCM
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const combined = Buffer.concat([iv, authTag, encrypted]);
  return combined.toString("base64");
}

/**
 * Decrypts sensitive credentials previously encrypted with encryptCredential.
 * Validates integrity via GCM authentication tag.
 */
export function decryptCredential(cipherTextBase64: string): string {
  const key = getEncryptionKey();
  if (!cipherTextBase64 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(cipherTextBase64)) {
    throw new Error("Invalid ciphertext encoding.");
  }
  const buffer = Buffer.from(cipherTextBase64, "base64");

  if (buffer.length < 29) {
    throw new Error("Invalid ciphertext: payload too short for AES-GCM verification.");
  }

  const iv = buffer.subarray(0, 12);
  const authTag = buffer.subarray(12, 28);
  const encrypted = buffer.subarray(28);

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}
