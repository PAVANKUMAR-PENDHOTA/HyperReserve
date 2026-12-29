const express = require('express');
const { celebrate } = require('celebrate');
const auth = require('../middlewares/auth');
const { authorize, authorizeAny } = require('../middlewares/rbac');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/reservationController');
const validators = require('../validators/reservationValidators');

const router = express.Router();
router.use(auth);
router.post('/hold', authorize('reservation:create'), celebrate(validators.hold), asyncHandler(controller.hold));
// CUSTOMER owns confirm_own; ADMIN has all permissions, including confirm_any. Ownership is
// checked inside confirmReservation; confirm_any permits an administrator to confirm another user.
router.post('/confirm/:id', authorizeAny('reservation:confirm_own', 'reservation:confirm_any'), celebrate(validators.confirm), asyncHandler(controller.confirm));
router.post('/release/:id', authorize('reservation:release'), celebrate(validators.confirm), asyncHandler(controller.release));
router.get('/my', authorize('reservation:view_own'), asyncHandler(controller.mine));
router.get('/all', authorize('reservation:view_all'), celebrate(validators.listAll), asyncHandler(controller.all));
module.exports = router;
