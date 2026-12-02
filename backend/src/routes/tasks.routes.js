'use strict';
const router = require('express').Router();
const ctrl   = require('../controllers/tasks.controller');
const { authMiddleware } = require('../middleware/auth');
const { body } = require('express-validator');
const validate = require('../middleware/validate');

router.use(authMiddleware);

// Phải đặt TRƯỚC /:id để tránh conflict
router.get('/upcoming', ctrl.upcoming);
router.get('/stats',    ctrl.stats);

const titleRule = [body('title').trim().notEmpty().withMessage('Tiêu đề công việc không được để trống.')];

router.get('/',      ctrl.list);
router.post('/',     titleRule, validate, ctrl.create);
router.get('/:id',   ctrl.getOne);
router.put('/:id',   ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
