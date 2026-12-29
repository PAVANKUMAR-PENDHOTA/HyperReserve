const fs = require('fs');
const path = require('path');
const { redis } = require('../config/redis');

const reserveScript = fs.readFileSync(path.join(__dirname, '..', 'lua', 'reserve_seat.lua'), 'utf8');
const releaseScript = fs.readFileSync(path.join(__dirname, '..', 'lua', 'release_seats.lua'), 'utf8');

function seatRedisKeys(eventId, seatIds) {
  return seatIds.map((id) => `hyperreserve:seat:${eventId}:${id}`).sort();
}

async function reserveSeats({ eventId, seatIds, token, ttlSeconds }) {
  const keys = seatRedisKeys(eventId, seatIds);
  const result = await redis.eval(reserveScript, keys.length, ...keys, token, String(ttlSeconds));
  if (Number(result[0]) !== 1) {
    const conflictIndex = Number(result[1]) || 0;
    const error = new Error('One or more seats are already being held.');
    error.status = 409;
    error.title = 'Seat Unavailable';
    error.code = 'SEAT_REDIS_LOCKED';
    error.detail = conflictIndex ? `Seat lock conflict at requested seat index ${conflictIndex}.` : 'A requested seat is already locked.';
    throw error;
  }
  return keys;
}

async function releaseSeats({ eventId, seatIds, token }) {
  if (!token || !seatIds?.length) return 0;
  const keys = seatRedisKeys(eventId, seatIds);
  return Number(await redis.eval(releaseScript, keys.length, ...keys, token));
}

module.exports = { reserveSeats, releaseSeats, seatRedisKeys };
