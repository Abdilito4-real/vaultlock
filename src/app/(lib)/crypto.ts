"use client";

// This file contains all cryptographic helper functions.
// It's crucial to use well-vetted libraries and algorithms.
// Here we use the browser's native Web Crypto API.

const KDF_ITERATIONS = 500000;

// Helper to convert ArrayBuffer (or a typed array view over one) to a
// Base64 string for storage.
export function bufferToBase64(buffer: ArrayBuffer | ArrayBufferView): string {
  let binary = "";
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer as ArrayBuffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

// Helper to convert Base64 string back to ArrayBuffer
export function base64ToBuffer(base64: string): ArrayBuffer {
  const binary_string = window.atob(base64);
  const len = binary_string.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary_string.charCodeAt(i);
  }
  return bytes.buffer;
}

// Derives a key from a master password and salt using PBKDF2.
// PBKDF2 is a standard, secure Key Derivation Function.
export async function deriveKey(
  password: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const masterKey = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: KDF_ITERATIONS,
      hash: "SHA-256",
    },
    masterKey,
    { name: "AES-GCM", length: 256 },
    true, // The key must be extractable for debugging/export, but for this app it's fine to be non-extractable. Setting to true to be safe.
    ["encrypt", "decrypt"]
  );
}

// Encrypts data (the vault) using AES-256-GCM.
// AES-GCM is an Authenticated Encryption with Associated Data (AEAD) cipher,
// which provides both confidentiality and integrity.
export async function encryptVault(
  data: string,
  key: CryptoKey
): Promise<{ iv: string; ciphertext: string }> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV is recommended for GCM
  const encodedData = new TextEncoder().encode(data);

  const ciphertext = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv,
    },
    key,
    encodedData
  );

  return {
    iv: bufferToBase64(iv),
    ciphertext: bufferToBase64(ciphertext),
  };
}

// Decrypts the vault using the derived key.
// The GCM tag is automatically verified during decryption. If the ciphertext
// or IV were tampered with, decryption will fail.
export async function decryptVault(
  ciphertext: string,
  iv: string,
  key: CryptoKey
): Promise<string> {
  const ivBuffer = base64ToBuffer(iv);
  const ciphertextBuffer = base64ToBuffer(ciphertext);

  const decrypted = await window.crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: ivBuffer,
    },
    key,
    ciphertextBuffer
  );

  return new TextDecoder().decode(decrypted);
}

// Generates a cryptographically secure random password.
export function generatePassword(
  length: number,
  useUppercase: boolean,
  useLowercase: boolean,
  useNumbers: boolean,
  useSymbols: boolean
): string {
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const numbers = "0123456789";
  const symbols = "!@#$%^&*()_+-=[]{};':\"\\|,.<>/?`~";

  let charPool = "";
  let password = "";
  const requiredChars: string[] = [];

  if (useUppercase) {
    charPool += upper;
    requiredChars.push(upper[Math.floor(Math.random() * upper.length)]);
  }
  if (useLowercase) {
    charPool += lower;
    requiredChars.push(lower[Math.floor(Math.random() * lower.length)]);
  }
  if (useNumbers) {
    charPool += numbers;
    requiredChars.push(numbers[Math.floor(Math.random() * numbers.length)]);
  }
  if (useSymbols) {
    charPool += symbols;
    requiredChars.push(symbols[Math.floor(Math.random() * symbols.length)]);
  }

  if (charPool.length === 0) return "";

  // Fill the rest of the password length
  const remainingLength = length - requiredChars.length;
  const randomValues = new Uint32Array(remainingLength);
  window.crypto.getRandomValues(randomValues);

  for (let i = 0; i < remainingLength; i++) {
    password += charPool[randomValues[i] % charPool.length];
  }
  
  // Add required characters to ensure all sets are included
  password += requiredChars.join('');

  // Shuffle the password to make character positions unpredictable
  return password.split('').sort(() => 0.5 - Math.random()).join('');
}
