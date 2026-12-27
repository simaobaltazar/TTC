const { Router } = require('express');
const { auth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { idParamSchema, createReservationSchema } = require('../schemas/reservationSchemas');
const reservationService = require('../services/reservationService');

const router = Router();
router.use(auth);

router.post('/', validate(createReservationSchema), async (req, res) => {
    res.status(201).json(await reservationService.createReservation(req.user, req.body));
});

router.get('/', async (req, res) => {
    res.json(await reservationService.listReservations(req.user));
});

router.get('/:id', validate(idParamSchema, 'params'), async (req, res) => {
    res.json(await reservationService.getReservation(req.user, req.params.id));
});

router.post('/:id/cancel', validate(idParamSchema, 'params'), async (req, res) => {
    res.json(await reservationService.cancelReservation(req.user, req.params.id));
});

module.exports = router;