// As datas andam sempre como texto: 'AAAA-MM-DD'
function today() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date());
}

function addDays(date, days) {
    const result = new Date(date); // meia-noite UTC
    result.setUTCDate(result.getUTCDate() + days);
    return toText(result);
}

function toText(date) {
    return date.toISOString().slice(0, 10);
}

module.exports = { today, addDays, toText };