// Small room-booking app used as the system under test. No dependencies, data is in memory.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const PORT = process.env.PORT || 3000;
const TEST_API = process.env.ENABLE_TEST_API === '1';
const OPEN = 8 * 60; // 08:00
const CLOSE = 18 * 60; // 18:00

const users = new Map(); // username -> password (demo only: never store plain text for real)
const sessions = new Map(); // token -> username
const bookings = new Map(); // id -> booking
const rooms = [
  { id: 'r1', name: 'Harbour', capacity: 4 },
  { id: 'r2', name: 'Garden', capacity: 8 },
  { id: 'r3', name: 'Summit', capacity: 12 },
];

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isText = (v) => typeof v === 'string' && v.trim() !== '';

function toMinutes(time) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!m) throw new ApiError(400, 'Time must be HH:MM');
  return Number(m[1]) * 60 + Number(m[2]);
}

function isRealDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

function requireUser(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const user = sessions.get(token);
  if (!user) throw new ApiError(401, 'Please sign in');
  return user;
}

function createBooking(user, { roomId, date, start, end, attendees }) {
  const room = rooms.find((r) => r.id === roomId);
  if (!room) throw new ApiError(400, 'Unknown room');
  if (!isRealDate(date)) throw new ApiError(400, 'Date must be a valid YYYY-MM-DD');
  if (date < new Date().toISOString().slice(0, 10)) throw new ApiError(400, 'Date is in the past');
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (to <= from) throw new ApiError(400, 'End must be after start');
  if (from < OPEN || to > CLOSE) throw new ApiError(400, 'Rooms are open 08:00 to 18:00');
  if (!Number.isInteger(attendees) || attendees < 1) throw new ApiError(400, 'Attendees must be at least 1');
  if (attendees > room.capacity) throw new ApiError(400, `Room holds ${room.capacity} people`);
  const clash = [...bookings.values()].some(
    (b) => b.roomId === roomId && b.date === date && from < toMinutes(b.end) && to > toMinutes(b.start),
  );
  if (clash) throw new ApiError(409, 'Room is already booked at that time');
  const booking = { id: randomUUID(), user, roomId, roomName: room.name, date, start, end, attendees };
  bookings.set(booking.id, booking);
  return booking;
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === 'object') return body;
  } catch {}
  throw new ApiError(400, 'Body must be JSON');
}

async function api(req, route) {
  const key = `${req.method} ${route}`;
  if (key === 'GET /api/health') return [200, { status: 'ok' }];
  if (key === 'GET /api/rooms') return [200, rooms];

  if (key === 'POST /api/users') {
    let { username, password } = await readJson(req);
    if (!isText(username)) throw new ApiError(400, 'Username is required');
    username = username.trim();
    if (!isText(password) || password.length < 8) throw new ApiError(400, 'Password needs at least 8 characters');
    if (users.has(username)) throw new ApiError(409, 'Username is taken');
    users.set(username, password);
    return [201, { username }];
  }
  if (key === 'POST /api/login') {
    let { username, password } = await readJson(req);
    if (isText(username)) username = username.trim();
    if (!isText(password) || users.get(username) !== password) throw new ApiError(401, 'Wrong username or password');
    const token = randomUUID();
    sessions.set(token, username);
    return [200, { token, username }];
  }
  if (key === 'GET /api/bookings') {
    const user = requireUser(req);
    const list = [...bookings.values()].filter((b) => b.user === user);
    list.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
    return [200, list];
  }
  if (key === 'POST /api/bookings') {
    const user = requireUser(req);
    return [201, createBooking(user, await readJson(req))];
  }
  if (req.method === 'DELETE' && route.startsWith('/api/bookings/')) {
    const user = requireUser(req);
    const booking = bookings.get(route.split('/').pop());
    if (!booking) throw new ApiError(404, 'Booking not found');
    if (booking.user !== user) throw new ApiError(403, 'You can only cancel your own bookings');
    bookings.delete(booking.id);
    return [204];
  }
  // Lets every test create its own room, so tests never compete for the same time slot.
  if (TEST_API && key === 'POST /api/test/rooms') {
    const { name, capacity } = await readJson(req);
    const room = { id: randomUUID(), name, capacity };
    rooms.push(room);
    return [201, room];
  }
  throw new ApiError(404, 'Not found');
}

const pages = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

http
  .createServer(async (req, res) => {
    const route = req.url.split('?')[0];
    if (req.method === 'GET' && pages[route]) {
      const [file, type] = pages[route];
      res.writeHead(200, { 'content-type': type });
      return res.end(fs.readFileSync(path.join(__dirname, 'public', file)));
    }
    let status, body;
    try {
      [status, body] = await api(req, route);
    } catch (e) {
      status = e.status || 500;
      body = { error: e.status ? e.message : 'Server error' };
      if (!e.status) console.error(e);
    }
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(body === undefined ? undefined : JSON.stringify(body));
  })
  .listen(PORT, () => console.log(`Room booking app: http://localhost:${PORT}`));
