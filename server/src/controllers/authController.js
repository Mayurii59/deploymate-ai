import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError, asyncHandler } from '../utils/asyncHandler.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(userId) {
  return jwt.sign({ sub: userId }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export const register = asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (name.length < 2) {
    throw new AppError('Name must be at least 2 characters.', 400);
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw new AppError('Please enter a valid email address.', 400);
  }
  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters.', 400);
  }

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash });
  const token = signToken(user._id.toString());

  res.status(201).json({
    token,
    user: user.toSafeObject(),
    aiMode: env.aiMode,
  });
});

export const login = asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!EMAIL_PATTERN.test(email) || !password) {
    throw new AppError('Please enter both your email and password.', 400);
  }

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user._id.toString());

  res.json({
    token,
    user: user.toSafeObject(),
    aiMode: env.aiMode,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    user: req.user.toSafeObject(),
    aiMode: env.aiMode,
    aiConfigured: Boolean(env.geminiApiKey),
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (name.length < 2 || name.length > 80) {
    throw new AppError('Display name must be between 2 and 80 characters.', 400);
  }

  req.user.name = name;
  await req.user.save();

  res.json({
    user: req.user.toSafeObject(),
    aiMode: env.aiMode,
    aiConfigured: Boolean(env.geminiApiKey),
  });
});
