const { Server } = require('socket.io');
const User = require('../models/User');
const Event = require('../models/Event');
const { verifyAccessToken } = require('../utils/jwt');

function initializeSocket(httpServer, allowedOrigin) {
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigin.split(',').map((item) => item.trim()), methods: ['GET', 'POST'], credentials: true },
    transports: ['websocket', 'polling']
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('AUTH_REQUIRED'));
      const payload = verifyAccessToken(token);
      const user = await User.findById(payload.sub).select('_id isActive roles').populate('roles', 'name permissions').lean();
      if (!user || !user.isActive) return next(new Error('AUTH_INVALID'));
      socket.data.user = {
        id: String(user._id),
        permissions: [...new Set((user.roles || []).flatMap((role) => role.permissions || []))]
      };
      next();
    } catch (error) { next(new Error('AUTH_INVALID')); }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.user.id}`);
    socket.on('event:join', async (eventId, acknowledge = () => {}) => {
      try {
        if (!socket.data.user.permissions.includes('event:view')) return acknowledge({ success: false, error: 'FORBIDDEN' });
        if (!/^[a-f\d]{24}$/i.test(String(eventId))) return acknowledge({ success: false, error: 'INVALID_EVENT_ID' });
        const exists = await Event.exists({ _id: eventId });
        if (!exists) return acknowledge({ success: false, error: 'EVENT_NOT_FOUND' });
        socket.join(`event:${eventId}`);
        acknowledge({ success: true, room: `event:${eventId}` });
      } catch (error) { acknowledge({ success: false, error: 'JOIN_FAILED' }); }
    });
  });
  return io;
}

module.exports = { initializeSocket };
