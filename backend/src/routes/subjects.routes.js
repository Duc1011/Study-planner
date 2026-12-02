'use strict';
const router = require('express').Router();
const ctrl   = require('../controllers/subjects.controller');
const { authMiddleware } = require('../middleware/auth');
const { body } = require('express-validator');
const validate = require('../middleware/validate');

router.use(authMiddleware);
const nameRule = [body('name').trim().notEmpty().withMessage('Tên môn học không được để trống.')];

router.get('/',     ctrl.list);
router.post('/',    nameRule, validate, ctrl.create);
router.get('/:id',  ctrl.getOne);
router.put('/:id',  nameRule, validate, ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
