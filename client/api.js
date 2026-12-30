// Pedidos à API REST. Não reutiliza nada do frontend: só usa a API documentada.

export const API_URL = process.env.API_URL || 'http://localhost:3000';

export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

let token = null;

async function request(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
        response = await fetch(`${API_URL}${path}`, {
            method,
            headers,
            body: body ? JSON.stringify(body) : undefined
        });
    } catch {
        throw new ApiError(0, `Não foi possível contactar a API em ${API_URL}. Está a correr?`);
    }

    const data = await response.json().catch(() => null);
    if (!response.ok) {
        throw new ApiError(response.status, data?.detail || `Erro ${response.status}`);
    }
    return data;
}

export async function login(email, password) {
    const data = await request('POST', '/api/auth/login', { email, password });
    token = data.token;
    return data;
}

export function getToken() {
    return token;
}

export const listReservations = () => request('GET', '/api/reservations');
export const listBoxes = () => request('GET', '/api/boxes');
export const getBusyDays = (boxId) => request('GET', `/api/boxes/${boxId}/busy-days`);
export const createReservation = (boxId, date) => request('POST', '/api/reservations', { boxId, date });
export const cancelReservation = (id) => request('POST', `/api/reservations/${id}/cancel`);
export const openBox = (boxId) => request('POST', `/api/boxes/${boxId}/open`);
