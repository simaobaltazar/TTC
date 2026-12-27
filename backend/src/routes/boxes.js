const { Router } = require('express');
const { auth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { idParamSchema } = require('../schemas/reservationSchemas');
const boxService = require('../services/boxService');

const router = Router();
router.use(auth);

router.get('/', async (req, res) => {
    res.json(await boxService.listBoxes());
});

router.get('/:id/busy-days', validate(idParamSchema, 'params'), async (req, res) => {
    res.json(await boxService.getBusyDays(req.params.id));
});

router.get('/:id', requireRole('admin'), validate(idParamSchema, 'params'), async (req, res) => {
    res.json(await boxService.getBox(req.params.id));
});

router.get('/:id/events', requireRole('admin'), validate(idParamSchema, 'params'), async (req, res) => {
    res.json(await boxService.getEvents(req.params.id));
});

router.post('/:id/open', validate(idParamSchema, 'params'), async (req, res) => {
    await boxService.openBox(req.user, req.params.id);
    res.status(202).json({ detail: 'Pedido de abertura enviado' });
});

module.exports = router;