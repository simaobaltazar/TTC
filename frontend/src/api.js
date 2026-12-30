import { getToken } from "./session";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(path, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError(0, "Não foi possível contactar a API. Verifique se está a correr.");
  }

  if (!response.ok) {
    let detail = `O pedido falhou com o código ${response.status}.`;
    try {
      const body = await response.json();
      if (body.detail) detail = body.detail;
    } catch {}
    throw new ApiError(response.status, detail);
  }

  if (response.status === 204) return null;
  return response.json();
}

// ---------- Auth ----------
export function login(data) {
  return request("/api/auth/login", { method: "POST", body: data });
}

export function register(data) {
  return request("/api/auth/register", { method: "POST", body: data });
}

// ---------- Utilizadores (admin) ----------
export function listUsers(signal) {
  return request("/api/users", { signal });
}

export function saveNfcTag(userId, nfcTag) {
  return request(`/api/users/${userId}/nfc-tag`, { method: "PUT", body: { nfcTag } });
}

// ---------- Caixas ----------
export function listBoxes(signal) {
  return request("/api/boxes", { signal });
}

export function getBusyDays(boxId, signal) {
  return request(`/api/boxes/${boxId}/busy-days`, { signal });
}

export function openBox(boxId) {
  return request(`/api/boxes/${boxId}/open`, { method: "POST" });
}

// ---------- Reservas ----------
export function listReservations(signal) {
  return request("/api/reservations", { signal });
}

export function createReservation(data) {
  return request("/api/reservations", { method: "POST", body: data });
}

export function cancelReservation(id) {
  return request(`/api/reservations/${id}/cancel`, { method: "POST" });
}
