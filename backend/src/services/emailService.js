import { BrevoClient } from '@getbrevo/brevo';
import jwt from 'jsonwebtoken';
import 'dotenv/config';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character]));

const parseSender = (value) => {
  const formatted = String(value || '').trim();
  const named = formatted.match(/^(.*?)\s*<([^<>]+)>$/);
  if (named) return { name: named[1].trim() || 'BizTask', email: named[2].trim() };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formatted)) {
    throw new Error('EMAIL_FROM must be an email address or a "Name <email>" value.');
  }
  return { name: 'BizTask', email: formatted };
};

const portalRoleName = (role) => ({
  employee: 'Employee',
  team_lead: 'Team Lead',
  client: 'Client',
  admin: 'Admin',
  super_admin: 'Super Admin',
}[role] || String(role || 'BizTask user'));

export const createPasswordSetupUrl = ({ userId, email, role }) => {
  const frontendUrl = String(process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
  if (!frontendUrl) throw new Error('FRONTEND_URL is required to create an account password setup link.');
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required to create an account password setup link.');

  const token = jwt.sign(
    { purpose: 'account_password_setup' },
    process.env.JWT_SECRET,
    { subject: String(userId), issuer: 'biztask', audience: 'biztask-password-setup', expiresIn: '24h' },
  );
  const url = new URL(`${frontendUrl}/login`);
  url.searchParams.set('setupToken', token);
  url.searchParams.set('email', String(email || '').trim());
  url.searchParams.set('role', String(role || ''));
  return url.toString();
};

export const sendWelcomeEmail = async ({ fullName, email, role, userId }) => {
  const apiKey = String(process.env.BREVO_API_KEY || '').trim();
  if (!apiKey) throw new Error('BREVO_API_KEY is not configured.');
  const sender = parseSender(process.env.EMAIL_FROM);
  const frontendUrl = String(process.env.FRONTEND_URL || '').trim();
  if (!frontendUrl) throw new Error('FRONTEND_URL is not configured.');
  const recipientEmail = String(email || '').trim();
  if (!recipientEmail) throw new Error('A recipient email is required to send a welcome email.');

  const name = String(fullName || 'there').trim() || 'there';
  const roleName = portalRoleName(role);
  const loginUrl = `${frontendUrl.replace(/\/+$/, '')}/login`;
  const setupUrl = createPasswordSetupUrl({ userId, email: recipientEmail, role });
  const safeName = escapeHtml(name);
  const safeRole = escapeHtml(roleName);
  const safeLoginUrl = escapeHtml(loginUrl);
  const safeSetupUrl = escapeHtml(setupUrl);

  const client = new BrevoClient({ apiKey });
  try {
    const response = await client.transactionalEmails.sendTransacEmail({
    sender,
    to: [{ email: recipientEmail, name }],
    subject: 'Welcome to BizTask — set up your account',
    textContent: [
      `Hello ${name},`,
      '',
      `Your BizTask ${roleName} account is ready.`,
      `Login: ${loginUrl}`,
      `Secure password setup link (expires in 24 hours): ${setupUrl}`,
      '',
      'If you were not expecting this invitation, contact your BizTask administrator.',
    ].join('\n'),
    htmlContent: `<html><body style="font-family:Arial,sans-serif;color:#292929;line-height:1.55"><h2>Welcome to BizTask, ${safeName}</h2><p>Your <strong>${safeRole}</strong> account is ready.</p><p><a href="${safeSetupUrl}" style="display:inline-block;padding:12px 18px;background:#292929;color:#fff;text-decoration:none;border-radius:24px">Set up your password</a></p><p>This secure link expires in 24 hours and can be used once.</p><p>You can sign in at <a href="${safeLoginUrl}">${safeLoginUrl}</a> after setting your password.</p><p>If you were not expecting this invitation, contact your BizTask administrator.</p></body></html>`,
    });
    const messageId = response?.messageId || response?.messageIds?.[0] || null;
    console.info('Brevo welcome email accepted.', { userId, messageId });
    return { response, messageId };
  } catch (error) {
    const details = {
      userId,
      status: error?.status || error?.response?.status || null,
      message: error?.message || 'Brevo request failed.',
      response: error?.response?.body || error?.body || error?.response?.data || null,
    };
    console.error('Brevo welcome email request failed.', details);
    const deliveryError = new Error(details.message);
    deliveryError.details = details;
    throw deliveryError;
  }
};

export const sendDailyWorkReportReminderEmail = async ({ fullName, email }) => {
  const apiKey = String(process.env.BREVO_API_KEY || '').trim();
  if (!apiKey) throw new Error('BREVO_API_KEY is not configured.');
  const sender = parseSender(process.env.EMAIL_FROM);
  const recipientEmail = String(email || '').trim();
  if (!recipientEmail) throw new Error('A recipient email is required to send a daily work report reminder.');

  const name = String(fullName || 'there').trim() || 'there';
  const frontendUrl = String(process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
  const reportUrl = frontendUrl ? `${frontendUrl}/daily-reports` : '';
  const client = new BrevoClient({ apiKey });
  const textContent = `Hello ${name},\n\nPlease submit your Daily Work Report for today in BizTask.\n${reportUrl ? `Open Daily Work Reports: ${reportUrl}` : ''}`;
  const htmlContent = `<html><body style="font-family:Arial,sans-serif;color:#292929;line-height:1.55"><p>Hello ${escapeHtml(name)},</p><p>Please submit your Daily Work Report for today in BizTask.</p>${reportUrl ? `<p><a href="${escapeHtml(reportUrl)}">Open Daily Work Reports</a></p>` : ''}</body></html>`;
  return client.transactionalEmails.sendTransacEmail({
    sender,
    to: [{ email: recipientEmail, name }],
    subject: 'Daily Work Report reminder',
    textContent,
    htmlContent,
  });
};

export const sendNotificationEmail = async ({ fullName, email, title, body, targetUrl }) => {
  const apiKey = String(process.env.BREVO_API_KEY || '').trim();
  if (!apiKey) throw new Error('BREVO_API_KEY is not configured.');
  const sender = parseSender(process.env.EMAIL_FROM);
  const recipientEmail = String(email || '').trim();
  if (!recipientEmail) throw new Error('A recipient email is required to send a notification.');
  const safeName = escapeHtml(String(fullName || 'there').trim() || 'there');
  const safeTitle = escapeHtml(title);
  const safeBody = escapeHtml(body);
  const safeUrl = targetUrl ? escapeHtml(targetUrl) : '';
  const client = new BrevoClient({ apiKey });
  try {
    const response = await client.transactionalEmails.sendTransacEmail({
      sender,
      to: [{ email: recipientEmail, name: String(fullName || 'BizTask user').trim() }],
      subject: String(title || 'BizTask notification').slice(0, 200),
      textContent: `Hello ${String(fullName || 'there').trim()},\n\n${String(body || '').trim()}${targetUrl ? `\n\nOpen BizTask: ${targetUrl}` : ''}`,
      htmlContent: `<html><body style="font-family:Arial,sans-serif;color:#292929;line-height:1.55"><p>Hello ${safeName},</p><h2>${safeTitle}</h2><p>${safeBody}</p>${safeUrl ? `<p><a href="${safeUrl}">Open BizTask</a></p>` : ''}</body></html>`,
    });
    return { response, messageId: response?.messageId || response?.messageIds?.[0] || null };
  } catch (error) {
    const details = { recipientEmail, title: String(title || '').slice(0, 200), message: error?.message || 'Brevo request failed.', status: error?.status || error?.response?.status || null };
    console.error('BizTask notification email failed.', details);
    const deliveryError = new Error(details.message);
    deliveryError.details = details;
    throw deliveryError;
  }
};

export const sendClientOnboardingInvitationEmail = async ({ companyName, contactPerson, email, leadReference, formUrl }) => {
  const apiKey = String(process.env.BREVO_API_KEY || '').trim();
  if (!apiKey) throw new Error('BREVO_API_KEY is not configured.');
  const sender = parseSender(process.env.EMAIL_FROM);
  const recipientEmail = String(email || '').trim();
  if (!recipientEmail) throw new Error('A registered lead email is required to send a client onboarding invitation.');
  if (!formUrl) throw new Error('A pre-filled Google Form URL is required.');
  const name = String(contactPerson || 'there').trim() || 'there';
  const safeName = escapeHtml(name);
  const safeCompany = escapeHtml(companyName);
  const safeUrl = escapeHtml(formUrl);
  const safeReference = escapeHtml(leadReference);
  const client = new BrevoClient({ apiKey });
  try {
    const response = await client.transactionalEmails.sendTransacEmail({
      sender,
      to: [{ email: recipientEmail, name }],
      subject: `Complete onboarding for ${String(companyName || 'your company').trim()}`,
      textContent: `Hello ${name},\n\nPlease complete the BizTask client onboarding form for ${String(companyName || '').trim()}.\nLead Reference: ${String(leadReference || '').trim()}\n\n${formUrl}\n\nThis reference connects your response to the correct BizTask lead.`,
      htmlContent: `<html><body style="font-family:Arial,sans-serif;color:#292929;line-height:1.55"><p>Hello ${safeName},</p><p>Please complete the BizTask client onboarding form for <strong>${safeCompany}</strong>.</p><p>Lead Reference: <strong>${safeReference}</strong></p><p><a href="${safeUrl}" style="display:inline-block;padding:12px 18px;background:#292929;color:#fff;text-decoration:none;border-radius:24px">Complete client onboarding</a></p><p>This reference connects your response to the correct BizTask lead.</p></body></html>`,
    });
    const messageId = response?.messageId || response?.messageIds?.[0] || null;
    console.info('Client onboarding invitation email accepted.', { leadReference, messageId });
    return { response, messageId };
  } catch (error) {
    console.error('Client onboarding invitation email request failed.', {
      leadReference, recipientEmail, message: error?.message || 'Brevo request failed.',
      status: error?.status || error?.response?.status || null,
    });
    throw error;
  }
};
