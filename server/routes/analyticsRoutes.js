const express = require('express');
const auth = require('../middlewares/auth');
const { authorize } = require('../middlewares/rbac');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/analyticsController');
const router = express.Router();
router.get('/', auth, authorize('analytics:view'), asyncHandler(controller.overview));
module.exports = router;
