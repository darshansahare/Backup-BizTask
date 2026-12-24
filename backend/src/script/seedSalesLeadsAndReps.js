import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/postgres.js';
import leadRoutes from '../routes/leadRoutes.js';

const PORT = 5058;

const SEED_REPS = [
  {
    employee_code: 'EMP-1031',
    full_name: 'Aarav Kulkarni',
    initials: 'AK',
    email: 'aarav.kulkarni@bizleap.in',
    contact_number: '+91 98201 44510',
    designation: 'Business Development Executive',
    department: 'Sales & BD',
    team_id: 'TM-003',
    team_name: 'Growth & BD',
    role: 'Employee',
    reporting_manager_id: 'EMP-1005',
    reporting_manager_name: 'Kabir Sharma',
    joining_date: '2025-04-14',
    status: 'Active',
  },
  {
    employee_code: 'EMP-1032',
    full_name: 'Sneha Joshi',
    initials: 'SJ',
    email: 'sneha.joshi@bizleap.in',
    contact_number: '+91 98201 44511',
    designation: 'Growth Marketing Lead',
    department: 'Growth Marketing',
    team_id: 'TM-003',
    team_name: 'Growth & BD',
    role: 'Team Lead',
    reporting_manager_id: 'EMP-1002',
    reporting_manager_name: 'Ananya Deshmukh',
    joining_date: '2025-01-10',
    status: 'Active',
  },
];

const SEED_LEADS = [
  {
    id: 'LD-601',
    companyName: 'Verve Wellness Studios',
    contactPerson: 'Ritika Sen',
    email: 'ritika@vervewellness.in',
    phone: '+91 98190 22311',
    leadSource: 'Website Inquiry',
    services: ['Social Media Management', 'Paid Ads & Lead Gen'],
    estimatedValue: 185000,
    assignedRepId: 'EMP-1031',
    assignedRepName: 'Aarav Kulkarni',
    followUpDate: '2026-12-27',
    priority: 'High',
    stage: 'New',
    notes: 'Requested Q1 digital retainer proposal for 3 studio locations.',
  },
  {
    id: 'LD-602',
    companyName: 'Kora Artisan Roasters',
    contactPerson: 'Siddharth Menon',
    email: 'siddharth@koraroasters.com',
    phone: '+91 98205 66712',
    leadSource: 'Referral',
    services: ['Brand Identity & Design', 'Content Production'],
    estimatedValue: 120000,
    assignedRepId: 'EMP-1032',
    assignedRepName: 'Sneha Joshi',
    followUpDate: '2026-12-26',
    priority: 'Medium',
    stage: 'Contacted',
    notes: 'Discovery call completed; sending packaging and launch deck.',
  },
  {
    id: 'LD-603',
    companyName: 'Apex Logistics India',
    contactPerson: 'Vikramjit Gill',
    email: 'vgill@apexlogistics.in',
    phone: '+91 98111 77890',
    leadSource: 'LinkedIn',
    services: ['Website & App Development', 'SEO & Content Marketing'],
    estimatedValue: 340000,
    assignedRepId: 'EMP-1031',
    assignedRepName: 'Aarav Kulkarni',
    followUpDate: '2026-12-28',
    priority: 'High',
    stage: 'Interested',
    notes: 'Reviewing technical scope and B2B portal timeline.',
  },
  {
    id: 'LD-604',
    companyName: 'Solis Solar Systems',
    contactPerson: 'Neha Bhatia',
    email: 'neha@solissolar.in',
    phone: '+91 98220 99014',
    leadSource: 'Partner Network',
    services: ['Paid Ads & Lead Gen', 'CRM & Automation'],
    estimatedValue: 260000,
    assignedRepId: 'EMP-1032',
    assignedRepName: 'Sneha Joshi',
    followUpDate: '2026-12-20',
    priority: 'High',
    stage: 'Converted',
    notes: 'Signed 6-month growth retainer.',
  },
  {
    id: 'LD-605',
    companyName: 'UrbanBite Cloud Kitchens',
    contactPerson: 'Karan Kapoor',
    email: 'karan@urbanbite.co.in',
    phone: '+91 98330 11223',
    leadSource: 'Cold Outreach',
    services: ['Social Media Management'],
    estimatedValue: 75000,
    assignedRepId: 'EMP-1031',
    assignedRepName: 'Aarav Kulkarni',
    followUpDate: '2026-12-15',
    priority: 'Low',
    stage: 'Lost',
    notes: 'Deferred marketing spend until next quarter.',
  },
];

async function run() {
  for (const rep of SEED_REPS) {
    await pool.query(
      `INSERT INTO employees (
        id, employee_code, full_name, initials, email, contact_number,
        designation, department, team_id, team_name, role,
        reporting_manager_id, reporting_manager_name, joining_date, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      ON CONFLICT (employee_code) DO NOTHING`,
      [
        crypto.randomUUID(),
        rep.employee_code,
        rep.full_name,
        rep.initials,
        rep.email,
        rep.contact_number,
        rep.designation,
        rep.department,
        rep.team_id,
        rep.team_name,
        rep.role,
        rep.reporting_manager_id,
        rep.reporting_manager_name,
        rep.joining_date,
        rep.status,
      ],
    );
  }

  for (const lead of SEED_LEADS) {
    await pool.query(
      `INSERT INTO sales_leads (id, assigned_rep_code, stage, payload)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [lead.id, lead.assignedRepId, lead.stage, JSON.stringify(lead)],
    );
  }

  const saRes = await pool.query(
    `SELECT id, email, "fullName", role FROM users WHERE role = 'super_admin' LIMIT 1`,
  );
  assert.ok(saRes.rowCount > 0, 'Super Admin user required for API verification');
  const saUser = saRes.rows[0];
  const token = jwt.sign(
    { id: saUser.id, email: saUser.email, role: saUser.role, name: saUser.fullName },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );

  const app = express();
  app.use(express.json());
  app.use('/api/leads', leadRoutes);
  const srv = await new Promise((resolve) => {
    const s = app.listen(PORT, '127.0.0.1', () => resolve(s));
  });

  const tempLeadId = 'LD-TEST-E2E';
  try {
    const listRes = await fetch(`http://127.0.0.1:${PORT}/api/leads`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.ok(listData.leads.length >= 5, `Expected >= 5 leads, got ${listData.leads.length}`);

    // Create lead via API
    const createRes = await fetch(`http://127.0.0.1:${PORT}/api/leads`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: tempLeadId,
        companyName: 'Temp E2E Lead Corp',
        contactPerson: 'Test Contact',
        email: 'testlead@example.com',
        phone: '+91 90000 00000',
        leadSource: 'Website Inquiry',
        services: ['SEO & Content Marketing'],
        estimatedValue: 95000,
        assignedRepId: 'EMP-1031',
        assignedRepName: 'Aarav Kulkarni',
        followUpDate: '2026-12-29',
        priority: 'Medium',
        stage: 'New',
        notes: 'API verification lead.',
      }),
    });
    assert.equal(createRes.status, 201);

    // Update stage via API
    const stageRes = await fetch(`http://127.0.0.1:${PORT}/api/leads/${tempLeadId}/stage`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: 'Interested' }),
    });
    assert.equal(stageRes.status, 200);
    const stageData = await stageRes.json();
    assert.equal(stageData.lead.stage, 'Interested');

    // Update lead details via PATCH API
    const putRes = await fetch(`http://127.0.0.1:${PORT}/api/leads/${tempLeadId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: tempLeadId,
        companyName: 'Temp E2E Lead Corp Updated',
        contactPerson: 'Test Contact',
        email: 'testlead@example.com',
        phone: '+91 90000 00000',
        leadSource: 'Website Inquiry',
        services: ['SEO & Content Marketing'],
        estimatedValue: 115000,
        assignedRepId: 'EMP-1031',
        assignedRepName: 'Aarav Kulkarni',
        followUpDate: '2026-12-29',
        priority: 'High',
        stage: 'Interested',
        notes: 'Updated API verification lead.',
      }),
    });
    assert.equal(putRes.status, 200);
    const putData = await putRes.json();
    assert.equal(putData.lead.companyName, 'Temp E2E Lead Corp Updated');

    console.log(`SEED & LEAD CRUD VERIFIED: ${listData.leads.length} leads persisted in PostgreSQL.`);
  } finally {
    await pool.query(`DELETE FROM sales_leads WHERE id = $1`, [tempLeadId]).catch(() => {});
    await new Promise((resolve) => srv.close(resolve));
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Seed/verify leads failed:', err);
  process.exit(1);
});
