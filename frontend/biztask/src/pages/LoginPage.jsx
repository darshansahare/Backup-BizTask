import { useEffect, useState } from 'react';
import { PORTAL_ROLES } from '../config/navigation';
import {
  ACCOUNT_ROLE_TO_PORTAL_KEY,
  ALL_USER_PORTAL_ROLES,
} from '../data/userAccessData';
import '../styles/login.css';

const POINTS = [
  'Tasks, projects and teams in one workspace',
  'Daily reports, meetings and attendance',
  'Clients, invoices and finance tracking',
  'A dedicated portal for every role',
];

const CARDS = [
  ['Design onboarding flow', 'High', '#E5D9E9', 0, 70],
  ['API integration', 'Review', '#CBD9E6', 0, 85],
  ['Monthly report deck', 'Medium', '#F5D66F', 0, 30],
  ['Fix login bug', 'Low', '#E7DDC5', 1, 100],
  ['Client feedback summary', 'Medium', '#CBD9E6', 0, 20],
  ['Sprint planning', 'High', '#F5D66F', 1, 100],
  ['Update attendance module', 'Review', '#E5D9E9', 0, 60],
  ['Invoice export', 'Low', '#E7DDC5', 0, 45],
  ['Team standup notes', 'Medium', '#CBD9E6', 1, 100],
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EyeIcon({ open }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function LoginPage({
  onBackHome,
  onBackendLogin,
  onBackendForgotPassword,
  onBackendFirstLoginPasswordChange,
  onBackendPasswordSetup,
  initialPendingSession = null,
}) {
  const setupParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const initialSetupToken = setupParams.get('setupToken') || '';
  const setupRole = setupParams.get('role');
  const initialRole = Object.values(PORTAL_ROLES).includes(setupRole) ? setupRole : PORTAL_ROLES.SUPER_ADMIN;
  const [mode, setMode] = useState(initialPendingSession ? 'first-login' : initialSetupToken ? 'setup-password' : 'login');
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [email, setEmail] = useState(initialPendingSession?.user?.email || setupParams.get('email') || '');
  const [setupToken, setSetupToken] = useState(initialSetupToken);
  const [setupComplete, setSetupComplete] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password state
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryStatus, setRecoveryStatus] = useState(null);

  // First-login mandatory password change state
  const [pendingSession, setPendingSession] = useState(initialPendingSession);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!initialPendingSession) return;
    setPendingSession(initialPendingSession);
    setEmail(initialPendingSession.user?.email || '');
    setMode('first-login');
  }, [initialPendingSession]);

  const resetMessages = () => {
    setError('');
    setRecoveryStatus(null);
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    resetMessages();

    const trimmedEmail = email.trim();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    if (typeof onBackendLogin === 'function') {
      try {
        setSubmitting(true);
        const session = await onBackendLogin({
          email: trimmedEmail,
          password,
          role: selectedRole,
        });
        if (session?.mustChangePassword) {
          setPendingSession(session);
          setMode('first-login');
        }
      } catch (err) {
        setError(err?.message || 'Unable to sign in. Please verify your credentials.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setError('Authentication requires backend API integration (POST /api/auth/login).');
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    const trimmed = recoveryEmail.trim();
    if (!EMAIL_RE.test(trimmed)) {
      setError('Enter a valid registered email address.');
      return;
    }

    if (typeof onBackendForgotPassword === 'function') {
      try {
        setSubmitting(true);
        const result = await onBackendForgotPassword({ email: trimmed });
        setRecoveryStatus({
          tone: 'success',
          message:
            result?.message ||
            'If an account exists for this email, recovery instructions have been queued by the server.',
        });
      } catch (err) {
        setError(err?.message || 'Unable to process recovery request.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setRecoveryStatus({
      tone: 'info',
      message:
        'Password recovery requires backend email delivery integration (POST /api/auth/forgot-password). No reset email has been sent.',
    });
  };

  const handleFirstLoginSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    if (!currentPw) {
      setError('Enter your current temporary password.');
      return;
    }
    if (newPw.length < 12) {
      setError('New password must be at least 12 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (currentPw === newPw) {
      setError('New password must be different from your temporary password.');
      return;
    }

    if (typeof onBackendFirstLoginPasswordChange === 'function') {
      try {
        setSubmitting(true);
        await onBackendFirstLoginPasswordChange({
          currentPassword: currentPw,
          newPassword: newPw,
          session: pendingSession,
        });
      } catch (err) {
        setError(err?.message || 'Unable to update password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setError(
      'First-login password change must be confirmed by the backend (POST /api/auth/change-password) before portal redirection.',
    );
  };

  const handlePasswordSetupSubmit = async (e) => {
    e.preventDefault();
    resetMessages();
    if (!setupToken) {
      setError('This password setup link is missing or invalid. Request a new invitation from your administrator.');
      return;
    }
    if (newPw.length < 12) {
      setError('New password must be at least 12 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (typeof onBackendPasswordSetup !== 'function') {
      setError('Password setup requires the BizTask backend.');
      return;
    }
    try {
      setSubmitting(true);
      await onBackendPasswordSetup({ token: setupToken, newPassword: newPw });
      setSetupToken('');
      setSetupComplete(true);
      setNewPw('');
      setConfirmPw('');
      setMode('login');
      if (typeof window !== 'undefined') window.history.replaceState({}, '', '/login');
    } catch (err) {
      setError(err?.message || 'Unable to set your password. Request a new invitation if this link has expired.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-root">
      <div className="split">
        <section className="split-l">
          <div className="top-bar">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onBackHome?.();
              }}
              aria-label="Back to BizTask home"
              className="brand-link"
            >
              <img className="split-logo" src="/biztask-logo.png" alt="BizTask" />
            </a>

            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onBackHome?.();
              }}
              className="back-link"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </a>
          </div>

          {mode === 'login' && (
            <form className="split-form" onSubmit={handleSignIn} noValidate>
              <p className="eyebrow">BizTask Workspace</p>
              <h1>Login to BizTask</h1>

              <div className="role-switcher" role="tablist" aria-label="Portal role">
                {ALL_USER_PORTAL_ROLES.map((label) => {
                  const roleKey = ACCOUNT_ROLE_TO_PORTAL_KEY[label];
                  return (
                    <button
                      key={roleKey}
                      type="button"
                      role="tab"
                      aria-selected={selectedRole === roleKey}
                      className={`role-tab${selectedRole === roleKey ? ' active' : ''}`}
                      onClick={() => {
                        resetMessages();
                        setSelectedRole(roleKey);
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <select
                className="role-select"
                aria-label="Portal role"
                value={selectedRole}
                onChange={(e) => {
                  resetMessages();
                  setSelectedRole(e.target.value);
                }}
              >
                {ALL_USER_PORTAL_ROLES.map((label) => {
                  const roleKey = ACCOUNT_ROLE_TO_PORTAL_KEY[label];
                  return (
                    <option key={roleKey} value={roleKey}>
                      {label}
                    </option>
                  );
                })}
              </select>

              <div className="fl">
                <label htmlFor="login-email">Email address</label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(error)}
                />
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </div>

              {setupComplete && (
                <p className="status-ok" role="status">Your password is set. Sign in to continue.</p>
              )}

              <div className="fl">
                <label htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(error)}
                />
                <button
                  type="button"
                  className="eye"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>

              <div className="form-row-end">
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    resetMessages();
                    setRecoveryEmail(email);
                    setMode('forgot');
                  }}
                >
                  Forgot Password?
                </button>
              </div>

              {error && (
                <p className="err" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="btn big" disabled={submitting}>
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form className="split-form" onSubmit={handleForgotSubmit} noValidate>
              <p className="eyebrow">Account Recovery</p>
              <h1>Reset your password</h1>
              <p className="sub">
                Enter your registered BizTask email address to request a password reset.
              </p>

              <div className="fl">
                <label htmlFor="recovery-email">Registered email address</label>
                <input
                  id="recovery-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@company.com"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  aria-invalid={Boolean(error)}
                />
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </div>

              {error && (
                <p className="err" role="alert">
                  {error}
                </p>
              )}

              {recoveryStatus && (
                <p
                  className={recoveryStatus.tone === 'success' ? 'status-ok' : 'status-info'}
                  role="status"
                >
                  {recoveryStatus.message}
                </p>
              )}

              <button type="submit" className="btn big" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Request Password Reset'}
              </button>

              <div className="form-row-center">
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    resetMessages();
                    setMode('login');
                  }}
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {mode === 'first-login' && (
            <form className="split-form" onSubmit={handleFirstLoginSubmit} noValidate>
              <p className="eyebrow">First-Login Security</p>
              <h1>Set your new password</h1>
              <p className="sub">
                Temporary credentials must be updated before accessing your BizTask portal.
              </p>

              <div className="fl">
                <label htmlFor="current-temp-pw">Current temporary password</label>
                <input
                  id="current-temp-pw"
                  type={showCurrentPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter temporary password"
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                />
                <button
                  type="button"
                  className="eye"
                  aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                  onClick={() => setShowCurrentPw((p) => !p)}
                >
                  <EyeIcon open={showCurrentPw} />
                </button>
              </div>

              <div className="fl">
                <label htmlFor="new-pw">New password</label>
                <input
                  id="new-pw"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                />
                <button
                  type="button"
                  className="eye"
                  aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                  onClick={() => setShowNewPw((p) => !p)}
                >
                  <EyeIcon open={showNewPw} />
                </button>
              </div>

              <div className="fl">
                <label htmlFor="confirm-new-pw">Confirm new password</label>
                <input
                  id="confirm-new-pw"
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                />
                <button
                  type="button"
                  className="eye"
                  aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                  onClick={() => setShowConfirmPw((p) => !p)}
                >
                  <EyeIcon open={showConfirmPw} />
                </button>
              </div>

              {error && (
                <p className="err" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="btn big" disabled={submitting}>
                {submitting ? 'Updating...' : 'Update Password & Continue'}
              </button>

              <div className="form-row-center">
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    resetMessages();
                    setMode('login');
                  }}
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {mode === 'setup-password' && (
            <form className="split-form" onSubmit={handlePasswordSetupSubmit} noValidate>
              <p className="eyebrow">Account Setup</p>
              <h1>Set your password</h1>
              <p className="sub">Choose a password to activate your BizTask account. This secure link can be used once and expires in 24 hours.</p>

              <div className="fl">
                <label htmlFor="setup-new-pw">New password</label>
                <input
                  id="setup-new-pw"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="At least 12 characters"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                />
                <button type="button" className="eye" aria-label={showNewPw ? 'Hide new password' : 'Show new password'} onClick={() => setShowNewPw((p) => !p)}>
                  <EyeIcon open={showNewPw} />
                </button>
              </div>

              <div className="fl">
                <label htmlFor="setup-confirm-pw">Confirm new password</label>
                <input
                  id="setup-confirm-pw"
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                />
                <button type="button" className="eye" aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'} onClick={() => setShowConfirmPw((p) => !p)}>
                  <EyeIcon open={showConfirmPw} />
                </button>
              </div>

              {error && <p className="err" role="alert">{error}</p>}
              <button type="submit" className="btn big" disabled={submitting}>
                {submitting ? 'Setting password...' : 'Set Password'}
              </button>
            </form>
          )}
        </section>

        <section className="split-r" aria-hidden="true">
          <div className="taskbg">
            {CARDS.map((card, idx) => (
              <div key={idx} className="tc" style={{ borderLeftColor: card[2] }}>
                <div className="tc-t">
                  <span className={card[3] ? 'ck on' : 'ck'} />
                  <b>{card[0]}</b>
                </div>
                <div className="tc-m">
                  <em style={{ background: card[2] }}>{card[1]}</em>
                  <u />
                </div>
                <div className="tc-p">
                  <s style={{ width: `${card[4]}%`, background: card[2] }} />
                </div>
              </div>
            ))}
          </div>

          <div className="def">
            <div className="logocard">
              <img src="/biztask-logo.png" alt="BizTask" />
            </div>
            <h2>Your business, organised.</h2>
            <p>
              BizTask is a centralized business management and team collaboration platform for
              employees, projects, tasks, meetings, reports, clients and finance.
            </p>
            <ul>
              {POINTS.map((text) => (
                <li key={text}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
