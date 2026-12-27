const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

export const API_ORIGIN = configuredApiUrl
  ? new URL(configuredApiUrl, window.location.origin).origin
  : window.location.origin;

export function apiUrl(path) {
  return new URL(path, `${API_ORIGIN}/`).toString();
}
