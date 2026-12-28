jest.mock('../src/services/emailService', () => ({
  sendWelcomeEmail: jest.fn().mockResolvedValue(undefined),
  sendEmailVerification: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  sendBookingConfirmation: jest.fn().mockResolvedValue(undefined),
  sendRefundNotification: jest.fn().mockResolvedValue(undefined),
  sendTripReminder: jest.fn().mockResolvedValue(undefined),
  sendAccountDeletionConfirmation: jest.fn().mockResolvedValue(undefined)
}));

const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const Route = require('../src/models/Route');
const Trip = require('../src/models/Trip');
const Ticket = require('../src/models/Ticket');
const AdminRoleLock = require('../src/models/AdminRoleLock');
const PaymentAttempt = require('../src/models/PaymentAttempt');

jest.setTimeout(180000);

let mongo;
let user;
let token;
let lagosRoute;
let abujaRoute;
let soonTrip;
let laterTrip;

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
}, 180000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}, 180000);

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Route.deleteMany({}), Trip.deleteMany({}), Ticket.deleteMany({}), AdminRoleLock.deleteMany({}), PaymentAttempt.deleteMany({})]);
  process.env.JWT_SECRET = 'profile-trip-test-secret';
  const password = await bcrypt.hash('CurrentPass123', 10);
  user = await User.create({ name: 'Ada Passenger', email: 'ada@example.com', password });
  token = jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET);
  lagosRoute = await Route.create({ origin: 'Lagos', destination: 'Ibadan', fare: 2500 });
  abujaRoute = await Route.create({ origin: 'Abuja', destination: 'Kaduna', fare: 1500 });
  const day = new Date(Date.UTC(2026, 9, 27, 8, 0));
  soonTrip = await Trip.create({ route: lagosRoute._id, departureTime: day, arrivalTime: new Date(day.getTime() + 2 * 60 * 60 * 1000), availableSeats: 10, totalSeats: 10 });
  laterTrip = await Trip.create({ route: abujaRoute._id, departureTime: new Date(day.getTime() + 5 * 60 * 60 * 1000), arrivalTime: new Date(day.getTime() + 7 * 60 * 60 * 1000), availableSeats: 3, totalSeats: 10 });
});

describe('Profile and trip search', () => {
  test('email verification consumes a hashed expiring token and resend replaces it', async () => {
    const rawToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    const verified = await request(app).post(`/api/auth/verify-email/${rawToken}`);
    expect(verified.status).toBe(200);
    const updated = await User.findById(user._id).select('+emailVerificationToken +emailVerificationExpires');
    expect(updated.emailVerifiedAt).toBeInstanceOf(Date);
    expect(updated.emailVerificationToken).toBeUndefined();

    updated.emailVerifiedAt = null;
    updated.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await updated.save();
    const resent = await request(app).post('/api/auth/verify-email/resend').set('Authorization', `Bearer ${token}`);
    expect(resent.status).toBe(200);
    const resentUser = await User.findById(user._id).select('+emailVerificationToken +emailVerificationExpires');
    expect(resentUser.emailVerificationToken).toMatch(/^[a-f0-9]{64}$/);
  });

  test('email verification resends are limited per signed-in user', async () => {
    user.emailVerifiedAt = null;
    await user.save();
    let response;

    for (let attempt = 0; attempt < 4; attempt += 1) {
      response = await request(app)
        .post('/api/auth/verify-email/resend')
        .set('Authorization', `Bearer ${token}`);
    }

    expect(response.status).toBe(429);
    expect(response.body).toEqual({ success: false, message: 'Too many verification emails; try again later', data: null });
  });

  test('new registration stores hashed verification token and verification unlocks booking', async () => {
    const registered = await request(app).post('/api/auth/register').send({
      name: 'New Passenger',
      email: 'new-passenger@example.com',
      password: 'NewPassword123',
      termsAccepted: true
    });
    expect(registered.status).toBe(201);

    const newUser = await User.findOne({ email: 'new-passenger@example.com' }).select('+emailVerificationToken +emailVerificationExpires');
    expect(newUser.emailVerifiedAt).toBeUndefined();
    expect(newUser.emailVerificationToken).toMatch(/^[a-f0-9]{64}$/);
    expect(newUser.emailVerificationExpires).toBeInstanceOf(Date);

    const token = jwt.sign({ id: newUser._id.toString(), role: 'passenger', authVersion: 0 }, process.env.JWT_SECRET);
    const blocked = await request(app).post('/api/tickets/createticket').set('Authorization', `Bearer ${token}`).send({ trip: soonTrip._id, quantity: 1 });
    expect(blocked.status).toBe(403);
    expect(blocked.body.message).toBe('Verify your email address before booking');

    newUser.emailVerifiedAt = new Date();
    newUser.emailVerificationToken = undefined;
    newUser.emailVerificationExpires = undefined;
    await newUser.save();

    const allowed = await request(app).post('/api/tickets/createticket').set('Authorization', `Bearer ${token}`).send({ trip: soonTrip._id, quantity: 1 });
    expect([201, 400]).toContain(allowed.status);
  });

  test('profile GET/PATCH updates only the name and current JWT continues to work', async () => {
    const before = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(before.status).toBe(200);
    expect(before.body.data.name).toBe('Ada Passenger');

    const updated = await request(app).patch('/api/auth/me').set('Authorization', `Bearer ${token}`).send({ name: 'Ada Lovelace' });
    const after = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(updated.body.data.name).toBe('Ada Lovelace');
    expect(after.status).toBe(200);
    expect(after.body.data.email).toBe('ada@example.com');
  });

  test('password change revokes old sessions and returns a fresh token', async () => {
    const wrong = await request(app).post('/api/auth/change-password').set('Authorization', `Bearer ${token}`).send({ currentPassword: 'wrong', newPassword: 'NewPassword123' });
    expect(wrong.status).toBe(400);
    const changed = await request(app).post('/api/auth/change-password').set('Authorization', `Bearer ${token}`).send({ currentPassword: 'CurrentPass123', newPassword: 'NewPassword123' });
    expect(changed.status).toBe(200);
    expect(changed.body.data.user.email).toBe(user.email);
    expect(jwt.verify(changed.body.data.token, process.env.JWT_SECRET).authVersion).toBe(1);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${changed.body.data.token}`)).status).toBe(200);
    expect((await User.findById(user._id)).authVersion).toBe(1);
    expect((await bcrypt.compare('NewPassword123', (await User.findById(user._id).select('+password')).password)).valueOf()).toBe(true);
  });

  test('password reset increments authVersion and revokes existing sessions', async () => {
    const rawResetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = crypto.createHash('sha256').update(rawResetToken).digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const reset = await request(app).post('/api/auth/reset-password').send({ token: rawResetToken, newPassword: 'ResetPassword123' });

    expect(reset.status).toBe(200);
    expect(reset.body.data).toBeNull();
    expect((await User.findById(user._id)).authVersion).toBe(1);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)).status).toBe(401);

    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'ResetPassword123' });
    expect(login.status).toBe(200);
    expect(jwt.verify(login.body.data.token, process.env.JWT_SECRET).authVersion).toBe(1);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.data.token}`)).status).toBe(200);
  });

  test('trip filters run server-side for locations, day, seats and price sort', async () => {
    const response = await request(app).get('/api/trips?origin=abuja&destination=kaduna&date=2026-10-27&minSeats=3&sort=price').set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]._id).toBe(laterTrip._id.toString());

    const byRange = await request(app).get('/api/trips?from=2026-10-27T07:00:00Z&to=2026-10-27T09:00:00Z').set('Authorization', `Bearer ${token}`);
    expect(byRange.body.data.map((trip) => trip._id)).toContain(soonTrip._id.toString());
    expect(byRange.body.data.map((trip) => trip._id)).not.toContain(laterTrip._id.toString());
  });
});
