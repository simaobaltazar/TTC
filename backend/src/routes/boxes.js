const { Router } = require('express');
const { auth } = require('../middleware/auth');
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

module.exports = router;