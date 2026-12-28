const request = require('supertest');
const jwt = require('jsonwebtoken');
jest.mock('../src/models/User', () => ({ findById: jest.fn() }));
const User = require('../src/models/User');
const app = require('../src/app');

describe('Resource ID validation', () => {
  const originalSecret = process.env.JWT_SECRET;
  let passengerToken;
  let adminToken;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-only-secret';
    passengerToken = jwt.sign(
      { id: '507f1f77bcf86cd799439011', role: 'passenger' },
      process.env.JWT_SECRET,
      { expiresIn: '5m' }
    );
    adminToken = jwt.sign(
      { id: '507f1f77bcf86cd799439012', role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '5m' }
    );
  });

  beforeEach(() => {
    User.findById.mockImplementation((id) => ({
      select: () => ({ lean: async () => ({ _id: id, role: id === '507f1f77bcf86cd799439012' ? 'admin' : 'passenger' }) })
    }));
  });

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  test('GET route rejects invalid route ID', async () => {
    const response = await request(app)
      .get('/api/routes/not-a-valid-id')
      .set('Authorization', `Bearer ${passengerToken}`);

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe('Invalid route ID');
  });

  test('GET trip rejects invalid trip ID', async () => {
    const response = await request(app)
      .get('/api/trips/not-a-valid-id')
      .set('Authorization', `Bearer ${passengerToken}`);

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe('Invalid trip ID');
  });

  test('GET ticket rejects invalid ticket ID', async () => {
    const response = await request(app)
      .get('/api/tickets/not-a-valid-id')
      .set('Authorization', `Bearer ${passengerToken}`);

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe('Invalid ticket ID');
  });

  test('ticket scanning has a separate authenticated staff-user limit', async () => {
    const responses = await Promise.all(Array.from({ length: 301 }, () => request(app)
      .post('/api/tickets/validate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'TKT-UNKNOWN' })));

    expect(responses.filter((response) => response.statusCode === 429)).toHaveLength(1);
    expect(responses.find((response) => response.statusCode === 429).body)
      .toEqual({ success: false, message: 'Too many ticket scans; try again later', data: null });
  }, 120000);

  test('admin ticket status rejects unsupported status before database access', async () => {
    const response = await request(app)
      .patch('/api/admin/tickets/507f1f77bcf86cd799439013/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'invalid-status' });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe('Status must be boarded, used or cancelled');
  });
});
