'use strict';
const svc = require('../services/admin.service');
const ok  = (res, data) => res.json({ success: true, data });

const listUsers     = async (req, res, next) => { try { ok(res, await svc.listUsers(req.query)); } catch (e) { next(e); } };
const setStatus     = async (req, res, next) => { try { ok(res, await svc.setUserStatus(req.params.id, req.body.isActive, req.userId)); } catch (e) { next(e); } };
const auditLogs     = async (req, res, next) => { try { ok(res, await svc.listAuditLogs(req.query)); } catch (e) { next(e); } };
const systemStats   = async (req, res, next) => { try { ok(res, await svc.systemStats()); } catch (e) { next(e); } };

module.exports = { listUsers, setStatus, auditLogs, systemStats };
