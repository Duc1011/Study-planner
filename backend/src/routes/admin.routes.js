'use strict';
const router = require('express').Router();
const ctrl   = require('../controllers/admin.controller');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

router.use(authMiddleware, adminMiddleware);

router.get('/users',               ctrl.listUsers);
router.patch('/users/:id/status',  ctrl.setStatus);
router.get('/audit-logs',          ctrl.auditLogs);
router.get('/stats',               ctrl.systemStats);

module.exports = router;
