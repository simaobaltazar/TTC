const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../db');
const { HttpError } = require('../middleware/errors');

async function register({ name, email, password }) {
    const passwordHash = await bcrypt.hash(password, 10);

    try {
        return await prisma.user.create({ data: { name, email, passwordHash } });
    } catch (error) {
        if (error.code === 'P2002') throw new HttpError(409, 'Já existe uma conta com este email');
        throw error;
    }
}

async function login({ email, password }) {
    const user = await prisma.user.findUnique({
        where: { email },
        omit: { passwordHash: false }
    });

    // A mesma mensagem nos dois casos, para não revelar se o email existe
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        throw new HttpError(401, 'Credenciais inválidas');
    }

    const token = jwt.sign(
        { sub: String(user.id), role: user.role },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '1h' }
    );

    return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

async function getMe(id) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpError(401, 'Esta conta já não existe');
    return user;
}

module.exports = { register, login, getMe };