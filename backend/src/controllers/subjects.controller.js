'use strict';
const svc = require('../services/subjects.service');
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

const list    = async (req, res, next) => { try { ok(res, { subjects: await svc.list(req.userId) }); } catch (e) { next(e); } };
const create  = async (req, res, next) => { try { ok(res, { subject: await svc.create(req.userId, req.body) }, 201); } catch (e) { next(e); } };
const getOne  = async (req, res, next) => { try { ok(res, { subject: await svc.getOne(req.userId, req.params.id) }); } catch (e) { next(e); } };
const update  = async (req, res, next) => { try { ok(res, { subject: await svc.update(req.userId, req.params.id, req.body) }); } catch (e) { next(e); } };
const remove  = async (req, res, next) => { try { ok(res, await svc.remove(req.userId, req.params.id)); } catch (e) { next(e); } };

module.exports = { list, create, getOne, update, remove };
