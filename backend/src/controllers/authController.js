
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import { recordActivity } from '../services/activityLogService.js';
import client from '../config/postgres.js';
import { notifyUserIds } from '../services/notificationService.js';
import { initializeSettingsTable } from './settingsController.js';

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



    await initializeSettingsTable();

    const result = await client.query(
      `SELECT u.id, u."fullName", u.email, u."contactNumber", u."passwordHash",
              u.role, u."accountStatus", u."mustChangePassword",
              e.employee_code AS "linkedEmployeeId",
              e.department, e.team_id AS "teamId", e.team_name AS "teamName",
              e.designation, COALESCE(NULLIF(us.avatar_url, ''), NULLIF(e.avatar_url, '')) AS "avatarUrl", e.initials
       FROM users u
       LEFT JOIN user_settings us ON us.user_id = u.id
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
        initials: user.initials || toInitials(user.fullName),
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
    await initializeSettingsTable();
    const result = await client.query(
      `SELECT u.id, u."fullName", u.email, u."contactNumber", u.role, u."accountStatus", u."mustChangePassword",
              e.employee_code AS "linkedEmployeeId",
              e.department, e.team_id AS "teamId", e.team_name AS "teamName",
              e.designation, COALESCE(NULLIF(us.avatar_url, ''), NULLIF(e.avatar_url, '')) AS "avatarUrl", e.initials
       FROM users u
       LEFT JOIN user_settings us ON us.user_id = u.id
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
        initials: user.initials || toInitials(user.fullName),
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


const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  team_lead: 'Team Lead',
  employee: 'Employee',
  client: 'Client',
};

const toInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'BZ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const listPortalUsers = async (req, res) => {
  try {
    await initializeSettingsTable();
    const result = await client.query(
      `SELECT u.id,
              u."fullName",
              u.email,
              u."contactNumber",
              u.role,
              u."accountStatus",
              u."mustChangePassword",
              u."createdAt",
              e.employee_code AS "linkedEmployeeId",
              e.designation,
              e.contact_number AS "empContactNumber",
              e.joining_date AS "joiningDate",
              e.department,
              e.team_id AS "teamId",
              e.team_name AS "teamName",
              COALESCE(NULLIF(us.avatar_url, ''), NULLIF(e.avatar_url, '')) AS "avatarUrl",
              e.initials,
              c.id AS "clientId",
              c.payload->>'companyName' AS "clientCompanyName",
              c.payload->>'phone' AS "clientPhone"
       FROM users u
       LEFT JOIN user_settings us ON us.user_id = u.id
       LEFT JOIN employees e ON e.user_id = u.id OR LOWER(e.email) = LOWER(u.email)
       LEFT JOIN client_management_records c
         ON c.record_type = 'client' AND c.deleted = FALSE AND LOWER(c.payload->>'email') = LOWER(u.email)
       ORDER BY
         CASE u.role
           WHEN 'super_admin' THEN 1
           WHEN 'admin' THEN 2
           WHEN 'team_lead' THEN 3
           WHEN 'employee' THEN 4
           ELSE 5
         END,
         u."fullName" ASC`,
    );

    const accounts = result.rows.map((row) => {
      const roleLabel = ROLE_LABELS[row.role] || row.role;
      const fullName = row.fullName || row.clientCompanyName || row.email;
      const designation =
        row.designation ||
        (row.role === 'super_admin'
          ? 'Super Admin'
          : row.role === 'admin'
            ? 'Administrator'
            : row.role === 'client'
              ? row.clientCompanyName || 'Client'
              : 'Team Member');

      return {
        id: row.id,
        fullName,
        initials: row.initials || toInitials(fullName),
        avatarUrl: row.avatarUrl || null,
        email: row.email,
        contactNumber: row.empContactNumber || row.contactNumber || row.clientPhone || '',
        joiningDate: row.joiningDate || (row.createdAt ? new Date(row.createdAt).toISOString().slice(0, 10) : ''),
        role: roleLabel,
        designation,
        department: row.department || '',
        teamId: row.teamId || '',
        teamName: row.teamName || '',
        linkedEmployeeId: row.linkedEmployeeId || '',
        clientId: row.clientId || '',
        clientCompanyName: row.clientCompanyName || '',
        accountStatus: row.mustChangePassword
          ? 'Password Change Required'
          : row.accountStatus || 'Active',
        mustChangePassword: Boolean(row.mustChangePassword),
        isInitialSuperAdmin: row.role === 'super_admin',
      };
    });

    return res.json({ success: true, accounts });
  } catch (error) {
    console.error('List portal users error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to load portal user accounts.' });
  }
};

export const deletePortalUser = async (req, res) => {
  const targetId = String(req.params.id || '').trim();
  if (!targetId) {
    return res.status(400).json({ success: false, message: 'User ID is required.' });
  }
  if (targetId === req.user.id) {
    return res.status(403).json({ success: false, message: 'You cannot delete your own account.' });
  }

  const db = await client.connect();
  try {
    await db.query('BEGIN');
    const targetRes = await db.query(
      `SELECT id, email, "fullName", role FROM users WHERE id = $1 LIMIT 1`,
      [targetId],
    );
    if (!targetRes.rowCount) {
      await db.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }
    const target = targetRes.rows[0];
    if (target.role === 'super_admin' || target.role === 'admin') {
      await db.query('ROLLBACK');
      return res.status(403).json({
        success: false,
        message: 'Protected Super Admin and Admin accounts cannot be deleted.',
      });
    }

    const saRes = await db.query(`SELECT id FROM users WHERE role = 'super_admin' LIMIT 1`);
    const fallbackUserId = saRes.rows[0]?.id || req.user.id;
    await db.query(
      `UPDATE tasks SET "teamLeadId" = $1 WHERE "teamLeadId" = $2`,
      [fallbackUserId, target.id],
    ).catch(() => {});

    await db.query(
      `DELETE FROM employees WHERE user_id = $1 OR LOWER(email) = LOWER($2)`,
      [target.id, target.email],
    );
    await db.query(`DELETE FROM users WHERE id = $1`, [target.id]);
    await db.query('COMMIT');

    recordActivity(req, {
      module: 'Settings & Authorization',
      action: 'user_account_deleted',
      entityId: target.id,
      description: `Deleted user account ${target.fullName} (${target.email}).`,
    });

    return res.json({ success: true, message: `Deleted account for ${target.fullName}.` });
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    console.error('Delete portal user error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to delete user account.' });
  } finally {
    db.release();
  }
};
