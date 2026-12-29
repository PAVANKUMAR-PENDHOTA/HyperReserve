const express = require('express');
const { celebrate } = require('celebrate');
const asyncHandler = require('../utils/asyncHandler');
const auth = require('../middlewares/auth');
const controller = require('../controllers/authController');
const validators = require('../validators/authValidators');

const router = express.Router();
router.post('/register', celebrate(validators.register), asyncHandler(controller.register));
router.post('/login', celebrate(validators.login), asyncHandler(controller.login));
router.get('/me', auth, asyncHandler(controller.me));
module.exports = router;
