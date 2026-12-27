const express = require('express');
const { register, login, forgotPassword, resetPassword, verifyEmail, resendEmailVerification, getMe, updateMe, changePassword, acceptCurrentTerms, exportMyData, deleteMe } = require('../controllers/AuthController');
const verifyToken = require('../middleware/verifyToken');

const router = express.Router();
router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/verify-email/resend', verifyToken, resendEmailVerification);
router.post('/verify-email/:token', verifyEmail);
router.get('/me', verifyToken, getMe);
router.patch('/me', verifyToken, updateMe);
router.post('/me/accept-terms', verifyToken, acceptCurrentTerms);
router.post('/change-password', verifyToken, changePassword);
router.get('/me/export', verifyToken, exportMyData);
router.delete('/me', verifyToken, deleteMe);

module.exports = router;
