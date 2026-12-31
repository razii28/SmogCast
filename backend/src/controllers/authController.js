import { getProfile, loginUser, registerUser, updateProfile } from '../services/authService.js';

export async function register(req, res, next) {
  try {
    const result = await registerUser(req.body || {});
    res.status(201).json({
      success: true,
      message: 'Account created successfully! Welcome to SmogCast.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const result = await loginUser(req.body || {});
    res.json({
      success: true,
      message: 'Signed in successfully.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await getProfile(req.user.user_id);
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}

export async function editProfile(req, res, next) {
  try {
    const user = await updateProfile(req.user.user_id, req.body || {});
    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user,
    });
  } catch (err) {
    next(err);
  }
}

export function logout(req, res) {
  res.json({ success: true, message: 'Logged out successfully.' });
}
