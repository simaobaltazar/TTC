export const MAX_DAYS_AHEAD = 30;

export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());
}

export function addDays(date, days) {
  const result = new Date(date); // meia-noite UTC
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function formatDate(date) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

export function freeDays(busyDays) {
  const first = today();
  const days = [];
  for (let i = 0; i <= MAX_DAYS_AHEAD; i++) {
    const day = addDays(first, i);
    if (!busyDays.includes(day)) days.push(day);
  }
  return days;
}

export const STATUS_LABELS = {
  agendada: "Agendada",
  ativa: "Ativa",
  entregue: "Encomenda entregue",
  concluida: "Concluída",
  expirada: "Expirada",
  cancelada: "Cancelada",
};
