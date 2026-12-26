const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const fromNow = (ms) => new Date(Date.now() + ms);

async function main() {
    const adminHash = await bcrypt.hash('Admin123!', 10);
    const clientHash = await bcrypt.hash('Cliente123!', 10);

    const total = await prisma.$transaction(async (tx) => {
        // 1. Utilizadores e caixa: upsert cria se não existir
        await tx.user.upsert({
            where: { email: 'admin@ttc.example' },
            update: {},
            create: { name: 'Administrador', email: 'admin@ttc.example', passwordHash: adminHash, role: 'admin' }
        });
        const ana = await tx.user.upsert({
            where: { email: 'ana@ttc.example' },
            update: {},
            create: { name: 'Ana Silva', email: 'ana@ttc.example', passwordHash: clientHash, nfcTag: '04A25F1C' }
        });
        await tx.user.upsert({
            where: { email: 'rui@ttc.example' },
            update: {},
            create: { name: 'Rui Costa', email: 'rui@ttc.example', passwordHash: clientHash }
        });
        const box = await tx.box.upsert({
            where: { mqttTopic: 'caixacorreio/caixa1' },
            update: {},
            create: { name: 'Caixa 1', mqttTopic: 'caixacorreio/caixa1', weight: 850, hasParcel: true }
        });

        // 2. Apagar: primeiro os eventos, porque apontam para as reservas
        await tx.event.deleteMany();
        await tx.reservation.deleteMany();

        // 3. Três reservas da Ana: uma passada, uma a decorrer e uma futura
        const base = { userId: ana.id, boxId: box.id };
        const past = await tx.reservation.create({
            data: { ...base, code: '482915', startsAt: fromNow(-5 * DAY), endsAt: fromNow(-4 * DAY), status: 'concluida' }
        });
        const delivered = await tx.reservation.create({
            data: { ...base, code: '073164', startsAt: fromNow(-3 * HOUR), endsAt: fromNow(DAY), status: 'entregue' }
        });
        await tx.reservation.create({
            data: { ...base, code: '591038', startsAt: fromNow(3 * DAY), endsAt: fromNow(4 * DAY), status: 'agendada' }
        });

        // 4. Quatro eventos, o último sem reserva
        await tx.event.createMany({
            data: [
                { boxId: box.id, reservationId: past.id, type: 'evento', message: 'encomenda_levantada', createdAt: fromNow(-4.5 * DAY) },
                { boxId: box.id, reservationId: delivered.id, type: 'evento', message: 'reserva_iniciada', createdAt: fromNow(-3 * HOUR) },
                { boxId: box.id, reservationId: delivered.id, type: 'evento', message: 'encomenda_entregue', createdAt: fromNow(-1 * HOUR) },
                { boxId: box.id, type: 'alerta', message: 'codigo_errado', createdAt: fromNow(-2 * DAY) }
            ]
        });

        return {
            users: await tx.user.count(),
            boxes: await tx.box.count(),
            reservations: await tx.reservation.count(),
            events: await tx.event.count()
        };
    });

    console.log('Seed concluído:', total);
}

main()
    .catch((error) => { console.error(error); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
