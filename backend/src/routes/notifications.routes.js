'use strict';
const router = require('express').Router();
const ctrl   = require('../controllers/notifications.controller');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);
router.get('/',                ctrl.list);
router.patch('/read-all',      ctrl.markAllRead);
router.patch('/:id/read',      ctrl.markRead);

module.exports = router;
