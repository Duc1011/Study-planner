'use strict';
const svc = require('../services/tasks.service');
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

const list     = async (req, res, next) => { try { ok(res, { tasks: await svc.list(req.userId, req.query) }); } catch (e) { next(e); } };
const create   = async (req, res, next) => { try { ok(res, { task: await svc.create(req.userId, req.body) }, 201); } catch (e) { next(e); } };
const getOne   = async (req, res, next) => { try { ok(res, { task: await svc.getOne(req.userId, req.params.id) }); } catch (e) { next(e); } };
const update   = async (req, res, next) => { try { ok(res, { task: await svc.update(req.userId, req.params.id, req.body) }); } catch (e) { next(e); } };
const remove   = async (req, res, next) => { try { ok(res, await svc.remove(req.userId, req.params.id)); } catch (e) { next(e); } };
const upcoming = async (req, res, next) => { try { ok(res, { tasks: await svc.upcoming(req.userId) }); } catch (e) { next(e); } };
const stats    = async (req, res, next) => { try { ok(res, await svc.stats(req.userId)); } catch (e) { next(e); } };

module.exports = { list, create, getOne, update, remove, upcoming, stats };
