const { z } = require('zod');
const { prisma } = require('../db');
const { onBoxEvent, syncBox } = require('../services/cycleService');

const stateSchema = z.object({
    peso: z.number(),
    encomenda: z.boolean(),
    porta: z.enum(['aberta', 'trancada'])
});
const eventSchema = z.string().min(1).max(255);

async function handleMessage(topic, text) {
    const slash = topic.lastIndexOf('/');
    const mqttTopic = topic.slice(0, slash);
    const kind = topic.slice(slash + 1);

    const box = await prisma.box.findUnique({ where: { mqttTopic } });
    if (!box) return console.warn(`[MQTT] Caixa desconhecida: ${mqttTopic}`);

    if (kind === 'online') await saveOnline(box, text);
    else if (kind === 'estado') await saveState(box, text);
    else await saveEvent(box, kind, text);
}

async function saveOnline(box, text) {
    const online = text === '1';
    await prisma.box.update({ where: { id: box.id }, data: { online } });
    if (online) await syncBox(box);
}

async function saveState(box, text) {
    const state = stateSchema.parse(JSON.parse(text));
    await prisma.box.update({
        where: { id: box.id },
        data: {
            weight: state.peso,
            hasParcel: state.encomenda,
            doorOpen: state.porta === 'aberta',
            lastSeenAt: new Date()
        }
    });
}

async function saveEvent(box, type, text) {
    const message = eventSchema.parse(text);
    const reservation = await prisma.reservation.findFirst({
        where: { boxId: box.id, status: { in: ['ativa', 'entregue'] } },
        orderBy: { reservedOn: 'desc' }
    });

    await prisma.$transaction([
        prisma.event.create({
            data: { boxId: box.id, reservationId: reservation?.id, type, message }
        }),
        prisma.box.update({ where: { id: box.id }, data: { lastSeenAt: new Date() } })
    ]);

    if (type === 'evento' && reservation) await onBoxEvent(box, reservation, message);
}

module.exports = { handleMessage };