const express = require('express');
const { celebrate } = require('celebrate');
const auth = require('../middlewares/auth');
const { authorize } = require('../middlewares/rbac');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/eventController');
const validators = require('../validators/eventValidators');

const router = express.Router();
router.use(auth);
router.get('/', authorize('event:view'), asyncHandler(controller.listEvents));
router.post('/', authorize('event:create'), celebrate(validators.create), asyncHandler(controller.createEvent));
router.get('/:id', authorize('event:view'), celebrate(validators.byId), asyncHandler(controller.getEvent));
router.get('/:id/seats', authorize('seat:view'), celebrate(validators.byId), asyncHandler(controller.getEventSeats));
router.put('/:id', authorize('event:update'), celebrate(validators.update), asyncHandler(controller.updateEvent));
router.delete('/:id', authorize('event:delete'), celebrate(validators.byId), asyncHandler(controller.deleteEvent));
module.exports = router;
