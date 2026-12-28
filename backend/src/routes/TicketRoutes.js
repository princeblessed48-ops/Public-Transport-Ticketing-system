const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const controller = require('../controllers/TicketController');
const verifyToken = require('../middleware/verifyToken');
const authorizeRole = require('../middleware/authorizeRole');

const router = express.Router();
const scanRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ? `staff:${req.user.id}` : ipKeyGenerator(req.ip),
  handler: (req, res) => res.status(429).json({ success: false, message: 'Too many ticket scans; try again later', data: null })
});
router.use(verifyToken);
router.post('/validate', authorizeRole('admin', 'conductor'), scanRateLimit, controller.validateTicket);
router.post('/createticket', controller.createTicket);
router.get('/my-tickets', controller.getMyTickets);
router.delete('/:id', controller.cancelTicket);
router.get('/:id', controller.getTicket);

module.exports = router;
