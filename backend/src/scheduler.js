const { runCycle } = require('./services/cycleService');

const ONE_MINUTE = 60 * 1000;

// Corre o ciclo das reservas ao arrancar e depois uma vez por minuto
function startScheduler() {
    const check = () => runCycle().catch((error) => console.error('[Ciclo] Verificação falhada:', error.message));
    check();
    setInterval(check, ONE_MINUTE);
}

module.exports = { startScheduler };
