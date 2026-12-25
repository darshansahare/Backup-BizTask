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
  const safeRecipientEmail = escapeHtml(recipientEmail);
  const safeLoginUrl = escapeHtml(loginUrl);
  const safeSetupUrl = escapeHtml(setupUrl);

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to BizTask</title>
</head>
<body style="margin:0;padding:0;background-color:#F8F8F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#292929;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Your BizTask ${safeRole} workspace is ready. Set up your password to get started.
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8F8F6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E4E1E0;border-radius:16px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color:#292929;padding:24px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF;">
                    BizTask<span style="color:#F5D66F;">.</span>
                  </td>
                  <td align="right">
                    <span style="display:inline-block;background-color:#3A3A3A;color:#F5D66F;font-size:11px;font-weight:600;padding:5px 12px;border-radius:999px;letter-spacing:0.04em;text-transform:uppercase;">
                      Workspace Invite
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px;font-size:24px;font-weight:700;line-height:1.25;letter-spacing:-0.02em;color:#292929;">
                Welcome to BizTask, ${safeName}!
              </h1>
              <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#52524E;">
                We&rsquo;re excited to have you on board. Your <strong style="color:#292929;">${safeRole}</strong> workspace account has been created so you can collaborate with your team, track work, and stay aligned from day one.
              </p>

              <!-- Account Summary Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8F8F6;border:1px solid #E4E1E0;border-radius:12px;margin-bottom:24px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="font-size:12px;color:#666662;padding-bottom:6px;">Assigned Portal</td>
                        <td align="right" style="font-size:13px;font-weight:600;color:#292929;padding-bottom:6px;">${safeRole}</td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;color:#666662;">Account Email</td>
                        <td align="right" style="font-size:13px;font-weight:600;color:#292929;">${safeRecipientEmail}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Primary CTA -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px;">
                <tr>
                  <td style="border-radius:8px;background-color:#292929;">
                    <a href="${safeSetupUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:600;color:#F5D66F;text-decoration:none;border-radius:8px;">
                      Set Up Your Password &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Security & Next Steps -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FFFDF5;border:1px solid #EADCA6;border-radius:10px;margin-bottom:20px;">
                <tr>
                  <td style="padding:12px 16px;font-size:12.5px;line-height:1.5;color:#4B4223;">
                    <strong>Security note:</strong> This one-time setup link expires in <strong>24 hours</strong>. Once your password is set, you can sign in anytime at
                    <a href="${safeLoginUrl}" style="color:#292929;font-weight:600;text-decoration:underline;">${safeLoginUrl}</a>.
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:12px;line-height:1.5;color:#7A7A76;word-break:break-all;">
                If the button above doesn&rsquo;t work, copy and paste this link into your browser:<br />
                <a href="${safeSetupUrl}" style="color:#292929;text-decoration:underline;">${safeSetupUrl}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="border-top:1px solid #E4E1E0;background-color:#F8F8F6;padding:18px 32px;font-size:12px;line-height:1.5;color:#7A7A76;">
              If you were not expecting this invitation, you can safely ignore this email or contact your BizTask administrator.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const client = new BrevoClient({ apiKey });
  try {
    const response = await client.transactionalEmails.sendTransacEmail({
    sender,
    to: [{ email: recipientEmail, name }],
    subject: 'Welcome to BizTask — Set up your workspace password',
    textContent: [
      `Welcome to BizTask, ${name}!`,
      '',
      `Your ${roleName} workspace account (${recipientEmail}) is ready.`,
      `Set up your password (expires in 24 hours): ${setupUrl}`,
      `Sign in after setup: ${loginUrl}`,
      '',
      'If you were not expecting this invitation, you can safely ignore this email or contact your BizTask administrator.',
    ].join('\n'),
    htmlContent,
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
