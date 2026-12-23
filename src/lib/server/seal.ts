import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

// AES-256-GCM: nobody without the key can read a sealed value, and changing one bit of it makes it unreadable.
const ALGORITHM = 'aes-256-gcm'
const KEY_BYTES = 32
const IV_BYTES = 12
const TAG_BYTES = 16

/** `name` is authenticated with the value, so one cookie's value does not work in another. */
export function seal(name: string, value: string, key: Buffer): string {
	// A new one each time: repeating an IV with the same key would break the encryption.
	const iv = randomBytes(IV_BYTES)
	const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES }).setAAD(Buffer.from(name))
	return Buffer.concat([iv, cipher.update(value, 'utf8'), cipher.final(), cipher.getAuthTag()]).toString('base64url')
}

/** Null for anything seal() did not write with this name and key. */
export function unseal(name: string, sealed: string, key: Buffer): string | null {
	const bytes = Buffer.from(sealed, 'base64url')
	if (bytes.length < IV_BYTES + TAG_BYTES) return null
	try {
		const decipher = createDecipheriv(ALGORITHM, key, bytes.subarray(0, IV_BYTES), { authTagLength: TAG_BYTES }).setAAD(Buffer.from(name))
		decipher.setAuthTag(bytes.subarray(-TAG_BYTES))
		return decipher.update(bytes.subarray(IV_BYTES, -TAG_BYTES), undefined, 'utf8') + decipher.final('utf8')
	} catch {
		return null
	}
}

/** The error never shows the value: it ends up in the logs. */
export function parseSessionKey(secret: string | undefined): Buffer {
	const key = Buffer.from(secret ?? '', 'base64')
	// Buffer skips what is not base64, so check that it reads back the same.
	if (key.length !== KEY_BYTES || key.toString('base64') !== secret) throw new Error('SESSION_SECRET must be 32 random bytes in base64')
	return key
}
