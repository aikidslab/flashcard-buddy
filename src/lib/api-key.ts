const SESSION_API_KEY = "FLASHCARD_BUDDY_OPENAI_API_KEY_SESSION";
const LOCAL_API_KEY = "FLASHCARD_BUDDY_OPENAI_API_KEY_LOCAL";
const STORAGE_MODE_KEY = "FLASHCARD_BUDDY_OPENAI_API_KEY_MODE";

export type ApiKeyStorageMode = "session" | "local";

function canUseStorage() {
  return typeof window !== "undefined";
}

export function getStoredApiKey(): string | null {
  if (!canUseStorage()) return null;

  return sessionStorage.getItem(SESSION_API_KEY) || localStorage.getItem(LOCAL_API_KEY);
}

export function getApiKeyStorageMode(): ApiKeyStorageMode | null {
  if (!canUseStorage()) return null;

  const mode = localStorage.getItem(STORAGE_MODE_KEY);
  return mode === "local" ? "local" : mode === "session" ? "session" : null;
}

export function saveApiKey(apiKey: string, mode: ApiKeyStorageMode = "session") {
  if (!canUseStorage()) return;

  const trimmed = apiKey.trim();
  clearApiKey();

  if (!trimmed) return;

  if (mode === "local") {
    localStorage.setItem(LOCAL_API_KEY, trimmed);
  } else {
    sessionStorage.setItem(SESSION_API_KEY, trimmed);
  }

  localStorage.setItem(STORAGE_MODE_KEY, mode);
}

export function clearApiKey() {
  if (!canUseStorage()) return;

  sessionStorage.removeItem(SESSION_API_KEY);
  localStorage.removeItem(LOCAL_API_KEY);
  localStorage.removeItem(STORAGE_MODE_KEY);
}

export function hasStoredApiKey() {
  return Boolean(getStoredApiKey());
}
