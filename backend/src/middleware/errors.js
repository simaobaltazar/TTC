class HttpError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

function notFound(req, res, next) {
    next(new HttpError(404, `A rota ${req.method} ${req.path} não existe`));
}

function errorHandler(err, req, res, next) {
    if (res.headersSent) return next(err);

    const status = err.statusCode || 500;
    if (status === 500) console.error(err);

    res.status(status).json({
        status,
        detail: status === 500 ? 'Erro inesperado' : err.message
    });
}

module.exports = { HttpError, notFound, errorHandler };