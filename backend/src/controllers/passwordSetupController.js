import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import pool from '../config/postgres.js';

export const setupAccountPassword = async (req, res) => {
  const token = String(req.body?.token || '').trim();
  const newPassword = String(req.body?.newPassword || '');
  if (!token || !newPassword) {
    return res.status(400).json({ success: false, message: 'A valid setup link and new password are required.' });
  }
  if (newPassword.length < 12) {
    return res.status(400).json({ success: false, message: 'New password must be at least 12 characters.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'biztask',
      audience: 'biztask-password-setup',
    });
    if (!decoded || typeof decoded !== 'object' || decoded.purpose !== 'account_password_setup' || !decoded.sub) {
      return res.status(400).json({ success: false, message: 'This password setup link is invalid or expired.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const result = await pool.query(
      `UPDATE users
       SET "passwordHash"=$1, "mustChangePassword"=FALSE
       WHERE id=$2 AND "accountStatus"='Active' AND "mustChangePassword"=TRUE
       RETURNING id`,
      [passwordHash, decoded.sub],
    );
    if (!result.rowCount) {
      return res.status(400).json({ success: false, message: 'This password setup link is invalid, expired, or already used.' });
    }
    return res.json({ success: true, message: 'Password set successfully. You can now sign in.' });
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
      return res.status(400).json({ success: false, message: 'This password setup link is invalid or expired.' });
    }
    console.error('Account password setup failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to set the account password.' });
  }
};
