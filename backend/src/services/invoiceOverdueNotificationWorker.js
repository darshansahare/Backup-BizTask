import pool from '../config/postgres.js';
import { getOrgToday } from '../utils/orgDateTime.js';
import { notifyUsersByEmail } from './notificationService.js';
import { initializeInvoiceTables } from '../controllers/invoiceController.js';

const runInvoiceOverdueNotifications = async () => {
  await initializeInvoiceTables();
  const today = getOrgToday();
  const result = await pool.query(`SELECT invoice.id,invoice.invoice_number,invoice.billing_email,invoice.currency,
      invoice.total_amount-COALESCE(SUM(payment.amount),0) AS balance_due
    FROM invoice_records invoice LEFT JOIN invoice_payments payment ON payment.invoice_id=invoice.id AND payment.deleted_at IS NULL
    WHERE invoice.deleted_at IS NULL AND invoice.due_date < $1::date
      AND invoice.status NOT IN ('Draft','Paid','Cancelled') AND invoice.billing_email <> ''
    GROUP BY invoice.id HAVING invoice.total_amount-COALESCE(SUM(payment.amount),0)>0`, [today]);
  for (const invoice of result.rows) notifyUsersByEmail([invoice.billing_email], {
    type: 'payment_overdue', preferenceId: 'pref-leave-finance',
    title: `Payment overdue: ${invoice.invoice_number}`,
    body: `Invoice ${invoice.invoice_number} is overdue with an outstanding balance of ${invoice.balance_due} ${invoice.currency}.`,
    module: 'Invoices', entityId: invoice.id, targetRoute: 'invoices-finance',
    dedupeKey: `invoice:${invoice.id}:overdue:${today}`,
  });
  if (result.rowCount) console.info('Overdue invoice notifications processed.', { today, count: result.rowCount });
};

let timer;
let running = false;
export const startInvoiceOverdueNotificationWorker = () => {
  if (timer) return;
  const run = async () => {
    if (running) return;
    running = true;
    try { await runInvoiceOverdueNotifications(); }
    catch (error) { console.error('Overdue invoice notification worker failed:', error.message); }
    finally { running = false; }
  };
  void run();
  timer = setInterval(run, 60 * 60 * 1000);
  timer.unref?.();
};
