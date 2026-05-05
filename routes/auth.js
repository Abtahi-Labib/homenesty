const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { generateToken, protect } = require('../middleware/auth');

// In-memory OTP store (use Redis in production)
const otpStore = new Map();

// Generate random 6-digit OTP
const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;

    // Validation
    if (!name || !email || !phone || !password) {
      return res.status(400).json({ success: false, message: 'All required fields must be filled.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    // Check if user exists
    const existingUser = await User.findOne({ email }).catch(() => null);
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already registered. Please login.' });
    }

    // Generate OTP
    const otp = generateOTP();
    otpStore.set(email, { otp, name, phone, password, role: role || 'tenant', expiry: Date.now() + 10 * 60 * 1000 });

    console.log(`📱 OTP for ${email}: ${otp}`); // In production, send via SMS/email

    res.status(200).json({
      success: true,
      message: 'OTP sent to your phone and email.',
      email,
      // In dev, return OTP so user can test
      devOtp: process.env.NODE_ENV !== 'production' ? otp : undefined
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Server error. Please try again.' });
  }
});

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    const stored = otpStore.get(email);

    if (!stored) {
      return res.status(400).json({ success: false, message: 'OTP expired or not found. Please register again.' });
    }
    if (Date.now() > stored.expiry) {
      otpStore.delete(email);
      return res.status(400).json({ success: false, message: 'OTP has expired. Please register again.' });
    }
    if (stored.otp !== otp.trim()) {
      return res.status(400).json({ success: false, message: 'Invalid OTP. Please try again.' });
    }

    // Create user in DB
    const user = await User.create({
      name: stored.name,
      email,
      phone: stored.phone,
      password: stored.password,
      role: stored.role,
      isVerified: true
    });

    otpStore.delete(email);
    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Account created successfully! Welcome to HomeNesty.',
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error('Verify OTP error:', err);
    res.status(500).json({ success: false, message: 'Server error. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please enter email and password.' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (role && user.role !== role) {
      return res.status(403).json({ success: false, message: `This account is registered as a ${user.role}, not ${role}.` });
    }

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: `Welcome back, ${user.name}!`,
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error. Please try again.' });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.status(200).json({ success: true, user: req.user });
});

// POST /api/auth/resend-otp
router.post('/resend-otp', async (req, res) => {
  const { email } = req.body;
  const stored = otpStore.get(email);
  if (!stored) {
    return res.status(400).json({ success: false, message: 'Session expired. Please register again.' });
  }
  const newOtp = generateOTP();
  stored.otp = newOtp;
  stored.expiry = Date.now() + 10 * 60 * 1000;
  otpStore.set(email, stored);
  console.log(`📱 Resent OTP for ${email}: ${newOtp}`);
  res.json({ success: true, message: 'OTP resent successfully.', devOtp: process.env.NODE_ENV !== 'production' ? newOtp : undefined });
});

module.exports = router;