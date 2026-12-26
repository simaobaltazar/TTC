const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { validate } = require('../middleware/validate');
const { auth } = require('../middleware/auth');
const { registerSchema, loginSchema } = require('../schemas/authSchemas');
const authService = require('../services/authService');

const router = Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { status: 429, detail: 'Demasiadas tentativas. Tenta mais tarde.' }
});

router.post('/register', validate(registerSchema), async (req, res) => {
    res.status(201).json(await authService.register(req.body));
});

router.post('/login', loginLimiter, validate(loginSchema), async (req, res) => {
    res.json(await authService.login(req.body));
});

router.get('/me', auth, async (req, res) => {
    res.json(await authService.getMe(req.user.id));
});

module.exports = router;