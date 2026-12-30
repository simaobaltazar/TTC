const mqtt = require('mqtt');
const { prisma } = require('../db');
const { HttpError } = require('../middleware/errors');

const TOPICS = ['online', 'estado', 'evento', 'alerta'].map((kind) => `caixacorreio/+/${kind}`);

let client;

function markAllOffline() {
    return prisma.box.updateMany({ where: { online: true }, data: { online: false } });
}

function connectMqtt(handleMessage) {
    client = mqtt.connect(process.env.MQTT_URL, {
        username: process.env.MQTT_USER,
        password: process.env.MQTT_PASSWORD,
        reconnectPeriod: 5000 
    });

    client.on('connect', async () => {
        try {
            await markAllOffline();
            await client.subscribeAsync(TOPICS);
            console.log('[MQTT] À escuta');
        } catch (error) {
            console.error('[MQTT] Não consegui subscrever:', error.message);
        }
    });

    // Sem ligação ao broker não sabemos o estado das caixas
    client.on('close', () => {
        markAllOffline().catch((error) => console.error('[MQTT] Erro ao marcar offline:', error.message));
    });

    client.on('message', (topic, payload) => {
        handleMessage(topic, payload.toString())
            .catch((error) => console.error(`[MQTT] Mensagem ignorada em ${topic}:`, error.message));
    });

    client.on('error', (error) => console.error('[MQTT] Erro:', error.message));
}

async function sendCommand(box, command) {
    if (!client?.connected) throw new HttpError(503, 'Sem ligação ao servidor MQTT');
    await client.publishAsync(`${box.mqttTopic}/cmd`, command);
}

module.exports = { connectMqtt, sendCommand };
