const Seat = require('../models/Seat');

function startSeatChangeStream(io) {
  const stream = Seat.watch([], { fullDocument: 'updateLookup' });
  stream.on('change', (change) => {
    const seat = change.fullDocument;
    if (!seat) return;
    io.to(`event:${seat.eventId}`).emit('seat:changed', {
      eventId: String(seat.eventId),
      seat: {
        id: String(seat._id), seatNumber: seat.seatNumber, section: seat.section,
        row: seat.row, column: seat.column, status: seat.status, version: seat.version,
        lockedUntil: seat.lockedUntil
      }
    });
  });
  stream.on('error', (error) => console.error('Seat Change Stream error:', error));
  return stream;
}

module.exports = { startSeatChangeStream };
