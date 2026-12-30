// Cliente independente da API TTC Correio (programa de terminal).
// Usa a API REST para consultar e alterar reservas e o WebSocket para receber avisos em tempo real.

import readline from 'node:readline/promises';
import * as api from './api.js';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

const STATUS = {
    agendada: 'Agendada',
    ativa: 'Ativa',
    entregue: 'Encomenda entregue',
    concluida: 'Concluída',
    expirada: 'Expirada',
    cancelada: 'Cancelada'
};

let socket = null;
let exiting = false;
let isAdmin = false; // o admin vê as reservas de todos, por isso mostramos o cliente

// '2027-01-01' -> '01/01/2027'
function formatDate(date) {
    const [year, month, day] = date.split('-');
    return `${day}/${month}/${year}`;
}

function today() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date());
}

function addDays(date, days) {
    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() + days);
    return result.toISOString().slice(0, 10);
}

// Mostra uma lista numerada e devolve o item escolhido (ou null)
async function choose(items, label) {
    items.forEach((item, index) => console.log(`  ${index + 1}) ${label(item)}`));
    const answer = await rl.question('Número (Enter para voltar): ');
    const item = items[Number(answer) - 1];
    return item || null;
}

// ---------- WebSocket: avisos em tempo real ----------

function connectWebSocket() {
    const wsUrl = api.API_URL.replace(/^http/, 'ws') + `/ws?token=${api.getToken()}`;
    socket = new WebSocket(wsUrl);

    socket.onopen = () => console.log('(ligado aos avisos em tempo real)');

    socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === 'reservation') {
            console.log(`\n[aviso] A reserva #${message.id} passou a: ${STATUS[message.status] || message.status}`);
        }
    };

    socket.onclose = (event) => {
        if (exiting) return;
        console.log(`\n[aviso] Ligação de tempo real terminada${event.reason ? `: ${event.reason}` : ''}.`);
    };
}

// ---------- Ações do menu ----------

async function showReservations() {
    const reservations = await api.listReservations();
    if (reservations.length === 0) return console.log('Ainda não há reservas.');

    console.log(`\n  #    Dia         Caixa      Código   ${isAdmin ? 'Cliente          ' : ''}Estado`);
    for (const r of reservations) {
        const client = isAdmin ? `${r.client.padEnd(16)} ` : '';
        console.log(`  ${String(r.id).padEnd(4)} ${formatDate(r.date)}  ${r.box.padEnd(10)} ${(r.code ?? '—').padEnd(8)} ${client}${STATUS[r.status]}`);
    }
}

async function newReservation() {
    const boxes = await api.listBoxes();
    console.log('\nCaixa:');
    const box = boxes.length === 1 ? boxes[0] : await choose(boxes, (b) => b.name);
    if (!box) return;
    if (boxes.length === 1) console.log(`  ${box.name}`);

    // Dias entre hoje e daqui a 30 dias que não estão ocupados
    const busy = await api.getBusyDays(box.id);
    const free = [];
    for (let i = 0; i <= 30; i++) {
        const day = addDays(today(), i);
        if (!busy.includes(day)) free.push(day);
    }
    if (free.length === 0) return console.log('Não há dias livres nesta caixa.');

    console.log('\nDia livre:');
    const date = await choose(free.slice(0, 10), formatDate);
    if (!date) return;

    const created = await api.createReservation(box.id, date);
    console.log(`Reserva feita para ${formatDate(created.date)}. Código para abrir a caixa: ${created.code}`);
}

async function cancelReservation() {
    const scheduled = (await api.listReservations()).filter((r) => r.status === 'agendada');
    if (scheduled.length === 0) return console.log('Não há reservas agendadas para cancelar.');

    console.log('\nQual reserva cancelar?');
    const reservation = await choose(scheduled, (r) => `${formatDate(r.date)} · ${r.box}`);
    if (!reservation) return;

    await api.cancelReservation(reservation.id);
    console.log('Reserva cancelada.');
}

async function openDoor() {
    const running = (await api.listReservations()).filter((r) => r.status === 'ativa' || r.status === 'entregue');
    if (running.length === 0) return console.log('Só pode abrir a porta com uma reserva ativa ou com encomenda entregue.');

    const reservation = running.length === 1 ? running[0] : await choose(running, (r) => `${formatDate(r.date)} · ${r.box}`);
    if (!reservation) return;

    await api.openBox(reservation.boxId);
    console.log('Pedido enviado. A porta vai abrir.');
}

// ---------- Programa ----------

async function doLogin() {
    while (true) {
        const email = await rl.question('Email: ');
        const password = await rl.question('Password: ');
        try {
            const { user } = await api.login(email.trim(), password);
            isAdmin = user.role === 'admin';
            console.log(`\nOlá, ${user.name} (${user.role}).`);
            return;
        } catch (error) {
            console.log(`Erro: ${error.status === 401 ? 'email ou password incorretos' : error.message}\n`);
            if (error.status === 0) process.exit(1); // API em baixo: não vale a pena insistir
        }
    }
}

const ACTIONS = {
    1: showReservations,
    2: newReservation,
    3: cancelReservation,
    4: openDoor
};

async function main() {
    console.log(`TTC Correio — cliente de terminal (API: ${api.API_URL})\n`);
    await doLogin();
    connectWebSocket();

    while (true) {
        console.log('\n1) Ver reservas  2) Nova reserva  3) Cancelar reserva  4) Abrir porta  0) Sair');
        const option = (await rl.question('> ')).trim();
        if (option === '0') break;

        const action = ACTIONS[option];
        if (!action) {
            console.log('Opção inválida.');
            continue;
        }

        try {
            await action();
        } catch (error) {
            console.log(`Erro: ${error.message}`);
            if (error.status === 401) {
                console.log('A sessão expirou. Faça login outra vez.');
                socket?.close();
                await doLogin();
                connectWebSocket();
            }
        }
    }

    exiting = true;
    socket?.close();
    rl.close();
}

main()
    .catch((error) => console.log(`Erro inesperado: ${error.message}`))
    .finally(() => process.exit(0)); // fecha também a ligação WebSocket
