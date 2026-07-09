// Participant authentication via signed httpOnly cookies.
// Participants do NOT have Supabase auth accounts.
// All DB access for participants goes through API routes using the admin client.

import type { ParticipantClaims } from '@/types'

const COOKIE_NAME = 'riseup_participant'
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

function getSecret(): Uint8Array {
  const secret = process.env.PARTICIPANT_TOKEN_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('PARTICIPANT_TOKEN_SECRET must be at least 32 characters')
  }
  return new TextEncoder().encode(secret)
}

async function hmacSign(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    getSecret(),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data))
  return Buffer.from(sig).toString('base64url')
}

async function hmacVerify(data: string, sig: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    'raw',
    getSecret(),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  const sigBytes = Buffer.from(sig, 'base64url')
  return crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(data))
}

// Produce a sha-256 hex digest of the token for storage in participant_token_hash.
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token),
  )
  return Buffer.from(digest).toString('hex')
}

// Create a signed token string: base64url(payload).signature
export async function signParticipantToken(claims: Omit<ParticipantClaims, 'exp'>): Promise<string> {
  const payload: ParticipantClaims = { ...claims, exp: Date.now() + TOKEN_TTL_MS }
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = await hmacSign(data)
  return `${data}.${sig}`
}

// Verify token and return claims. Returns null if invalid or expired.
export async function verifyParticipantToken(token: string): Promise<ParticipantClaims | null> {
  try {
    const dotIdx = token.lastIndexOf('.')
    if (dotIdx === -1) return null
    const data = token.slice(0, dotIdx)
    const sig = token.slice(dotIdx + 1)
    const valid = await hmacVerify(data, sig)
    if (!valid) return null
    const claims = JSON.parse(Buffer.from(data, 'base64url').toString()) as ParticipantClaims
    if (claims.exp < Date.now()) return null
    return claims
  } catch {
    return null
  }
}

export { COOKIE_NAME }
