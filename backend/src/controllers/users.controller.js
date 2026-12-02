'use strict';
const svc = require('../services/users.service');

const getProfile    = async (req, res, next) => { try { res.json({ success: true, data: { user: await svc.getProfile(req.userId) } }); } catch (e) { next(e); } };
const updateProfile = async (req, res, next) => { try { res.json({ success: true, data: { user: await svc.updateProfile(req.userId, req.body) } }); } catch (e) { next(e); } };
const changePassword = async (req, res, next) => { try { res.json({ success: true, ...(await svc.changePassword(req.userId, req.body)) }); } catch (e) { next(e); } };
const uploadAvatar = async (req, res, next) => { try { res.json({ success: true, data: { user: await svc.uploadAvatar(req.userId, req.file) } }); } catch (e) { next(e); } };

module.exports = { getProfile, updateProfile, changePassword, uploadAvatar };
