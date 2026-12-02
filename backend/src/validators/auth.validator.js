'use strict';
const { body } = require('express-validator');

const registerRules = [
  body('email').isEmail().normalizeEmail().withMessage('Email khong hop le.'),
  body('password').isLength({ min: 6 }).withMessage('Mat khau toi thieu 6 ky tu.'),
  body('fullName').trim().notEmpty().withMessage('Ho ten khong duoc de trong.'),
  body('studentCode').optional().trim(),
];

const loginRules = [
  body('email').isEmail().normalizeEmail().withMessage('Email khong hop le.'),
  body('password').notEmpty().withMessage('Mat khau khong duoc de trong.'),
];

const forgotPasswordRules = [
  body('email').isEmail().normalizeEmail().withMessage('Email khong hop le.'),
];

const resetPasswordRules = [
  body('token').optional().trim(),
  body('email')
    .if(body('token').not().exists())
    .isEmail()
    .normalizeEmail()
    .withMessage('Email khong hop le.'),
  body('code')
    .if(body('token').not().exists())
    .matches(/^\d{6}$/)
    .withMessage('Ma xac minh phai gom 6 chu so.'),
  body('newPassword').isLength({ min: 6 }).withMessage('Mat khau moi toi thieu 6 ky tu.'),
  body('confirmPassword').notEmpty().withMessage('Vui long xac nhan mat khau moi.'),
];

module.exports = { registerRules, loginRules, forgotPasswordRules, resetPasswordRules };
