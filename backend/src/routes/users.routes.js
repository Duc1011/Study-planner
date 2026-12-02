'use strict';
const router = require('express').Router();
const ctrl   = require('../controllers/users.controller');
const { authMiddleware } = require('../middleware/auth');
const { body } = require('express-validator');
const validate = require('../middleware/validate');

router.use(authMiddleware);

router.get('/profile',  ctrl.getProfile);
router.put('/profile',  [body('fullName').optional().trim().notEmpty()], validate, ctrl.updateProfile);
router.put('/password', [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({ min: 6 }).withMessage('Mật khẩu mới tối thiểu 6 ký tự.'),
], validate, ctrl.changePassword);

const upload = require('../middleware/upload');
router.post('/me/avatar', upload.single('avatar'), ctrl.uploadAvatar);

module.exports = router;
