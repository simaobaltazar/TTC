const { prisma } = require('../db');
const { HttpError } = require('../middleware/errors');

// Utilizadores com o número de reservas de cada um (para o admin)
async function listUsers() {
    const users = await prisma.user.findMany({
        select: { id: true, name: true, email: true, role: true, nfcTag: true, _count: { select: { reservations: true } } },
        orderBy: { id: 'asc' }
    });
    return users.map(({ _count, ...user }) => ({ ...user, reservations: _count.reservations }));
}

async function setNfcTag(id, nfcTag) {
    try {
        return await prisma.user.update({ where: { id }, data: { nfcTag } });
    } catch (error) {
        // P2002: a tag já é de outro utilizador (índice único)
        if (error.code === 'P2002') throw new HttpError(409, 'Esta tag já está associada a outro cliente');
        // P2025: o utilizador não existe
        if (error.code === 'P2025') throw new HttpError(404, 'Utilizador não encontrado');
        throw error;
    }
}

module.exports = { listUsers, setNfcTag };
