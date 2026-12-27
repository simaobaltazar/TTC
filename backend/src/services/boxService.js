const { prisma } = require('../db');
const { today, toText } = require('../dates');
const { HttpError } = require('../middleware/errors');

function listBoxes() {
    return prisma.box.findMany({ select: { id: true, name: true }, orderBy: { id: 'asc' } });
}

// Dias a partir de hoje em que a caixa já tem uma reserva por usar
async function getBusyDays(boxId) {
    const box = await prisma.box.findUnique({ where: { id: boxId } });
    if (!box) throw new HttpError(404, 'Caixa não encontrada');

    const reservations = await prisma.reservation.findMany({
        where: {
            boxId,
            reservedOn: { gte: new Date(today()) },
            status: { in: ['agendada', 'ativa', 'entregue'] }
        },
        select: { reservedOn: true },
        orderBy: { reservedOn: 'asc' }
    });
    return reservations.map((reservation) => toText(reservation.reservedOn));
}

module.exports = { listBoxes, getBusyDays };
