import 'dotenv/config';
import pool from '../config/postgres.js';

const REMOVE_CODES = [
  'EMP-1001',
  'EMP-1002',
  'EMP-1003',
  'EMP-1004',
  'EMP-1005',
  'EMP-1027',
  'EMP-1028',
  'EMP-1029',
  'EMP-1031',
  'EMP-1032',
];

const REMOVE_EMAILS = [
  'vikram@biztask.io',
  'ananya.d@biztask.io',
  'rohan.m@biztask.io',
  'meera.n@biztask.io',
  'kabir.s@biztask.io',
  'darshan.sahare34@gmail.com',
  'tanvi@bizleap.in',
  'shravani@gmail.com',
  'aarav.kulkarni@bizleap.in',
  'sneha.joshi@bizleap.in',
];

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Clear references in sales_leads, attendance_records, performance_points if any
    await client.query(
      `UPDATE sales_leads SET assigned_rep_code = NULL WHERE assigned_rep_code = ANY($1::text[])`,
      [REMOVE_CODES],
    ).catch(() => {});

    await client.query(
      `DELETE FROM attendance_records WHERE employee_code = ANY($1::text[])`,
      [REMOVE_CODES],
    ).catch(() => {});

    await client.query(
      `DELETE FROM leave_wfh_requests WHERE employee_code = ANY($1::text[])`,
      [REMOVE_CODES],
    ).catch(() => {});

    const targetUserIdsRes = await client.query(
      `SELECT id FROM users WHERE LOWER(email) = ANY($1::text[])`,
      [REMOVE_EMAILS],
    );
    const targetUserIds = targetUserIdsRes.rows.map((r) => r.id);

    if (targetUserIds.length) {
      const saRes = await client.query(`SELECT id FROM users WHERE role = 'super_admin' LIMIT 1`);
      const fallbackUserId = saRes.rows[0]?.id || null;
      await client.query(
        `UPDATE tasks SET "teamLeadId" = $1 WHERE "teamLeadId" = ANY($2::uuid[])`,
        [fallbackUserId, targetUserIds],
      );
      await client.query(
        `UPDATE tasks SET "assignedEmployee" = NULL WHERE "assignedEmployee" IN ('Tanvi Deshmukh', 'Shravani D', 'Darshan Sahare', 'Rohan Malhotra', 'Meera Nair', 'Kabir Sharma', 'Aarav Kulkarni', 'Sneha Joshi')`,
      );
    }

    const delEmp = await client.query(
      `DELETE FROM employees
       WHERE employee_code = ANY($1::text[])
          OR LOWER(email) = ANY($2::text[])
       RETURNING employee_code, full_name, email`,
      [REMOVE_CODES, REMOVE_EMAILS],
    );

    const delUsers = await client.query(
      `DELETE FROM users
       WHERE LOWER(email) = ANY($1::text[])
       RETURNING id, email, "fullName", role`,
      [REMOVE_EMAILS],
    );

    await client.query('COMMIT');
    console.log('Deleted employees:', delEmp.rowCount);
    console.table(delEmp.rows);
    console.log('Deleted users:', delUsers.rowCount);
    console.table(delUsers.rows);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  const u = await pool.query(
    `SELECT id, email, role, "accountStatus", "fullName" FROM users ORDER BY role, email`,
  );
  const e = await pool.query(
    `SELECT employee_code, full_name, email, role, designation FROM employees ORDER BY employee_code`,
  );
  console.log('REMAINING USERS:');
  console.table(u.rows);
  console.log('REMAINING EMPLOYEES:');
  console.table(e.rows);
  await pool.end();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
