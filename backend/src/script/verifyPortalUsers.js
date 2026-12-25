import 'dotenv/config';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/postgres.js';
import authRoutes from '../routes/authRoutes.js';

const PORT = 5058;

async function run() {
  const sa = await pool.query(`SELECT id, email, role FROM users WHERE role = 'super_admin' LIMIT 1`);
  assert.ok(sa.rowCount > 0);
  const tok = jwt.sign(
    { id: sa.rows[0].id, role: sa.rows[0].role, username: 'BizTask' },
    process.env.JWT_SECRET,
    { expiresIn: '5m' },
  );

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);

  const srv = await new Promise((resolve) => {
    const s = app.listen(PORT, '127.0.0.1', () => resolve(s));
  });

  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/api/auth/users`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    console.table(
      data.accounts.map((a) => ({
        name: a.fullName,
        email: a.email,
        role: a.role,
        designation: a.designation,
      })),
    );
    assert.equal(data.accounts.some((a) => a.fullName.includes('BizTask') && a.role === 'Super Admin'), true);
    assert.equal(data.accounts.some((a) => a.fullName === 'BizTask Admin' && a.role === 'Admin'), true);
    assert.equal(data.accounts.some((a) => /Vikramaditya|Ananya Deshmukh|Rohan Malhotra/i.test(a.fullName)), false);
  } finally {
    await new Promise((resolve) => srv.close(resolve));
    await pool.end();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
