const { Router } = require('express');
const { auth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { idParamSchema } = require('../schemas/reservationSchemas');
const { nfcTagSchema } = require('../schemas/userSchemas');
const userService = require('../services/userService');

const router = Router();
router.use(auth, requireRole('admin'));

router.get('/', async (req, res) => {
    res.json(await userService.listUsers());
});

router.put('/:id/nfc-tag', validate(idParamSchema, 'params'), validate(nfcTagSchema), async (req, res) => {
    res.json(await userService.setNfcTag(req.params.id, req.body.nfcTag));
});

module.exports = router;
