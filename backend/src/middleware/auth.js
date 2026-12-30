const jwt = require('jsonwebtoken');
const { HttpError } = require('./errors');

// Devolve { id, role } a partir do token, ou lança um erro se for inválido/expirado.
// Também é usado pelo WebSocket.
function verifyToken(token) {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    return { id: Number(payload.sub), role: payload.role };
}

function auth(req, res, next) {
    const [type, token] = (req.headers.authorization || '').split(' ');
    if (type !== 'Bearer' || !token) {
        return next(new HttpError(401, 'É preciso fazer login'));
    }

    try {
        req.user = verifyToken(token);
        next();
    } catch {
        next(new HttpError(401, 'Token inválido ou expirado'));
    }
}

function requireRole(role) {
    return (req, res, next) => {
        if (req.user.role !== role) {
            return next(new HttpError(403, 'Não tens permissão para esta ação'));
        }
        next();
    };
}

module.exports = { auth, requireRole, verifyToken };
