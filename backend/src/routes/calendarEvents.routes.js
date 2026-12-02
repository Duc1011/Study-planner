'use strict';
const express  = require('express');
const multer   = require('multer');
const router   = express.Router();
const { requireAuth } = require('../middleware/auth');
const ctrl     = require('../controllers/calendarEvents.controller');

// multer: lưu trong RAM (không ghi đĩa), giới hạn 5 MB
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    headerPairs: 20,
  },
  fileFilter: (req, file, cb) => {
    const name = (file.originalname || '').toLowerCase();
    if (name.endsWith('.ics') || file.mimetype === 'text/calendar') cb(null, true);
    else {
      const err = new Error('Chỉ hỗ trợ file .ics');
      err.status = 400;
      err.code = 'INVALID_FILE_TYPE';
      cb(err);
    }
  },
});

router.use(requireAuth);

router.get('/dashboard',         ctrl.getDashboardData);
router.get('/',                  ctrl.listEvents);
router.post('/',                 ctrl.createEvent);
router.patch('/:id',             ctrl.updateEvent);
router.delete('/:id',            ctrl.deleteEvent);
router.post('/ics/preview',      upload.single('file'), ctrl.previewICS);
router.post('/ics/import',       ctrl.importICS);

module.exports = router;
