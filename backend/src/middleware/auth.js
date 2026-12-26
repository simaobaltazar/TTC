const jwt = require('jsonwebtoken');
const { HttpError } = require('./errors');

function auth(req, res, next) {
    const [type, token] = (req.headers.authorization || '').split(' ');
    if (type !== 'Bearer' || !token) {
        return next(new HttpError(401, 'É preciso fazer login'));
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
        req.user = { id: Number(payload.sub), role: payload.role };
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

module.exports = { auth, requireRole };