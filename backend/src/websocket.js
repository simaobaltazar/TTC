const { WebSocketServer } = require('ws');
const { verifyToken } = require('./middleware/auth');

// O WebSocket só serve para AVISAR o browser de que algo mudou.
// Os dados continuam a ser pedidos pela API REST.

let wss;

// O browser liga-se a ws://<host>/ws?token=<JWT>
function startWebSocket(server) {
    wss = new WebSocketServer({ server, path: '/ws' });

    wss.on('connection', (socket, req) => {
        const token = new URL(req.url, 'http://localhost').searchParams.get('token');
        try {
            socket.user = verifyToken(token);
        } catch {
            socket.close(4001, 'Token inválido ou expirado');
        }
    });
}

// Avisa o dono da reserva e os admins de que a reserva mudou de estado
function notifyReservation(reservation) {
    if (!wss) return;
    const message = JSON.stringify({ type: 'reservation', id: reservation.id, status: reservation.status });

    for (const socket of wss.clients) {
        const user = socket.user;
        if (user && (user.id === reservation.userId || user.role === 'admin')) {
            socket.send(message);
        }
    }
}

module.exports = { startWebSocket, notifyReservation };
