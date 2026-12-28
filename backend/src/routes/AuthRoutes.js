const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { register, login, forgotPassword, resetPassword, verifyEmail, resendEmailVerification, getMe, updateMe, changePassword, acceptCurrentTerms, exportMyData, deleteMe } = require('../controllers/AuthController');
const verifyToken = require('../middleware/verifyToken');

const router = express.Router();
const resendVerificationRateLimit = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 3,
	keyGenerator: (req) => `verification:${req.user.id}`,
	standardHeaders: true,
	legacyHeaders: false,
	handler: (req, res) => res.status(429).json({ success: false, message: 'Too many verification emails; try again later', data: null })
});
router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/verify-email/resend', verifyToken, resendVerificationRateLimit, resendEmailVerification);
router.post('/verify-email/:token', verifyEmail);
router.get('/me', verifyToken, getMe);
router.patch('/me', verifyToken, updateMe);
router.post('/me/accept-terms', verifyToken, acceptCurrentTerms);
router.post('/change-password', verifyToken, changePassword);
router.get('/me/export', verifyToken, exportMyData);
router.delete('/me', verifyToken, deleteMe);

module.exports = router;
