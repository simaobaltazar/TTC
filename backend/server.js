for (const name of ['JWT_SECRET', 'DATABASE_URL']) {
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

const app = express();
app.use(express.json({ limit: '10kb' }));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/boxes', boxRoutes);
app.use('/api/reservations', reservationRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API em http://localhost:${PORT}`));