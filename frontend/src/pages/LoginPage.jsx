import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getApiUrl } from '../config/api';
import { getMedia } from '../config/media';
import ImageWithFallback from '../components/ImageWithFallback';
import './LoginPage.css';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Forgot Password / Email OTP Modal States
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [resetStep, setResetStep] = useState(1); // 1 = request OTP, 2 = verify OTP & new password
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetShowPassword, setResetShowPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetInfo, setResetInfo] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const heroMedia = getMedia('loginHero');

  const openForgotModal = () => {
    setResetIdentifier(email.trim());
    setResetOtp('');
    setResetNewPassword('');
    setResetConfirmPassword('');
    setResetError('');
    setResetInfo('');
    setResetStep(1);
    setForgotModalOpen(true);
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetInfo('');
    if (!resetIdentifier.trim()) {
      setResetError('Please enter your Username or Registered Email.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/auth/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: resetIdentifier.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Could not send reset OTP. Check your username/email.');
      }
      setResetInfo(data.message || `6-digit OTP sent to ${data.maskedEmail || 'your email'}.`);
      setResetStep(2);
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setResetError('');

    if (!resetOtp.trim()) {
      setResetError('Please enter the 6-digit OTP sent to your email.');
      return;
    }
    if (resetNewPassword.length < 6) {
      setResetError('New password must be at least 6 characters.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setResetError('New password and Confirm password do not match.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/auth/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: resetIdentifier.trim(),
          otp: resetOtp.trim(),
          newPassword: resetNewPassword
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'OTP verification failed. Please try again.');
      }

      setEmail(resetIdentifier.trim());
      setPassword('');
      setErrorMessage('');
      setSuccessMessage(data.message || 'Password reset successfully! Sign in with your new password.');
      setForgotModalOpen(false);
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResetLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your username or institutional email and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await login(email.trim(), password);

      const from = location.state?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else {
        switch (user.role) {
          case 'ADMIN':
            navigate('/admin', { replace: true });
            break;
          case 'WARDEN':
            navigate('/warden', { replace: true });
            break;
          case 'STUDENT':
          default:
            navigate('/student', { replace: true });
            break;
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Authentication failed. Please check your institutional email and password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-split-page">
      <div className="login-split-container">
        {/* Visual Brand Side */}
        <div className="login-hero-panel">
          <div className="login-hero-image-wrap">
            <ImageWithFallback
              src={heroMedia.localSrc}
              fallbackSrc={heroMedia.remoteFallback}
              alt={heroMedia.alt}
              className="login-hero-image"
              aspectRatio="auto"
              loading="eager"
            />
            <div className="login-hero-overlay"></div>
          </div>

          <div className="login-hero-content">
            <div className="login-hero-badge">
              <span className="hero-pill">Government Polytechnic Sakoli</span>
            </div>

            <h1 className="login-hero-title">
              HostelSync
              <span className="login-hero-sub">Digital Hostel Management System</span>
            </h1>

            <p className="login-hero-desc">
              Integrated campus residence governance uniting administration, duty wardens, and polytechnic students in an institutional software ecosystem.
            </p>

            <div className="login-features-list">
              <div className="login-feature-item">
                <div className="feature-icon">&#10003;</div>
                <div>
                  <strong>Night Roll Call Oversight</strong>
                  <span>Verified hostel residency tracking &amp; attendance audits</span>
                </div>
              </div>
              <div className="login-feature-item">
                <div className="feature-icon">&#10003;</div>
                <div>
                  <strong>Controlled Room Inventory</strong>
                  <span>Capacity-aware bed allocation without over-allotment</span>
                </div>
              </div>
              <div className="login-feature-item">
                <div className="feature-icon">&#10003;</div>
                <div>
                  <strong>Student Self-Service</strong>
                  <span>Personal room occupancy metrics &amp; attendance records</span>
                </div>
              </div>
            </div>

            <div className="login-photo-attribution">
              <span>{heroMedia.credit} &bull; Demonstration Institutional Photography</span>
            </div>
          </div>
        </div>

        {/* Login Form Side */}
        <div className="login-form-panel">
          <div className="login-form-card">
            <div className="login-brand-header">
              <div className="login-emblem">
                <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" width="40" height="40">
                  <rect width="48" height="48" rx="10" fill="#0B192C"/>
                  <path d="M12 36V18L24 9L36 18V36H28V26H20V36H12Z" fill="#1E3E62"/>
                  <circle cx="24" cy="20" r="3" fill="#10B981"/>
                  <path d="M29 32C32 32 34 30 34 27" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round"/>
                </svg>
              </div>
              <div>
                <span className="inst-label">Government Polytechnic Sakoli</span>
                <h2 className="login-heading">Sign In to HostelSync</h2>
              </div>
            </div>

            <p className="login-subtext">
              Enter your verified institutional credentials to access your designated administrative or resident portal.
            </p>

            {successMessage && (
              <div className="login-success-alert" role="status">
                <span>&#10003;</span>
                <div>{successMessage}</div>
              </div>
            )}

            {errorMessage && (
              <div className="login-error-alert" role="alert" aria-live="assertive">
                <span className="error-icon">&#9888;</span>
                <div className="error-content">
                  <strong>Authentication Failed</strong>
                  <p>{errorMessage}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="login-form" noValidate>
              <div className="form-group">
                <label htmlFor="login-email" className="form-label">
                  Username or Institutional Email
                </label>
                <div className="input-with-icon">
                  <span className="input-icon" aria-hidden="true">&#128100;</span>
                  <input
                    id="login-email"
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. ritik.7604 or student@gmail.com"
                    className="form-input with-left-icon"
                    autoComplete="username"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="form-group">
                <div className="label-row">
                  <label htmlFor="login-password" className="form-label">
                    Password
                  </label>
                  <button
                    type="button"
                    id="btn-forgot-password"
                    className="btn-forgot-link"
                    onClick={openForgotModal}
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="input-with-icon">
                  <span className="input-icon" aria-hidden="true">&#128274;</span>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your account password"
                    className="form-input with-left-icon with-right-icon"
                    autoComplete="current-password"
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    className="btn-toggle-password"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    tabIndex={0}
                  >
                    {showPassword ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                id="btn-login-submit"
                className="btn btn-primary login-submit-btn"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="spinner"></span>
                    <span>Authenticating credentials...</span>
                  </>
                ) : (
                  <span>Sign In to Portal &rarr;</span>
                )}
              </button>
            </form>

            <div className="login-card-footer">
              <div className="credential-hint-box">
                <span className="hint-tag">Authorized Access Only</span>
                <p>
                  Institutional accounts are provisioned by the Principal and Hostel Rector Office. Use your assigned Government Polytechnic Sakoli email address.
                </p>
              </div>

              <div className="login-back-nav">
                <Link to="/" className="back-link">&larr; Return to Institutional Welcome</Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Forgot Password via Email OTP */}
      {forgotModalOpen && (
        <div className="login-modal-backdrop" onClick={() => !resetLoading && setForgotModalOpen(false)} role="dialog" aria-modal="true">
          <div className="login-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="login-modal-header">
              <div>
                <span className="hint-tag">Account Recovery &bull; Email OTP</span>
                <h3>Reset HostelSync Password</h3>
              </div>
              <button
                type="button"
                className="login-modal-close"
                onClick={() => setForgotModalOpen(false)}
                disabled={resetLoading}
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            {resetError && (
              <div className="login-error-alert" role="alert" style={{ marginBottom: '1rem' }}>
                <span className="error-icon">&#9888;</span>
                <div className="error-content"><p>{resetError}</p></div>
              </div>
            )}

            {resetInfo && (
              <div className="login-success-alert" role="status" style={{ marginBottom: '1rem' }}>
                <span>&#9993;</span>
                <div>{resetInfo}</div>
              </div>
            )}

            {resetStep === 1 ? (
              <form onSubmit={handleRequestOtp} className="login-form">
                <div className="form-group">
                  <label htmlFor="reset-identifier" className="form-label">
                    Username or Registered Email
                  </label>
                  <input
                    id="reset-identifier"
                    type="text"
                    className="form-input"
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    placeholder="e.g. ritik.7604 or your email"
                    required
                    disabled={resetLoading}
                  />
                  <small style={{ color: '#64748b', fontSize: '0.76rem' }}>
                    We will email a 6-digit verification OTP to your registered address.
                  </small>
                </div>

                <div className="login-modal-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setForgotModalOpen(false)}
                    disabled={resetLoading}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    id="btn-send-reset-otp"
                    className="btn btn-primary"
                    disabled={resetLoading}
                  >
                    {resetLoading ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleConfirmReset} className="login-form">
                <div className="form-group">
                  <label htmlFor="reset-otp" className="form-label">
                    6-Digit OTP from Email
                  </label>
                  <input
                    id="reset-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="form-input otp-input-box"
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    required
                    disabled={resetLoading}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="reset-new-password" className="form-label">
                    New Password (min 6 chars)
                  </label>
                  <input
                    id="reset-new-password"
                    type={resetShowPassword ? 'text' : 'password'}
                    className="form-input"
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    placeholder="Create strong new password"
                    minLength={6}
                    required
                    disabled={resetLoading}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="reset-confirm-password" className="form-label">
                    Confirm New Password
                  </label>
                  <input
                    id="reset-confirm-password"
                    type={resetShowPassword ? 'text' : 'password'}
                    className="form-input"
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    minLength={6}
                    required
                    disabled={resetLoading}
                  />
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', color: '#475569', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={resetShowPassword}
                    onChange={(e) => setResetShowPassword(e.target.checked)}
                  />
                  <span>Show new password</span>
                </label>

                <div className="login-modal-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setResetStep(1);
                      setResetError('');
                    }}
                    disabled={resetLoading}
                  >
                    &larr; Resend OTP
                  </button>
                  <button
                    type="submit"
                    id="btn-confirm-reset-password"
                    className="btn btn-primary"
                    disabled={resetLoading}
                  >
                    {resetLoading ? 'Resetting...' : 'Reset Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
