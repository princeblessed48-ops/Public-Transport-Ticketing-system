const crypto = require('crypto');
const axios = require('axios');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

jest.mock('../src/services/emailService', () => ({
  sendBookingConfirmation: jest.fn().mockResolvedValue(undefined),
  sendRefundNotification: jest.fn().mockResolvedValue(undefined),
  sendTripReminder: jest.fn().mockResolvedValue(undefined)
}));

const app = require('../src/app');
const request = require('supertest');
const Ticket = require('../src/models/Ticket');
const Trip = require('../src/models/Trip');
const Route = require('../src/models/Route');
const User = require('../src/models/User');
const PaymentAttempt = require('../src/models/PaymentAttempt');
const TicketController = require('../src/controllers/TicketController');
const TripController = require('../src/controllers/TripController');
const PaymentService = require('../src/services/paymentService');
const QrTicketService = require('../src/services/qrTicketService');
const TripReminderService = require('../src/services/tripReminderService');
const TripCompletionService = require('../src/services/tripCompletionService');
const EmailService = require('../src/services/emailService');

jest.setTimeout(180000);

let mongo;
let passenger;
let route;
let trip;
let token;
let provider;

const makeRequest = (handler, req) => new Promise((resolve, reject) => {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { resolve({ status: this.statusCode, body }); return this; }
  };
  handler(req, res, reject);
});

const book = (quantity = 1) => makeRequest(TicketController.createTicket, {
  body: { trip: trip._id.toString(), quantity },
  user: { id: passenger._id.toString(), role: 'passenger' }
});
const validate = (code, role = 'admin') => makeRequest(TicketController.validateTicket, {
  body: { code },
  user: { id: passenger._id.toString(), role }
});

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([Ticket.deleteMany({}), Trip.deleteMany({}), Route.deleteMany({}), User.deleteMany({}), PaymentAttempt.deleteMany({})]);
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_unit_test_secret';
  process.env.JWT_SECRET = 'test-only-secret';
  process.env.QR_SIGNING_SECRET = 'separate-qr-test-secret';
  process.env.PAYSTACK_CALLBACK_URL = 'http://localhost:5173/payment/callback';
  process.env.PENDING_TICKET_MINUTES = '15';
  process.env.TRIP_REMINDER_INTERVAL_MINUTES = '60';
  passenger = await User.create({ name: 'Test Passenger', email: 'passenger@example.com', password: 'hashed-password' });
  route = await Route.create({ origin: 'Lagos', destination: 'Ibadan', fare: 2500 });
  trip = await Trip.create({ route: route._id, departureTime: new Date(Date.now() + 8 * 60 * 60 * 1000), arrivalTime: new Date(Date.now() + 10 * 60 * 60 * 1000), availableSeats: 4, totalSeats: 4 });
  token = require('jsonwebtoken').sign({ id: passenger._id.toString(), role: 'passenger' }, 'test-only-secret');
  provider = { post: jest.fn(), get: jest.fn() };
  jest.spyOn(axios, 'create').mockReturnValue(provider);
});

describe('Paystack ticket lifecycle', () => {
  test('trip pre-validation derives capacity and rejects invalid arrival times', async () => {
    const departureTime = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const validTrip = new Trip({
      route: route._id,
      departureTime,
      arrivalTime: new Date(departureTime.getTime() + 60 * 60 * 1000),
      availableSeats: 6
    });
    await validTrip.validate();
    expect(validTrip.totalSeats).toBe(6);

    const invalidTrip = new Trip({
      route: route._id,
      departureTime,
      arrivalTime: new Date(departureTime.getTime() - 60 * 1000),
      availableSeats: 6
    });
    await expect(invalidTrip.validate()).rejects.toHaveProperty('errors.arrivalTime');
  });

  test('automatically completes only scheduled trips after their arrival time', async () => {
    const arrived = await Trip.create({
      route: route._id,
      departureTime: new Date(Date.now() - 3 * 60 * 60 * 1000),
      arrivalTime: new Date(Date.now() - 60 * 60 * 1000),
      availableSeats: 4,
      totalSeats: 4,
      status: 'scheduled'
    });
    const notArrived = await Trip.create({
      route: route._id,
      departureTime: new Date(Date.now() + 60 * 60 * 1000),
      arrivalTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
      availableSeats: 4,
      totalSeats: 4,
      status: 'scheduled'
    });
    const cancelled = await Trip.create({
      route: route._id,
      departureTime: new Date(Date.now() - 3 * 60 * 60 * 1000),
      arrivalTime: new Date(Date.now() - 60 * 60 * 1000),
      availableSeats: 4,
      totalSeats: 4,
      status: 'cancelled'
    });

    expect(await TripCompletionService.runTripCompletionJob()).toBe(1);
    expect((await Trip.findById(arrived._id)).status).toBe('completed');
    expect((await Trip.findById(notArrived._id)).status).toBe('scheduled');
    expect((await Trip.findById(cancelled._id)).status).toBe('cancelled');
    expect(await TripCompletionService.runTripCompletionJob()).toBe(0);
  });

  test('expires unboarded paid tickets after the boarding window and uses boarded tickets after arrival', async () => {
    const departedTrip = await Trip.create({
      route: route._id,
      departureTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
      arrivalTime: new Date(Date.now() + 60 * 60 * 1000),
      availableSeats: 4,
      totalSeats: 4
    });
    const arrivedTrip = await Trip.create({
      route: route._id,
      departureTime: new Date(Date.now() - 3 * 60 * 60 * 1000),
      arrivalTime: new Date(Date.now() - 60 * 60 * 1000),
      availableSeats: 4,
      totalSeats: 4
    });
    const missed = await Ticket.create({ user: passenger._id, trip: departedTrip._id, bookingId: 'missed-trip', ticketReference: 'TKT-MISSED0001', amount: route.fare, status: 'active', paymentStatus: 'paid' });
    const boarded = await Ticket.create({ user: passenger._id, trip: arrivedTrip._id, bookingId: 'arrived-trip', ticketReference: 'TKT-ARRIVED001', amount: route.fare, status: 'boarded', paymentStatus: 'paid', boardedAt: new Date(Date.now() - 2 * 60 * 60 * 1000) });

    await TripCompletionService.runTripCompletionJob();

    expect((await Ticket.findById(missed._id)).status).toBe('expired');
    const completedTicket = await Ticket.findById(boarded._id);
    expect(completedTicket.status).toBe('used');
    expect(completedTicket.usedAt).toBeTruthy();
  });

  test('valid and invalid webhook signatures are distinguished', () => {
    const body = Buffer.from('{"event":"charge.success"}');
    const signature = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(body).digest('hex');

    expect(PaymentService.verifyWebhookSignature(body, signature)).toBe(true);
    expect(PaymentService.verifyWebhookSignature(body, '00')).toBe(false);
  });

  test('public webhook rejects invalid signatures and processes valid charge events before acknowledging', async () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'unknown-ref' } });
    const invalid = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-paystack-signature', 'invalid')
      .send(body);
    const signature = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(Buffer.from(body)).digest('hex');
    const valid = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-paystack-signature', signature)
      .send(body);

    expect(invalid.status).toBe(401);
    expect(invalid.body.data).toBeNull();
    expect(valid.status).toBe(200);
    expect(valid.body.success).toBe(true);
  });

  test('public webhook returns 500 when temporary processing fails', async () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'temporary-failure' } });
    const signature = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(Buffer.from(body)).digest('hex');
    const original = PaymentService.processWebhookEvent;
    PaymentService.processWebhookEvent = jest.fn().mockRejectedValue(new Error('database temporarily unavailable'));

    const response = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-paystack-signature', signature)
      .send(body);

    PaymentService.processWebhookEvent = original;
    expect(response.status).toBe(500);
    expect(response.body).toMatchObject({ success: false, message: expect.stringContaining('retry') });
  });

  test('creates all quantity tickets while atomically reserving seats', async () => {
    const response = await book(3);

    expect(response.status).toBe(201);
    expect(response.body.data.tickets).toHaveLength(3);
    expect(new Set(response.body.data.tickets.map((ticket) => ticket.bookingId))).toEqual(new Set([response.body.data.bookingId]));
    expect(await Trip.findById(trip._id).select('availableSeats').lean()).toMatchObject({ availableSeats: 1 });
  });

  test('seat-map booking requires one unique seat per ticket and reserves selected seats atomically', async () => {
    await Trip.updateOne({ _id: trip._id }, { seatLayout: { rows: 2, columns: 2 }, availableSeats: 4, totalSeats: 4 });
    const invalid = await makeRequest(TicketController.createTicket, { body: { trip: trip._id.toString(), quantity: 2, seats: ['1A'] }, user: { id: passenger._id.toString(), role: 'passenger' } });
    expect(invalid.status).toBe(400);

    const booked = await makeRequest(TicketController.createTicket, { body: { trip: trip._id.toString(), quantity: 2, seats: ['1A', '1B'] }, user: { id: passenger._id.toString(), role: 'passenger' } });
    expect(booked.status).toBe(201);
    expect(booked.body.data.tickets.map((ticket) => ticket.seatNumber).sort()).toEqual(['1A', '1B']);
    expect((await Trip.findById(trip._id)).availableSeats).toBe(2);

    const duplicate = await makeRequest(TicketController.createTicket, { body: { trip: trip._id.toString(), quantity: 1, seats: ['1A'] }, user: { id: passenger._id.toString(), role: 'passenger' } });
    expect(duplicate.status).toBe(409);
    expect((await Trip.findById(trip._id)).availableSeats).toBe(2);
  });

  test('cancelled seat-map tickets free their seat for reuse', async () => {
    await Trip.updateOne({ _id: trip._id }, { seatLayout: { rows: 1, columns: 2 }, availableSeats: 2, totalSeats: 2 });
    const booking = await makeRequest(TicketController.createTicket, { body: { trip: trip._id.toString(), quantity: 1, seats: ['1A'] }, user: { id: passenger._id.toString(), role: 'passenger' } });
    const created = booking.body.data.tickets[0];
    await Ticket.updateOne({ _id: created._id }, { status: 'active', paymentStatus: 'paid' });
    const cancelled = await require('../src/services/ticketLifecycle').cancelTicket({ ticketId: created._id.toString(), userId: passenger._id.toString(), isAdmin: true });
    expect(cancelled.status).toBe(200);

    const nextBooking = await makeRequest(TicketController.createTicket, { body: { trip: trip._id.toString(), quantity: 1, seats: ['1A'] }, user: { id: passenger._id.toString(), role: 'passenger' } });
    expect(nextBooking.status).toBe(201);
    expect(nextBooking.body.data.tickets[0].seatNumber).toBe('1A');
  });

  test('trip layout creation sets matching capacity and shrinking past a live claim is rejected', async () => {
    const created = await makeRequest(TripController.createTrip, {
      body: {
        route: route._id.toString(),
        departureTime: new Date(Date.now() + 8 * 60 * 60 * 1000),
        arrivalTime: new Date(Date.now() + 10 * 60 * 60 * 1000),
        availableSeats: 4,
        seatLayout: { rows: 2, columns: 2 }
      }
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ totalSeats: 4, availableSeats: 4, seatLayout: { rows: 2, columns: 2 } });

    const mappedTrip = created.body.data;
    await Ticket.create({ user: passenger._id, trip: mappedTrip._id, seatNumber: '2B', bookingId: crypto.randomUUID(), ticketReference: 'TST-CLAIM-0001', amount: route.fare, status: 'pending', paymentStatus: 'unpaid' });
    const rejected = await makeRequest(TripController.updateTrip, {
      params: { id: mappedTrip._id.toString() },
      body: { seatLayout: { rows: 1, columns: 1 } }
    });
    expect(rejected.status).toBe(409);
    expect((await Trip.findById(mappedTrip._id)).seatLayout).toMatchObject({ rows: 2, columns: 2 });
  });

  test('vehicle type determines capacity and returned seat map, and protects reserved seats', async () => {
    const created = await makeRequest(TripController.createTrip, {
      body: {
        route: route._id.toString(),
        departureTime: new Date(Date.now() + 8 * 60 * 60 * 1000),
        arrivalTime: new Date(Date.now() + 10 * 60 * 60 * 1000),
        vehicleType: 'sharon-16'
      }
    });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      vehicleType: 'sharon-16',
      totalSeats: 12,
      availableSeats: 12,
      seatLayout: { rows: 4, columns: 4 }
    });

    const details = await makeRequest(TripController.getTrip, {
      params: { id: created.body.data._id }
    });
    expect(details.body.data.seatMap).toMatchObject({
      label: 'Sharon minibus — custom 16-seat 4×4 layout',
      seats: expect.arrayContaining([expect.objectContaining({ number: '3-4', type: 'combined' })])
    });
    expect(details.body.data.seatMap.seats).toHaveLength(12);

    const invalidSeat = await makeRequest(TicketController.createTicket, {
      body: { trip: created.body.data._id, quantity: 1, seats: ['8'] },
      user: { id: passenger._id.toString(), role: 'passenger' }
    });
    expect(invalidSeat.status).toBe(400);

    const booking = await makeRequest(TicketController.createTicket, {
      body: { trip: created.body.data._id, quantity: 1, seats: ['3-4'] },
      user: { id: passenger._id.toString(), role: 'passenger' }
    });
    expect(booking.status).toBe(201);

    const changeLayout = await makeRequest(TripController.updateTrip, {
      params: { id: created.body.data._id },
      body: { vehicleType: 'sienna' }
    });
    expect(changeLayout.status).toBe(409);
  });

  test('concurrent bookings cannot take the last seat twice', async () => {
    await Trip.updateOne({ _id: trip._id }, { availableSeats: 1, totalSeats: 1 });
    const results = await Promise.all([book(), book()]);

    expect(results.filter((result) => result.status === 201)).toHaveLength(1);
    expect(results.filter((result) => result.status === 400)).toHaveLength(1);
    expect(await Ticket.countDocuments({ trip: trip._id, status: 'pending' })).toBe(1);
    expect((await Trip.findById(trip._id)).availableSeats).toBe(0);
  });

  test('initializes hosted checkout with server-calculated amount in kobo', async () => {
    const booking = await book(2);
    provider.post.mockResolvedValue({ data: { status: true, data: { authorization_url: 'https://checkout.paystack.test/session' } } });

    const response = await request(app)
      .post('/api/payments/initialize')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookingId: booking.body.data.bookingId });

    expect(response.status).toBe(200);
    expect(response.body.data.authorizationUrl).toContain('checkout.paystack.test');
    expect(provider.post.mock.calls[0][1]).toMatchObject({ amount: 500000, currency: 'NGN' });
  });

  test('rejects amount mismatch and keeps tickets pending', async () => {
    const booking = await book();
    provider.post.mockResolvedValue({ data: { status: true, data: { authorization_url: 'https://checkout.paystack.test/session' } } });
    const initialized = await request(app).post('/api/payments/initialize').set('Authorization', `Bearer ${token}`).send({ bookingId: booking.body.data.bookingId });
    const reference = initialized.body.data.reference;
    provider.get.mockResolvedValue({ data: { status: true, data: { status: 'success', amount: 1, currency: 'NGN', reference } } });

    const response = await request(app).get(`/api/payments/verify/${reference}`).set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect((await Ticket.findOne({ bookingId: booking.body.data.bookingId })).status).toBe('pending');
  });

  test('verifies a successful payment from the public callback using its reference', async () => {
    const booking = await book();
    provider.post.mockResolvedValue({ data: { status: true, data: { authorization_url: 'https://checkout.paystack.test/session' } } });
    const initialized = await request(app)
      .post('/api/payments/initialize')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookingId: booking.body.data.bookingId });
    const reference = initialized.body.data.reference;
    const attempt = await PaymentAttempt.findOne({ reference });
    provider.get.mockResolvedValue({
      data: { status: true, data: { reference, status: 'success', amount: attempt.amountKobo, currency: 'NGN' } }
    });

    const response = await request(app).get(`/api/payments/verify/${reference}`);

    expect(response.status).toBe(200);
    expect(response.body.data.tickets).toEqual([
      expect.objectContaining({ ticketReference: expect.any(String), status: 'active', paymentStatus: 'paid' })
    ]);
    expect(response.body.data.tickets[0]).not.toHaveProperty('user');
    expect(response.body.data.tickets[0]).not.toHaveProperty('qrToken');
  });

  test('double webhook settlement activates tickets once and remains idempotent', async () => {
    const booking = await book(2);
    provider.post.mockResolvedValue({ data: { status: true, data: { authorization_url: 'https://checkout.paystack.test/session' } } });
    const init = await PaymentService.initializePayment({ userId: passenger._id, bookingId: booking.body.data.bookingId });
    const attempt = await PaymentAttempt.findOne({ reference: init.reference });
    const event = { event: 'charge.success', data: { reference: init.reference, status: 'success', amount: attempt.amountKobo, currency: 'NGN' } };

    expect(await PaymentService.processWebhookEvent(event)).toBe(true);
    expect(await PaymentService.processWebhookEvent(event)).toBe(true);
    expect(await Ticket.countDocuments({ bookingId: booking.body.data.bookingId, status: 'active', paymentStatus: 'paid' })).toBe(2);
    expect(await PaymentAttempt.countDocuments({ reference: init.reference, status: 'paid' })).toBe(1);
    const paidTickets = await Ticket.find({ bookingId: booking.body.data.bookingId }).select('+qrToken');
    expect(paidTickets.every((ticket) => QrTicketService.verifyTicketQr(ticket.qrToken)?.ticketId === ticket._id.toString())).toBe(true);
  });

  test('reservation expiry releases seats exactly once', async () => {
    const booking = await book(2);
    await Ticket.updateMany({ bookingId: booking.body.data.bookingId }, { reservedUntil: new Date(Date.now() - 1000) });

    expect(await PaymentService.expirePendingTickets()).toBe(2);
    expect(await PaymentService.expirePendingTickets()).toBe(0);
    expect((await Trip.findById(trip._id)).availableSeats).toBe(4);
    expect(await Ticket.countDocuments({ bookingId: booking.body.data.bookingId, status: 'expired' })).toBe(2);
  });

  test('late successful payment after expiry does not activate the ticket and starts a refund', async () => {
    const booking = await book();
    provider.post.mockResolvedValueOnce({ data: { status: true, data: { authorization_url: 'https://checkout.paystack.test/session' } } })
      .mockResolvedValueOnce({ data: { status: true } });
    const init = await PaymentService.initializePayment({ userId: passenger._id, bookingId: booking.body.data.bookingId });
    const attempt = await PaymentAttempt.findOne({ reference: init.reference });
    await Ticket.updateMany({ bookingId: booking.body.data.bookingId }, { status: 'expired', reservedUntil: new Date(Date.now() - 1000) });

    const result = await PaymentService.markAttemptPaid(init.reference, {
      reference: init.reference,
      status: 'success',
      amount: attempt.amountKobo,
      currency: 'NGN'
    });
    const ticket = await Ticket.findById(booking.body.data.tickets[0]._id);

    expect(result.accepted).toBe(true);
    expect(ticket.status).toBe('expired');
    expect(ticket.paymentStatus).toBe('refund_pending');
    expect(provider.post).toHaveBeenCalledTimes(2);
  });

  test('payment reconciliation backs off after each verification attempt', async () => {
    const reference = 'RLY-RECONCILE-BACKOFF';
    await PaymentAttempt.create({
      reference,
      bookingId: 'reconcile-backoff-booking',
      user: passenger._id,
      ticketIds: [],
      amountKobo: 1000,
      nextReconciliationAt: new Date(Date.now() - 1000)
    });
    provider.get.mockResolvedValue({ data: { data: { reference, status: 'pending', amount: 1000, currency: 'NGN' } } });

    await PaymentService.reconcilePendingPaymentsAndRefunds();
    const attempt = await PaymentAttempt.findOne({ reference });
    await PaymentService.reconcilePendingPaymentsAndRefunds();

    expect(attempt.reconciliationAttempts).toBe(1);
    expect(attempt.nextReconciliationAt.getTime()).toBeGreaterThan(Date.now());
    expect(provider.get).toHaveBeenCalledTimes(1);
  });

  test('old attempts stop polling but still accept a late successful webhook', async () => {
    const booking = await book();
    provider.post.mockResolvedValueOnce({ data: { status: true, data: { authorization_url: 'https://checkout.paystack.test/session' } } })
      .mockResolvedValueOnce({ data: { status: true, data: { id: 'late-refund-id', reference: 'RLY-LATE-REFUND' } } });
    const initialized = await PaymentService.initializePayment({ userId: passenger._id, bookingId: booking.body.data.bookingId });
    const attempt = await PaymentAttempt.findOne({ reference: initialized.reference });
    const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
    await PaymentAttempt.collection.updateOne({ _id: attempt._id }, { $set: { createdAt: oldDate, nextReconciliationAt: oldDate } });
    await Ticket.updateMany({ bookingId: booking.body.data.bookingId }, { $set: { status: 'expired', reservedUntil: oldDate } });

    await PaymentService.reconcilePendingPaymentsAndRefunds();
    expect(provider.get).not.toHaveBeenCalled();

    expect(await PaymentService.processWebhookEvent({
      event: 'charge.success',
      data: { reference: initialized.reference, status: 'success', amount: attempt.amountKobo, currency: 'NGN' }
    })).toBe(true);
    expect((await PaymentAttempt.findOne({ reference: initialized.reference })).status).toBe('paid');
    expect((await Ticket.findOne({ bookingId: booking.body.data.bookingId })).paymentStatus).toBe('refund_pending');
  });

  test('signed QR contains only ticket id and reference and paid ticket validates exactly once', async () => {
    await Trip.updateOne({ _id: trip._id }, {
      departureTime: new Date(Date.now() + 10 * 60 * 1000),
      arrivalTime: new Date(Date.now() + 60 * 60 * 1000)
    });
    const ticket = await Ticket.create({
      user: passenger._id,
      trip: trip._id,
      bookingId: 'qr-booking',
      ticketReference: 'TKT-QRVALID23',
      amount: route.fare,
      status: 'active',
      paymentStatus: 'paid'
    });
    ticket.qrToken = QrTicketService.signTicketQr(ticket);
    await ticket.save();
    const payload = QrTicketService.verifyTicketQr(ticket.qrToken);

    expect(payload).toMatchObject({ ticketId: ticket._id.toString(), reference: ticket.ticketReference });
    expect(payload).not.toHaveProperty('email');
    expect(payload).not.toHaveProperty('name');

    const first = await validate(ticket.qrToken);
    const second = await validate(ticket.qrToken);
    expect(first.body.data.result).toBe('valid');
    expect(second.body.data.result).toBe('already_boarded');
    expect(second.body.data.boardedAt).toBeTruthy();
    expect(second.body.data).not.toHaveProperty('email');
    expect(second.body.data).not.toHaveProperty('user');
    expect((await Ticket.findById(ticket._id)).status).toBe('boarded');
  });

  test('typed reference reports unpaid and does not mark the reservation used', async () => {
    const booking = await book();
    const reference = booking.body.data.tickets[0].ticketReference;
    const result = await validate(reference, 'conductor');

    expect(result.body.data.result).toBe('unpaid');
    expect((await Ticket.findOne({ ticketReference: reference })).status).toBe('pending');
  });

  test('a paid ticket scanned after its boarding window expires immediately', async () => {
    await Trip.updateOne({ _id: trip._id }, {
      departureTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
      arrivalTime: new Date(Date.now() + 60 * 60 * 1000)
    });
    const ticket = await Ticket.create({ user: passenger._id, trip: trip._id, bookingId: 'late-scan', ticketReference: 'TKT-LATESCAN001', amount: route.fare, status: 'active', paymentStatus: 'paid' });

    const response = await validate(ticket.ticketReference);

    expect(response.body.data.result).toBe('expired');
    expect((await Ticket.findById(ticket._id)).status).toBe('expired');
  });

  test('validator distinguishes cancelled, expired, wrong-trip and unknown tickets', async () => {
    const makeTicket = (reference, status, paymentStatus = 'paid') => Ticket.create({
      user: passenger._id,
      trip: trip._id,
      bookingId: `scan-${reference}`,
      ticketReference: reference,
      amount: route.fare,
      status,
      paymentStatus
    });
    const cancelled = await makeTicket('TKT-CANCEL0001', 'cancelled');
    const expired = await makeTicket('TKT-EXPIRED0001', 'expired', 'unpaid');
    await Trip.updateOne({ _id: trip._id }, { departureTime: new Date(Date.now() + 5 * 60 * 60 * 1000) });

    expect((await validate(cancelled.ticketReference)).body.data.result).toBe('cancelled');
    expect((await validate(expired.ticketReference)).body.data.result).toBe('expired');
    const wrongTripTicket = await makeTicket('TKT-WINDOW00001', 'active');
    expect((await validate(wrongTripTicket.ticketReference)).body.data.result).toBe('wrong_trip');
    expect((await validate('TKT-DOESNOTEXIST')).body.data.result).toBe('not_found');
  });

  test('concurrent scans mark a paid active ticket boarded only once', async () => {
    await Trip.updateOne({ _id: trip._id }, {
      departureTime: new Date(Date.now() + 10 * 60 * 1000),
      arrivalTime: new Date(Date.now() + 60 * 60 * 1000)
    });
    const ticket = await Ticket.create({ user: passenger._id, trip: trip._id, bookingId: 'concurrent-scan', ticketReference: 'TKT-CONCURSCAN1', amount: route.fare, status: 'active', paymentStatus: 'paid' });
    const responses = await Promise.all([validate(ticket.ticketReference), validate(ticket.ticketReference)]);
    const results = responses.map((response) => response.body.data.result).sort();

    expect(results).toEqual(['already_boarded', 'valid']);
    expect(await Ticket.countDocuments({ _id: ticket._id, status: 'boarded' })).toBe(1);
  });

  test('trip reminder is claimed and emailed once per active ticket', async () => {
    const ticket = await Ticket.create({ user: passenger._id, trip: trip._id, bookingId: 'reminder-booking', ticketReference: 'TKT-REMINDER001', amount: route.fare, status: 'active', paymentStatus: 'paid' });
    const departureTime = new Date(Date.now() + 2.5 * 60 * 60 * 1000);
    await Trip.updateOne({ _id: trip._id }, { departureTime, arrivalTime: new Date(departureTime.getTime() + 60 * 60 * 1000) });

    expect(await TripReminderService.runReminderJob()).toBe(1);
    expect(await TripReminderService.runReminderJob()).toBe(0);
    expect(EmailService.sendTripReminder).toHaveBeenCalledTimes(1);
    expect((await Ticket.findById(ticket._id)).reminderSentAt).toBeTruthy();
  });

  test('passenger cannot use the staff-only validation endpoint', async () => {
    const response = await request(app)
      .post('/api/tickets/validate')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'TKT-UNKNOWN' });

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
  });

  test('ticket scanning authenticates before applying its staff-user limit', async () => {
    const unauthenticated = await request(app).post('/api/tickets/validate').send({ code: 'TKT-UNKNOWN' });
    expect(unauthenticated.status).toBe(401);
  });

  test('refund succeeds to refunded and provider failure is recorded', async () => {
    const booking = await book(2);
    provider.post.mockResolvedValue({ data: { status: true, data: { authorization_url: 'https://checkout.paystack.test/session' } } });
    const init = await PaymentService.initializePayment({ userId: passenger._id, bookingId: booking.body.data.bookingId });
    const attempt = await PaymentAttempt.findOne({ reference: init.reference });
    expect((await PaymentService.markAttemptPaid(init.reference, { reference: init.reference, status: 'success', amount: attempt.amountKobo, currency: 'NGN' })).accepted).toBe(true);
    const [paidTicket, failedTicket] = await Ticket.find({ bookingId: booking.body.data.bookingId });
    await Ticket.updateMany({ bookingId: booking.body.data.bookingId }, { status: 'cancelled' });
    provider.post.mockClear();
    provider.post.mockResolvedValueOnce({ data: { status: true } }).mockRejectedValueOnce(new Error('provider unavailable'));

    await PaymentService.refundTickets([paidTicket, failedTicket]);

    expect((await Ticket.findById(paidTicket._id)).paymentStatus).toBe('refund_pending');
    expect((await Ticket.findById(failedTicket._id)).paymentStatus).toBe('refund_failed');
    expect(provider.post.mock.calls[0][1].reference).toMatch(/^RLY-[a-f0-9]{32}$/);
    expect((await Ticket.findById(paidTicket._id)).refundReference).toBe(provider.post.mock.calls[0][1].reference);
  });

  test('refund processed and failed webhooks close pending refunds idempotently', async () => {
    const ticket = await Ticket.create({
      user: passenger._id,
      trip: trip._id,
      bookingId: 'refund-webhook-booking',
      ticketReference: 'TKT-REFUNDHOOK01',
      amount: route.fare,
      status: 'cancelled',
      paymentStatus: 'refund_pending',
      refundReference: 'refund-123',
      refundProviderId: 'refund-123'
    });

    const payload = { refund_reference: 'refund-123', transaction_reference: 'RLY-PAYMENT-REFERENCE', amount: route.fare * 100, currency: 'NGN' };
    expect(await PaymentService.processWebhookEvent({ event: 'refund.processed', data: payload })).toBe(true);
    expect((await Ticket.findById(ticket._id)).paymentStatus).toBe('refunded');
    expect((await Ticket.findById(ticket._id)).refundedAt).toBeTruthy();
    expect(await PaymentService.processWebhookEvent({ event: 'refund.processed', data: payload })).toBe(false);

    await Ticket.updateOne({ _id: ticket._id }, { $set: { paymentStatus: 'refund_pending', refundedAt: undefined } });
    expect(await PaymentService.processWebhookEvent({ event: 'refund.failed', data: payload })).toBe(true);
    expect((await Ticket.findById(ticket._id)).paymentStatus).toBe('refund_failed');
  });

  test('one refund webhook updates only the ticket with its Paystack refund reference', async () => {
    const tickets = await Ticket.create([
      { user: passenger._id, trip: trip._id, bookingId: 'partial-refund-booking', ticketReference: 'TKT-PARTIALREF01', amount: route.fare, status: 'cancelled', paymentStatus: 'refund_pending', refundReference: 'refund-first' },
      { user: passenger._id, trip: trip._id, bookingId: 'partial-refund-booking', ticketReference: 'TKT-PARTIALREF02', amount: route.fare, status: 'cancelled', paymentStatus: 'refund_pending', refundReference: 'refund-second' }
    ]);

    expect(await PaymentService.processWebhookEvent({
      event: 'refund.processed',
      data: { refund_reference: 'refund-first', transaction_reference: 'RLY-BOOKING-PAYMENT', amount: route.fare * 100, currency: 'NGN' }
    })).toBe(true);
    expect((await Ticket.findById(tickets[0]._id)).paymentStatus).toBe('refunded');
    expect((await Ticket.findById(tickets[1]._id)).paymentStatus).toBe('refund_pending');
  });

  test('ambiguous transaction-reference refund events do not change multiple tickets', async () => {
    const tickets = await Ticket.create([
      { user: passenger._id, trip: trip._id, bookingId: 'ambiguous-refund-booking', ticketReference: 'TKT-AMBIGREF001', amount: route.fare, status: 'cancelled', paymentStatus: 'refund_pending' },
      { user: passenger._id, trip: trip._id, bookingId: 'ambiguous-refund-booking', ticketReference: 'TKT-AMBIGREF002', amount: route.fare, status: 'cancelled', paymentStatus: 'refund_pending' }
    ]);
    await PaymentAttempt.create({
      reference: 'RLY-AMBIGUOUS-PAYMENT',
      bookingId: 'ambiguous-refund-booking',
      user: passenger._id,
      ticketIds: tickets.map((ticket) => ticket._id),
      amountKobo: route.fare * tickets.length * 100
    });

    expect(await PaymentService.processWebhookEvent({
      event: 'refund.processed',
      data: { transaction_reference: 'RLY-AMBIGUOUS-PAYMENT', amount: route.fare * 100, currency: 'NGN' }
    })).toBe(false);
    expect(await Ticket.countDocuments({ _id: { $in: tickets.map((ticket) => ticket._id) }, paymentStatus: 'refund_pending' })).toBe(2);
  });

  test('pending refund reconciliation uses the provider status', async () => {
    const ticket = await Ticket.create({
      user: passenger._id,
      trip: trip._id,
      bookingId: 'refund-reconcile-booking',
      ticketReference: 'TKT-REFUNDRECON01',
      amount: route.fare,
      status: 'cancelled',
      paymentStatus: 'refund_pending',
      refundProviderId: 'refund-reconcile-123'
    });
    provider.get.mockResolvedValue({ data: { status: true, data: { status: 'processed' } } });

    await PaymentService.reconcilePendingPaymentsAndRefunds();

    expect((await Ticket.findById(ticket._id)).paymentStatus).toBe('refunded');
  });

  test('legacy payment endpoints are removed and return the standard not-found envelope', async () => {
    const responses = await Promise.all([
      request(app).post('/api/payments/legacy/initialize').send({ tripId: trip._id.toString() }),
      request(app).get('/api/payments/legacy/verify/legacy-reference'),
      request(app).get('/api/payments/legacy/payment-id'),
      request(app).post('/api/payments/legacy/webhook').send({ event: 'charge.success' })
    ]);

    for (const response of responses) {
      expect(response.status).toBe(404);
      expect(response.body).toEqual({ success: false, message: 'Endpoint not found', data: null });
    }
  });
});
