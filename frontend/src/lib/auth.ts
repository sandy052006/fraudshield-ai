/**
 * lib/auth.ts
 * ===========
 * JWT authentication helpers (Phase 11).
 */

const TOKEN_KEY = 'fs_token'
const USER_KEY  = 'fs_user'

export interface AuthUser {
  username: string
  full_name: string
  role: string
}

export function saveAuth(token: string, user: AuthUser) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
}

export function isAuthenticated(): boolean {
  return !!getToken()
}

/** Alias for clearAuth — clears JWT and user data from localStorage. */
export function logout(): void {
  clearAuth()
}
