/**
 * Module mã hóa cục bộ chuẩn Web Crypto API (không phụ thuộc thư viện ngoài):
 * - Sinh khóa bằng PBKDF2 (SHA-256, 150.000 vòng lặp) + salt ngẫu nhiên 16 byte.
 * - Mã hóa / Giải mã xác thực bằng AES-256-GCM + IV ngẫu nhiên 12 byte.
 */

export const PBKDF2_ITERATIONS = 150_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export interface EncryptedEnvelope {
  encryptedData: string; // Base64 ciphertext + GCM auth tag
  iv: string; // Base64 12-byte IV
  salt: string; // Base64 16-byte Salt
}

function assertCryptoAvailable(): SubtleCrypto {
  if (
    typeof window === 'undefined' ||
    !window.crypto ||
    !window.crypto.subtle
  ) {
    throw new Error(
      'Trình duyệt hiện tại không hỗ trợ Web Crypto API (hãy mở bằng HTTPS hoặc localhost).'
    );
  }
  return window.crypto.subtle;
}

/** Mã hóa Uint8Array sang chuỗi Base64 an toàn với dữ liệu lớn (tránh tràn stack khi spread) */
export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

/** Giải mã chuỗi Base64 về Uint8Array chuẩn ArrayBuffer */
export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>
): Promise<CryptoKey> {
  const subtle = assertCryptoAvailable();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Mã hóa chuỗi văn bản UTF-8 bằng AES-256-GCM với salt & iv ngẫu nhiên mới hoàn toàn.
 */
export async function encryptText(
  plainText: string,
  password: string
): Promise<EncryptedEnvelope> {
  const subtle = assertCryptoAvailable();
  const saltBuf = new ArrayBuffer(SALT_BYTES);
  const salt = new Uint8Array(saltBuf);
  const ivBuf = new ArrayBuffer(IV_BYTES);
  const iv = new Uint8Array(ivBuf);

  window.crypto.getRandomValues(salt);
  window.crypto.getRandomValues(iv);

  const aesKey = await deriveAesKey(password, salt);
  const encoded = new TextEncoder().encode(plainText);
  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoded
  );

  return {
    encryptedData: bytesToBase64(new Uint8Array(cipherBuffer)),
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
  };
}

/**
 * Giải mã chuỗi AES-256-GCM. Ném lỗi rõ ràng nếu mật khẩu sai hoặc dữ liệu bị chỉnh sửa.
 */
export async function decryptText(
  envelope: EncryptedEnvelope,
  password: string
): Promise<string> {
  const subtle = assertCryptoAvailable();
  let salt: Uint8Array<ArrayBuffer>;
  let iv: Uint8Array<ArrayBuffer>;
  let cipherBytes: Uint8Array<ArrayBuffer>;

  try {
    salt = base64ToBytes(envelope.salt);
    iv = base64ToBytes(envelope.iv);
    cipherBytes = base64ToBytes(envelope.encryptedData);
  } catch {
    throw new Error('Dữ liệu mã hóa bị hỏng hoặc không đúng định dạng Base64.');
  }

  const aesKey = await deriveAesKey(password, salt);

  try {
    const plainBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      cipherBytes
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new Error('Mật khẩu không chính xác. Vui lòng kiểm tra lại.');
  }
}

export async function encryptJson<T>(
  data: T,
  password: string
): Promise<EncryptedEnvelope> {
  return encryptText(JSON.stringify(data), password);
}

export async function decryptJson<T>(
  envelope: EncryptedEnvelope,
  password: string
): Promise<T> {
  const jsonText = await decryptText(envelope, password);
  try {
    return JSON.parse(jsonText) as T;
  } catch {
    throw new Error('Nội dung giải mã không hợp lệ.');
  }
}
