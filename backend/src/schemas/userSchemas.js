const { z } = require('zod');

// 8 ou 14 caracteres hexadecimais (UID de 4 ou 7 bytes), sempre em maiúsculas como na caixa
const nfcTagSchema = z.object({
    nfcTag: z.string().trim().toUpperCase()
        .regex(/^([0-9A-F]{8}|[0-9A-F]{14})$/, 'A tag tem de ter 8 ou 14 caracteres (0-9 e A-F)')
}).strict();

module.exports = { nfcTagSchema };
