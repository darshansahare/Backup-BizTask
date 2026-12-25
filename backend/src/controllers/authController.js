
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import { recordActivity } from '../services/activityLogService.js';
import client from '../config/postgres.js';
import { notifyUserIds } from '../services/notificationService.js';

const PORTAL_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  team_lead: 'Team Lead',
  employee: 'Employee',
  client: 'Client',
};

export const login = async (req, res) => {
  try {
    const { email, password, role: rawRole, portal: rawPortal } = req.body || {};
    const requestedRole = String(rawRole ?? rawPortal ?? '').trim();

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    if (!requestedRole || !Object.hasOwn(PORTAL_LABELS, requestedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid portal.',
      });
    }



    const result = await client.query(
      `SELECT u.id, u."fullName", u.email, u."contactNumber", u."passwordHash",
              u.role, u."accountStatus", u."mustChangePassword",
              e.employee_code AS "linkedEmployeeId",
              e.department, e.team_id AS "teamId", e.team_name AS "teamName",
              e.designation, e.avatar_url AS "avatarUrl", e.initials
       FROM users u
       LEFT JOIN employees e ON e.user_id = u.id OR LOWER(e.email) = LOWER(u.email)
       WHERE LOWER(u.email) = LOWER($1)
       LIMIT 1`,
      [email.trim()]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (user.accountStatus !== 'Active') {
      notifyUserIds([user.id], { type: 'security_account_inactive_login', mandatory: true, title: 'Blocked login attempt', body: 'A sign-in attempt was made while your account was inactive.', module: 'Security', entityId: user.id, targetRoute: 'settings', dedupeKey: `security:inactive-login:${user.id}:${Date.now()}` });
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive.',
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!isPasswordValid) {
      notifyUserIds([user.id], { type: 'security_failed_login', mandatory: true, title: 'Unsuccessful sign-in attempt', body: `An unsuccessful sign-in attempt was made for your account from ${req.ip || 'an unknown network'}.`, module: 'Security', entityId: user.id, targetRoute: 'settings', dedupeKey: `security:failed-login:${user.id}:${Date.now()}` });
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.role || !Object.hasOwn(PORTAL_LABELS, user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Your account does not have a supported portal role assigned.',
      });
    }

    if (user.role !== requestedRole) {
      return res.status(403).json({
        success: false,
        message: `These credentials do not belong to the selected ${PORTAL_LABELS[requestedRole]} portal. Please select the correct portal.`,
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        username: user.fullName,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    );

    await client.query(
      `UPDATE users SET "lastLoginAt" = NOW() WHERE id = $1`,
      [user.id]
    );

    recordActivity({ ...req, user: { id: user.id, username: user.fullName, role: user.role }, ip: req.ip }, {
      module: 'Authentication', action: 'login', entityId: user.id, description: 'User signed in successfully.',
    });
    notifyUserIds([user.id], { type: 'security_successful_login', mandatory: true, title: 'New sign-in to BizTask', body: `Your account signed in successfully from ${req.ip || 'an unknown network'}.`, module: 'Security', entityId: user.id, targetRoute: 'settings', dedupeKey: `security:successful-login:${user.id}:${Date.now()}` });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        contactNumber: user.contactNumber || '',
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        linkedEmployeeId: user.linkedEmployeeId || null,
        department: user.department || '',
        teamId: user.teamId || '',
        teamName: user.teamName || '',
        designation: user.designation || '',
        avatarUrl: user.avatarUrl || null,
        initials: user.initials || null,
      },
    });

  } catch (error) {
    console.error('Login error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Internal server error.',
    });
  }
};

export const getCurrentUser = async (req, res) => {
  try {
    const result = await client.query(
      `SELECT u.id, u."fullName", u.email, u."contactNumber", u.role, u."accountStatus", u."mustChangePassword",
              e.employee_code AS "linkedEmployeeId",
              e.department, e.team_id AS "teamId", e.team_name AS "teamName",
              e.designation, e.avatar_url AS "avatarUrl", e.initials
       FROM users u
       LEFT JOIN employees e ON e.user_id = u.id OR LOWER(e.email) = LOWER(u.email)
       WHERE u.id=$1 LIMIT 1`,
      [req.user.id],
    );
    const user = result.rows[0];
    if (!user || user.accountStatus !== 'Active') return res.status(401).json({ success: false, message: 'Session is no longer valid.' });
    return res.json({
      success: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        contactNumber: user.contactNumber || '',
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        linkedEmployeeId: user.linkedEmployeeId || null,
        department: user.department || '',
        teamId: user.teamId || '',
        teamName: user.teamName || '',
        designation: user.designation || '',
        avatarUrl: user.avatarUrl || null,
        initials: user.initials || null,
      },
    });
  } catch (error) {
    console.error('Get current user error:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to verify the current session.' });
  }
};

    export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Both passwords are required.',
      });
    }

    if (newPassword.length < 12) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 12 characters.',
      });
    }

    const result = await client.query(
      `SELECT id, "passwordHash"
       FROM users
       WHERE id = $1`,
      [userId]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const isValid = await bcrypt.compare(
      currentPassword,
      user.passwordHash
    );

    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await client.query(
      `UPDATE users
       SET "passwordHash" = $1,
           "mustChangePassword" = false
       WHERE id = $2`,
      [passwordHash, userId]
    );

    recordActivity(req, {
      module: 'Users', action: 'password_changed', entityId: userId,
      description: 'User changed their password.',
    });
    notifyUserIds([userId], { type: 'security_password_changed', mandatory: true, title: 'Your password was changed', body: 'Your BizTask account password was changed successfully.', module: 'Security', entityId: userId, targetRoute: 'settings', dedupeKey: `security:password-changed:${userId}:${Date.now()}` });

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully.',
    });

  } catch (error) {
    console.error('Password change error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Internal server error.',
    });
  }
  };
