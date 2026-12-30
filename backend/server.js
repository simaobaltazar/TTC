for (const name of ['JWT_SECRET', 'DATABASE_URL', 'MQTT_URL', 'MQTT_USER', 'MQTT_PASSWORD']) {
    if (!process.env[name]) {
        console.error(`Falta a variável ${name} no .env. Vê o .env.example.`);
        process.exit(1);
    }
}

const express = require('express');
const authRoutes = require('./src/routes/auth');
const userRoutes = require('./src/routes/users');
const { notFound, errorHandler } = require('./src/middleware/errors');
const boxRoutes = require('./src/routes/boxes');
const reservationRoutes = require('./src/routes/reservations');
const { connectMqtt } = require('./src/mqtt/client');
const { handleMessage } = require('./src/mqtt/handlers');
const { startScheduler } = require('./src/scheduler');
const { startWebSocket } = require('./src/websocket');

const app = express();
app.use(express.json({ limit: '10kb' }));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/boxes', boxRoutes);
app.use('/api/reservations', reservationRoutes);

app.use(notFound);
app.use(errorHandler);

connectMqtt(handleMessage);
startScheduler();

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => console.log(`API em http://localhost:${PORT} (WebSocket em /ws)`));
startWebSocket(server);