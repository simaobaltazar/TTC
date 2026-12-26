const { Router } = require('express');
const { auth, requireRole } = require('../middleware/auth');
const userService = require('../services/userService');

const router = Router();

router.get('/', auth, requireRole('admin'), async (req, res) => {
    res.json(await userService.listUsers());
});

module.exports = router;
