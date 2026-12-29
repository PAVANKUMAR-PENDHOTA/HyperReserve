const express = require('express');
const { celebrate } = require('celebrate');
const auth = require('../middlewares/auth');
const { authorize } = require('../middlewares/rbac');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/userController');
const validators = require('../validators/userValidators');

const router = express.Router();
router.use(auth);
router.post('/assign-role', authorize('user:manage'), celebrate(validators.assignRole), asyncHandler(controller.assignRole));
module.exports = router;
