const { prisma } = require('../db');
const { today, toText } = require('../dates');
const { HttpError } = require('../middleware/errors');
const { sendCommand } = require('../mqtt/client');

function listBoxes() {
    return prisma.box.findMany({ select: { id: true, name: true }, orderBy: { id: 'asc' } });
}

async function getBox(id) {
    const box = await prisma.box.findUnique({ where: { id } });
    if (!box) throw new HttpError(404, 'Caixa não encontrada');
    return box;
}

// Dias a partir de hoje em que a caixa já tem uma reserva por usar
async function getBusyDays(boxId) {
    await getBox(boxId);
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

// Últimos 50 eventos da caixa, com o nome do cliente da reserva
async function getEvents(boxId) {
    await getBox(boxId);
    const events = await prisma.event.findMany({
        where: { boxId },
        include: { reservation: { select: { user: { select: { name: true } } } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 50
    });
    return events.map((event) => ({
        id: event.id,
        type: event.type,
        message: event.message,
        createdAt: event.createdAt,
        reservationId: event.reservationId,
        client: event.reservation?.user.name ?? null
    }));
}

async function openBox(user, boxId) {
    const box = await getBox(boxId);

    // O cliente só abre a caixa se tiver lá uma reserva em curso
    if (user.role !== 'admin') {
        const reservation = await prisma.reservation.findFirst({
            where: { boxId, userId: user.id, status: { in: ['ativa', 'entregue'] } }
        });
        if (!reservation) throw new HttpError(403, 'Não tens uma reserva em curso nesta caixa');
    }

    if (!box.online) throw new HttpError(503, 'A caixa está offline');
    await sendCommand(box, 'abrir_porta');
}

module.exports = { listBoxes, getBox, getBusyDays, getEvents, openBox };
