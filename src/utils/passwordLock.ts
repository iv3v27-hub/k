export interface StoredPasswordLock {
  salt: string;
  hash: string;
  updatedAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSaltHex(lengthBytes = 16): string {
  const arr = new Uint8Array(lengthBytes);
  globalThis.crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

export async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export async function createPasswordRecord(password: string): Promise<StoredPasswordLock> {
  const trimmed = password.trim();
  if (trimmed.length < 4) {
    throw new Error('يجب أن تتكون كلمة السر من 4 أحرف أو أرقام على الأقل.');
  }
  const salt = generateSaltHex();
  const hash = await hashPasswordWithSalt(trimmed, salt);
  return {
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
}

export async function verifyPasswordRecord(
  password: string,
  record: StoredPasswordLock | null
): Promise<boolean> {
  if (!record || !record.salt || !record.hash) return false;
  const candidate = await hashPasswordWithSalt(password.trim(), record.salt);
  if (candidate.length !== record.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ record.hash.charCodeAt(i);
  }
  return diff === 0;
}
