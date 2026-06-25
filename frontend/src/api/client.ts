const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api/v1";
const DEFAULT_TIMEOUT_MS = 10000;

export async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  try {
    const url = `${API_BASE}${path}`;
    const response = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
      signal: controller.signal,
      ...options,
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`API ${response.status}: ${message}`);
    }

    // Some endpoints (for example DELETE) return 204 with no body.
    if (response.status === 204) {
      return undefined as T;
    }

    const raw = await response.text();
    if (!raw) {
      return undefined as T;
    }

    return JSON.parse(raw) as T;
  } catch (err) {
    if (err instanceof Error) {
      throw new Error(`Network/API request failed for ${API_BASE}: ${err.message}`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
