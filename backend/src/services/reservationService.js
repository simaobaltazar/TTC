const { randomInt } = require('node:crypto');
const { prisma } = require('../db');
const { today, addDays, toText } = require('../dates');
const { HttpError } = require('../middleware/errors');
const { notifyReservation } = require('../websocket');

const MAX_DAYS_AHEAD = 30;
const withNames = { user: { select: { name: true } }, box: { select: { name: true } } };

// O admin vê tudo; o cliente só vê as suas
function ownerFilter(user) {
    return user.role === 'admin' ? {} : { userId: user.id };
}

function toResponse(reservation, user) {
    return {
        id: reservation.id,
        date: toText(reservation.reservedOn),
        status: reservation.status,
        boxId: reservation.boxId,
        box: reservation.box.name,
        userId: reservation.userId,
        client: reservation.user.name,
        code: reservation.userId === user.id ? reservation.code : null
    };
}

async function listReservations(user) {
    const reservations = await prisma.reservation.findMany({
        where: ownerFilter(user),
        include: withNames,
        orderBy: [{ reservedOn: 'desc' }, { id: 'desc' }]
    });
    return reservations.map((reservation) => toResponse(reservation, user));
}

async function createReservation(user, { boxId, date }) {
    const first = today();
    const last = addDays(first, MAX_DAYS_AHEAD);
    if (date < first || date > last) {
        throw new HttpError(400, `O dia tem de estar entre ${first} e ${last}`);
    }

    const code = String(randomInt(1_000_000)).padStart(6, '0');

    try {
        const reservation = await prisma.reservation.create({
            data: { userId: user.id, boxId, code, reservedOn: new Date(date) },
            include: withNames
        });
        notifyReservation(reservation);
        return toResponse(reservation, user);
    } catch (error) {
        // P2002: já há uma reserva ativa para a caixa nesse dia (índice único)
        if (error.code === 'P2002') throw new HttpError(409, 'A caixa já está reservada nesse dia');
        // P2003: a caixa não existe (chave estrangeira)
        if (error.code === 'P2003') throw new HttpError(404, 'Caixa não encontrada');
        throw error;
    }
}

async function getReservation(user, id) {
    const reservation = await prisma.reservation.findFirst({
        where: { id, ...ownerFilter(user) },
        include: withNames
    });
    if (!reservation) throw new HttpError(404, 'Reserva não encontrada');
    return toResponse(reservation, user);
}

async function cancelReservation(user, id) {
    const reservation = await getReservation(user, id);
    if (reservation.status !== 'agendada') {
        throw new HttpError(409, 'Só podes cancelar uma reserva agendada');
    }

    await prisma.reservation.update({ where: { id }, data: { status: 'cancelada' } });
    notifyReservation({ ...reservation, status: 'cancelada' });
    return { ...reservation, status: 'cancelada' };
}

module.exports = { listReservations, createReservation, getReservation, cancelReservation };
