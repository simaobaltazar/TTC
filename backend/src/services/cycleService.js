const { prisma } = require('../db');
const { today } = require('../dates');
const { sendCommand } = require('../mqtt/client');
const { notifyReservation } = require('../websocket');

// Ciclo de vida de uma reserva:
// agendada -> ativa (no próprio dia) -> entregue (o estafeta deixou a encomenda)
//          -> concluida (o cliente levantou-a)
// agendada/ativa de dias passados -> expirada

async function trySend(box, command) {
    try {
        await sendCommand(box, command);
    } catch (error) {
        console.error(`[Ciclo] Comando não enviado para ${box.mqttTopic}:`, error.message);
    }
}

// Muda o estado e avisa o browser do cliente (WebSocket)
async function setStatus(reservation, status) {
    await prisma.reservation.update({ where: { id: reservation.id }, data: { status } });
    notifyReservation({ ...reservation, status });
}

// Diz à caixa qual o código válido e que cartões NFC a podem abrir
function startCommand(code, nfcTag) {
    return `reserva_inicio:${JSON.stringify({ codigo: code, tags: nfcTag ? [nfcTag] : [] })}`;
}

// Reservas de dias passados que nunca chegaram a ter encomenda
async function expirePastDays() {
    const old = await prisma.reservation.findMany({
        where: { status: { in: ['agendada', 'ativa'] }, reservedOn: { lt: new Date(today()) } },
        include: { box: true }
    });
    for (const reservation of old) {
        await setStatus(reservation, 'expirada');
        if (reservation.status === 'ativa') await trySend(reservation.box, 'reserva_fim');
    }
}

// Reservas de hoje passam a ativas, se a caixa não estiver ocupada com outra
async function startToday() {
    const ready = await prisma.reservation.findMany({
        where: {
            status: 'agendada',
            reservedOn: new Date(today()),
            box: { reservations: { none: { status: { in: ['ativa', 'entregue'] } } } }
        },
        include: { box: true, user: true }
    });
    for (const reservation of ready) {
        await setStatus(reservation, 'ativa');
        await trySend(reservation.box, startCommand(reservation.code, reservation.user.nfcTag));
    }
}

async function runCycle() {
    await expirePastDays();
    await startToday();
}

// A porta foi aberta (código, NFC ou app) depois de a encomenda chegar?
async function openedAfterDelivery(reservation) {
    const delivered = await prisma.event.findFirst({
        where: { reservationId: reservation.id, message: 'encomenda_entregue' },
        orderBy: { createdAt: 'desc' }
    });
    if (!delivered) return false;

    const opening = await prisma.event.findFirst({
        where: {
            reservationId: reservation.id,
            type: 'evento',
            message: { startsWith: 'abertura:' },
            createdAt: { gt: delivered.createdAt }
        }
    });
    return opening !== null;
}

// Eventos enviados pela caixa por MQTT
async function onBoxEvent(box, reservation, message) {
    if (message === 'encomenda_entregue' && reservation.status === 'ativa') {
        await setStatus(reservation, 'entregue');
    } else if (message === 'encomenda_levantada' && reservation.status === 'entregue') {
        // Sem abertura, o peso desceu mas ninguém levantou a encomenda: fica entregue
        if (!(await openedAfterDelivery(reservation))) return;
        await setStatus(reservation, 'concluida');
        await trySend(box, 'reserva_fim');
    }
}

// Quando a caixa volta a ficar online, reenvia-lhe a reserva em curso (ou nenhuma)
async function syncBox(box) {
    const current = await prisma.reservation.findFirst({
        where: { boxId: box.id, status: { in: ['ativa', 'entregue'] } },
        orderBy: { reservedOn: 'desc' },
        include: { user: true }
    });
    await trySend(box, current ? startCommand(current.code, current.user.nfcTag) : 'reserva_fim');
}

module.exports = { runCycle, onBoxEvent, syncBox };
