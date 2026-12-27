const mqtt = require('mqtt');
const { prisma } = require('../db');
const { HttpError } = require('../middleware/errors');
const { handleMessage } = require('./handlers');

// caixacorreio/<caixa>/online, /estado, /evento e /alerta
const TOPICS = ['online', 'estado', 'evento', 'alerta'].map((kind) => `caixacorreio/+/${kind}`);

let client;

function connectMqtt() {
    client = mqtt.connect(process.env.MQTT_URL, {
        username: process.env.MQTT_USER,
        password: process.env.MQTT_PASSWORD,
        reconnectPeriod: 5000 // tenta voltar a ligar a cada 5 s
    });

    // Ao ligar: as caixas que estiverem online voltam a dizê-lo (mensagem retida)
    client.on('connect', async () => {
        try {
            await prisma.box.updateMany({ data: { online: false } });
            await client.subscribeAsync(TOPICS);
            console.log('[MQTT] À escuta');
        } catch (error) {
            console.error('[MQTT] Não consegui subscrever:', error.message);
        }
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
