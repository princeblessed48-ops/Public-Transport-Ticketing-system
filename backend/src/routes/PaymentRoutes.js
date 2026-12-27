const express = require('express');
const controller = require('../controllers/PaymentController');
const verifyToken = require('../middleware/verifyToken');

const router = express.Router();

router.get('/verify/:reference', controller.verify);
router.post('/initialize', verifyToken, controller.initialize);

module.exports = router;
