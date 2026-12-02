'use strict';
const router   = require('express').Router();
const ctrl     = require('../controllers/auth.controller');
const { authMiddleware } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { registerRules, loginRules, forgotPasswordRules, resetPasswordRules } = require('../validators/auth.validator');

router.post('/register', registerRules, validate, ctrl.register);
router.post('/login',    loginRules,    validate, ctrl.login);
router.post('/forgot-password', forgotPasswordRules, validate, ctrl.forgotPassword);
router.post('/reset-password', resetPasswordRules, validate, ctrl.resetPassword);
router.post('/logout',   authMiddleware,          ctrl.logout);
router.get('/me',        authMiddleware,          ctrl.getMe);

module.exports = router;
