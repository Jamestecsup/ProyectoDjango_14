const STORAGE_KEY = "lab14.auth";

export function readAuth() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export function writeAuth(auth) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  } catch {
    // Private browsing or a full quota should not break the session.
  }
}

export function clearAuth() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors: the in-memory session is cleared anyway.
  }
}

export function getToken() {
  return readAuth()?.token ?? null;
}
