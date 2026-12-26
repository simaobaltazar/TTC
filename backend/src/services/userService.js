const { prisma } = require('../db');

// Utilizadores com o número de reservas de cada um (para o admin)
async function listUsers() {
    const users = await prisma.user.findMany({
        select: { id: true, name: true, email: true, role: true, _count: { select: { reservations: true } } },
        orderBy: { id: 'asc' }
    });
    return users.map(({ _count, ...user }) => ({ ...user, reservations: _count.reservations }));
}

module.exports = { listUsers };
