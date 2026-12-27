const { HttpError } = require('./errors');

function validate(schema, property = 'body') {
    return (req, res, next) => {
        const result = schema.safeParse(req[property] ?? {});


        if (!result.success) {
            const detail = result.error.issues
                .map((issue) => [issue.path.join('.'), issue.message].filter(Boolean).join(': '))
                .join('; ');
            return next(new HttpError(400, detail));
        }

        req[property] = result.data;
        next();
    };
}

module.exports = { validate };