const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/paymentController');
const router = express.Router();
router.post('/', express.raw({ type: 'application/json', limit: '256kb' }), asyncHandler(controller.webhook));
module.exports = router;
