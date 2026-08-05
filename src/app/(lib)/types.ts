export interface Credential {
  id: string;
  name: string;
  username: string;
  password?: string;
  url?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedVault {
  salt: string;
  iv: string;
  ciphertext: string;
}
