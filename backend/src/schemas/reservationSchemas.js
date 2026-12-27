const { z } = require('zod');

const MAX_INT = 2147483647;

const idParamSchema = z.object({
    id: z.coerce.number().int().positive().max(MAX_INT)
});

const createReservationSchema = z.object({
    boxId: z.number().int().positive().max(MAX_INT),
    date: z.string().date() // AAAA-MM-DD
}).strict();

module.exports = { idParamSchema, createReservationSchema };