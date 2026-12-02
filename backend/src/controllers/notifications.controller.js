'use strict';
const svc = require('../services/notifications.service');
const ok  = (res, data) => res.json({ success: true, data });

const list       = async (req, res, next) => { try { ok(res, { notifications: await svc.list(req.userId) }); } catch (e) { next(e); } };
const markRead   = async (req, res, next) => { try { ok(res, { notification: await svc.markRead(req.userId, req.params.id) }); } catch (e) { next(e); } };
const markAllRead = async (req, res, next) => { try { ok(res, await svc.markAllRead(req.userId)); } catch (e) { next(e); } };

module.exports = { list, markRead, markAllRead };
