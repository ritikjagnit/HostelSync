import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

/**
 * Reusable authenticated modal for Students, Wardens, or Admins to update their password.
 */
export default function ChangePasswordModal({ isOpen, onClose }) {
  const { authFetch } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    if (saving) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    setSuccessMsg('');
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!currentPassword) {
      setErrorMsg('Please enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and Confirm password do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Could not update password. Please verify your current password.');
      }

      setSuccessMsg(data.message || 'Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="student-modal-backdrop" onClick={handleClose} role="dialog" aria-modal="true">
      <div className="student-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="student-modal-header">
          <div>
            <h3 className="student-modal-title">Change Portal Password</h3>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: '#64748b' }}>
              Replace your temporary or existing password with a strong personal password
            </p>
          </div>
          <button
            type="button"
            className="btn-close-modal"
            onClick={handleClose}
            disabled={saving}
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        {errorMsg && (
          <div className="student-alert-error" role="alert" style={{ marginBottom: '1rem', padding: '0.7rem 0.9rem', fontSize: '0.84rem' }}>
            <div>{errorMsg}</div>
          </div>
        )}

        {successMsg && (
          <div className="student-alert-success" role="status" style={{ marginBottom: '1rem', padding: '0.7rem 0.9rem', fontSize: '0.84rem' }}>
            <div>{successMsg}</div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '0.9rem' }}>
            <label htmlFor="pwd-current" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Current Password <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              id="pwd-current"
              type={showPasswords ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current or emailed password"
              required
              disabled={saving}
              style={{
                width: '100%',
                padding: '0.68rem 0.9rem',
                borderRadius: '0.5rem',
                border: '1px solid #cbd5e1',
                fontSize: '0.94rem',
                color: '#0f172a'
              }}
            />
          </div>

          <div style={{ marginBottom: '0.9rem' }}>
            <label htmlFor="pwd-new" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              New Password (min 6 chars) <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              id="pwd-new"
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Create a new strong password"
              minLength={6}
              required
              disabled={saving}
              style={{
                width: '100%',
                padding: '0.68rem 0.9rem',
                borderRadius: '0.5rem',
                border: '1px solid #cbd5e1',
                fontSize: '0.94rem',
                color: '#0f172a'
              }}
            />
          </div>

          <div style={{ marginBottom: '0.85rem' }}>
            <label htmlFor="pwd-confirm" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Confirm New Password <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              id="pwd-confirm"
              type={showPasswords ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              minLength={6}
              required
              disabled={saving}
              style={{
                width: '100%',
                padding: '0.68rem 0.9rem',
                borderRadius: '0.5rem',
                border: '1px solid #cbd5e1',
                fontSize: '0.94rem',
                color: '#0f172a'
              }}
            />
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', color: '#475569', marginBottom: '1.15rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(e) => setShowPasswords(e.target.checked)}
            />
            <span>Show passwords while typing</span>
          </label>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleClose}
              disabled={saving}
            >
              {successMsg ? 'Done' : 'Cancel'}
            </button>
            <button
              id="btn-save-password"
              type="submit"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
