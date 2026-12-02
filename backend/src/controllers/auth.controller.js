'use strict';
const authService = require('../services/auth.service');

const register = async (req, res, next) => {
  try {
    const result = await authService.register(req.body);
    res.status(201).json({ success: true, data: result, message: 'Đăng ký thành công!' });
  } catch (err) { next(err); }
};

const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
};

const forgotPassword = async (req, res, next) => {
  try {
    const result = await authService.forgotPassword(req.body);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
};

const resetPassword = async (req, res, next) => {
  try {
    const result = await authService.resetPassword(req.body);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
};

const getMe = async (req, res, next) => {
  try {
    const user = await authService.getMe(req.userId);
    res.json({ success: true, data: { user } });
  } catch (err) { next(err); }
};

const logout = (_req, res) => {
  // JWT là stateless — client tự xóa token
  res.json({ success: true, message: 'Đăng xuất thành công.' });
};

module.exports = { register, login, forgotPassword, resetPassword, getMe, logout };
