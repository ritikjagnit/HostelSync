import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './NotificationCenter.css';

const CATEGORY_META = {
  GENERAL: { label: 'General Announcement', icon: '📢', color: '#2563eb', bg: '#eff6ff' },
  ACADEMIC: { label: 'Academic & Exam', icon: '🎓', color: '#7c3aed', bg: '#f5f3ff' },
  FEE_DEADLINE: { label: 'Fee Deadline', icon: '💰', color: '#b45309', bg: '#fef3c7' },
  MAINTENANCE: { label: 'Maintenance Work', icon: '🔧', color: '#0369a1', bg: '#e0f2fe' },
  DISCIPLINE: { label: 'Code of Conduct', icon: '⚖️', color: '#be123c', bg: '#ffe4e6' },
  EMERGENCY: { label: 'Emergency Alert', icon: '🚨', color: '#dc2626', bg: '#fee2e2' },
  HOLIDAY: { label: 'Holiday & Vacation', icon: '🏖️', color: '#059669', bg: '#ecfdf5' },
  MESS_SPECIAL: { label: 'Mess & Dining Notice', icon: '🍽️', color: '#ea580c', bg: '#ffedd5' },
  COMPLAINT: { label: 'Complaint / Grievance', icon: '🛠️', color: '#0369a1', bg: '#e0f2fe' },
  GATEPASS: { label: 'Digital Gate Pass', icon: '🪪', color: '#7c3aed', bg: '#f5f3ff' },
  SOS: { label: 'Emergency SOS', icon: '🚨', color: '#dc2626', bg: '#fee2e2' },
  FEE: { label: 'Fee & Receipt', icon: '💳', color: '#059669', bg: '#ecfdf5' },
  ADMISSION: { label: 'Hostel Admission', icon: '🏛️', color: '#1d4ed8', bg: '#dbeafe' },
  NOTICE: { label: 'Official Notice', icon: '📌', color: '#b45309', bg: '#fef3c7' }
};

function getInitialPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

async function triggerOsNotification(title, body, url = '/', tag = 'hostelsync-alert') {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options = {
    body,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag,
    vibrate: [180, 90, 180],
    requireInteraction: false,
    data: { url }
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fall back to Window Notification constructor below (desktop browsers)
  }

  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Ignore restricted environments
  }
}

export default function NotificationCenter({ role = 'STUDENT' }) {
  const { authFetch, user } = useAuth();
  const navigate = useNavigate();

  const userKey = user?.username || user?.email || 'default';
  const [activityFeed, setActivityFeed] = useState([]);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeStream, setActiveStream] = useState('ACTIVITY'); // 'ACTIVITY' | 'CIRCULARS'
  const [filter, setFilter] = useState('ALL'); // ALL, UNREAD, URGENT
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [permState, setPermState] = useState(getInitialPermission);
  const [toasts, setToasts] = useState([]);

  const [readIds, setReadIds] = useState(() => {
    try {
      const saved = localStorage.getItem(`hostelsync_read_notices_${userKey}`);
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const [readBroadcastActivityIds, setReadBroadcastActivityIds] = useState(() => {
    try {
      const saved = localStorage.getItem(`hostelsync_read_activity_${userKey}`);
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const dropdownRef = useRef(null);
  const knownActivityIdsRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const getNoticeEndpoint = useCallback(() => {
    const userRole = role?.toUpperCase();
    if (userRole === 'ADMIN') return '/api/admin/notices';
    if (userRole === 'WARDEN') return '/api/warden/notices';
    return '/api/student/notices';
  }, [role]);

  const dismissToast = useCallback((toastId) => {
    setToasts((prev) => prev.filter((t) => t.key !== toastId));
  }, []);

  const pushToast = useCallback((item) => {
    const toastKey = `toast-${item.id}-${item.createdAt || ''}`;
    setToasts((prev) => {
      if (prev.some((t) => t.key === toastKey)) return prev;
      return [{ ...item, key: toastKey }, ...prev].slice(0, 3);
    });
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.key !== toastKey));
    }, 6500);
  }, []);

  const requestDevicePermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPermState(result);
      if (result === 'granted') {
        await triggerOsNotification(
          'HostelSync Alerts Enabled',
          'You will now receive live HostelSync notifications on this device.',
          '/',
          'hostelsync-welcome'
        );
      }
    } catch {
      setPermState(getInitialPermission());
    }
  };

  const fetchAllNotifications = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const [actRes, noticeRes] = await Promise.all([
        authFetch('/api/notifications').catch(() => null),
        authFetch(getNoticeEndpoint()).catch(() => null)
      ]);

      if (actRes && actRes.ok) {
        const actData = await actRes.json();
        const items = Array.isArray(actData) ? actData : [];
        setActivityFeed(items);

        if (knownActivityIdsRef.current === null) {
          // Initialize baseline seen set quietly on first fetch
          knownActivityIdsRef.current = new Set(items.map((x) => x.id));
        } else {
          const freshItems = items.filter((x) => !knownActivityIdsRef.current.has(x.id));
          if (freshItems.length > 0) {
            freshItems.forEach((x) => knownActivityIdsRef.current.add(x.id));
            // Trigger OS (PC & Mobile) + In-app Toast for up to 3 latest items
            freshItems.slice(0, 3).forEach((fresh) => {
              pushToast(fresh);
              triggerOsNotification(
                fresh.title,
                fresh.message,
                fresh.actionUrl || '/',
                `hs-act-${fresh.id}`
              );
            });
          }
        }
      }

      if (noticeRes && noticeRes.ok) {
        const noticeData = await noticeRes.json();
        setNotices(Array.isArray(noticeData) ? noticeData : []);
      }
    } catch (err) {
      console.warn('Failed to fetch notifications:', err);
    } finally {
      setLoading(false);
    }
  }, [authFetch, getNoticeEndpoint, pushToast, user]);

  // Fast 8-second real-time polling while signed in
  useEffect(() => {
    knownActivityIdsRef.current = null;
    fetchAllNotifications();
    const interval = setInterval(fetchAllNotifications, 8000);
    return () => clearInterval(interval);
  }, [fetchAllNotifications]);

  // Save notice read IDs
  const saveReadIds = (newSet) => {
    setReadIds(newSet);
    try {
      localStorage.setItem(`hostelsync_read_notices_${userKey}`, JSON.stringify(Array.from(newSet)));
    } catch {
      // Ignore storage errors
    }
  };

  const saveReadActivityIds = (newSet) => {
    setReadBroadcastActivityIds(newSet);
    try {
      localStorage.setItem(`hostelsync_read_activity_${userKey}`, JSON.stringify(Array.from(newSet)));
    } catch {
      // Ignore storage errors
    }
  };

  const isActivityRead = (item) => {
    if (item.broadcast) return readBroadcastActivityIds.has(item.id);
    return Boolean(item.read) || readBroadcastActivityIds.has(item.id);
  };

  const handleClickActivity = async (item) => {
    if (!isActivityRead(item)) {
      const next = new Set(readBroadcastActivityIds);
      next.add(item.id);
      saveReadActivityIds(next);
      if (!item.broadcast) {
        setActivityFeed((prev) => prev.map((x) => (x.id === item.id ? { ...x, read: true } : x)));
        authFetch(`/api/notifications/${item.id}/read`, { method: 'PATCH' }).catch(() => {});
      }
    }
    setIsOpen(false);
    if (item.actionUrl) {
      navigate(item.actionUrl);
    }
  };

  const markNoticeAsRead = (id) => {
    if (!readIds.has(id)) {
      const next = new Set(readIds);
      next.add(id);
      saveReadIds(next);
    }
  };

  const markAllAsRead = () => {
    if (activeStream === 'ACTIVITY') {
      const next = new Set(readBroadcastActivityIds);
      activityFeed.forEach((a) => next.add(a.id));
      saveReadActivityIds(next);
      setActivityFeed((prev) => prev.map((a) => ({ ...a, read: true })));
      authFetch('/api/notifications/read-all', { method: 'POST' }).catch(() => {});
    } else {
      const next = new Set(readIds);
      notices.forEach((n) => next.add(n.id));
      saveReadIds(next);
    }
  };

  const handleOpenNotice = (notice) => {
    markNoticeAsRead(notice.id);
    setSelectedNotice(notice);
  };

  const unreadActivityCount = activityFeed.filter((a) => !isActivityRead(a)).length;
  const unreadNotices = notices.filter((n) => !readIds.has(n.id));
  const totalUnreadCount = unreadActivityCount + unreadNotices.length;
  const hasUrgentUnread =
    unreadNotices.some((n) => n.priority === 'URGENT') ||
    activityFeed.some((a) => !isActivityRead(a) && a.priority === 'URGENT');

  const filteredActivities = activityFeed.filter((a) => {
    if (filter === 'UNREAD') return !isActivityRead(a);
    if (filter === 'URGENT') return a.priority === 'URGENT' || a.priority === 'IMPORTANT';
    return true;
  });

  const filteredNotices = notices.filter((n) => {
    if (filter === 'UNREAD') return !readIds.has(n.id);
    if (filter === 'URGENT') return n.priority === 'URGENT' || n.priority === 'IMPORTANT';
    return true;
  });

  const formatTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    } catch {
      return '';
    }
  };

  return (
    <div className="notification-center-root" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        className={`btn-notification-bell ${hasUrgentUnread ? 'pulse-urgent' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        title="Live PC & Mobile Alerts + Hostel Circulars"
        aria-label="Notifications"
        aria-expanded={isOpen}
      >
        <svg
          className="bell-icon-svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>

        {totalUnreadCount > 0 && (
          <span className="notification-badge" aria-label={`${totalUnreadCount} unread notifications`}>
            {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
          </span>
        )}
      </button>

      {/* Live Floating In-App Toasts + Device Permission CTA */}
      {toasts.length > 0 && (
        <div className="notif-toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => {
            const meta = CATEGORY_META[t.category] || CATEGORY_META.GENERAL;
            return (
              <div key={t.key} className={`notif-toast-card ${t.priority === 'URGENT' ? 'urgent' : ''}`}>
                <div className="notif-toast-icon" style={{ backgroundColor: meta.bg, color: meta.color }}>
                  {meta.icon}
                </div>
                <div className="notif-toast-content">
                  <strong>{t.title}</strong>
                  <p>{t.message}</p>
                  {permState === 'default' && (
                    <button
                      type="button"
                      className="notif-toast-perm-btn"
                      onClick={requestDevicePermission}
                    >
                      Enable PC / Mobile Popup Alerts
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="notif-toast-close"
                  onClick={() => dismissToast(t.key)}
                  aria-label="Dismiss alert"
                >
                  &times;
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="notification-dropdown-panel" role="region" aria-label="Notifications Panel">
          <div className="notif-header">
            <div className="notif-header-title">
              <span className="notif-title-text">Live Alerts &amp; Circulars</span>
              {totalUnreadCount > 0 && (
                <span className="notif-unread-pill">{totalUnreadCount} New</span>
              )}
            </div>
            <div className="notif-header-actions">
              {(activeStream === 'ACTIVITY' ? unreadActivityCount : unreadNotices.length) > 0 && (
                <button
                  type="button"
                  className="btn-mark-all-read"
                  onClick={markAllAsRead}
                  title="Mark all notifications as read"
                >
                  ✓ Mark all read
                </button>
              )}
              <button
                type="button"
                className="btn-refresh-notif"
                onClick={fetchAllNotifications}
                disabled={loading}
                title="Refresh notifications"
              >
                🔄
              </button>
            </div>
          </div>

          {/* Device (PC & Mobile) Push Permission Banner */}
          <div className="notif-device-bar">
            {permState === 'granted' ? (
              <div className="notif-device-row granted">
                <span>✓ PC &amp; Mobile Alerts ON</span>
                <button
                  type="button"
                  className="notif-device-btn test"
                  onClick={() =>
                    triggerOsNotification(
                      'HostelSync Test Notification',
                      'Live Mobile & PC alerts are active for your account.',
                      '/',
                      'hostelsync-test'
                    )
                  }
                >
                  Send Test Alert
                </button>
              </div>
            ) : permState === 'denied' ? (
              <div className="notif-device-row denied">
                <span>Browser alerts blocked — enable in site settings lock icon</span>
              </div>
            ) : permState === 'default' ? (
              <div className="notif-device-row prompt">
                <span>Get instant alerts on PC &amp; Mobile</span>
                <button
                  type="button"
                  className="notif-device-btn enable"
                  onClick={requestDevicePermission}
                >
                  Allow Alerts
                </button>
              </div>
            ) : null}
          </div>

          {/* Primary Stream Switcher: Activity vs Circulars */}
          <div className="notif-stream-tabs">
            <button
              type="button"
              className={`stream-tab ${activeStream === 'ACTIVITY' ? 'active' : ''}`}
              onClick={() => setActiveStream('ACTIVITY')}
            >
              Live Activity ({activityFeed.length})
              {unreadActivityCount > 0 && <span className="mini-dot">{unreadActivityCount}</span>}
            </button>
            <button
              type="button"
              className={`stream-tab ${activeStream === 'CIRCULARS' ? 'active' : ''}`}
              onClick={() => setActiveStream('CIRCULARS')}
            >
              Circulars ({notices.length})
              {unreadNotices.length > 0 && <span className="mini-dot">{unreadNotices.length}</span>}
            </button>
          </div>

          {/* Filter Pills */}
          <div className="notif-filter-tabs">
            <button
              type="button"
              className={`filter-chip ${filter === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilter('ALL')}
            >
              All
            </button>
            <button
              type="button"
              className={`filter-chip ${filter === 'UNREAD' ? 'active' : ''}`}
              onClick={() => setFilter('UNREAD')}
            >
              Unread
            </button>
            <button
              type="button"
              className={`filter-chip ${filter === 'URGENT' ? 'active' : ''}`}
              onClick={() => setFilter('URGENT')}
            >
              ⚠️ Urgent
            </button>
          </div>

          {/* Feed Body */}
          <div className="notif-list-container">
            {activeStream === 'ACTIVITY' ? (
              loading && activityFeed.length === 0 ? (
                <div className="notif-empty-state">
                  <span className="notif-spinner"></span>
                  <span>Checking live updates...</span>
                </div>
              ) : filteredActivities.length === 0 ? (
                <div className="notif-empty-state">
                  <span className="empty-icon">🔔</span>
                  <p className="empty-title">No activity alerts yet.</p>
                  <p className="empty-sub">
                    Complaint resolutions, gate passes, fee receipts, SOS &amp; admission updates appear here in real time.
                  </p>
                </div>
              ) : (
                filteredActivities.map((item) => {
                  const isRead = isActivityRead(item);
                  const meta = CATEGORY_META[item.category] || CATEGORY_META.GENERAL;
                  const isUrgent = item.priority === 'URGENT';
                  return (
                    <div
                      key={`act-${item.id}`}
                      className={`notif-item ${!isRead ? 'unread' : ''} ${isUrgent ? 'item-urgent' : ''}`}
                      onClick={() => handleClickActivity(item)}
                    >
                      {!isRead && <span className="unread-dot" title="Unread update"></span>}
                      <div className="notif-cat-avatar" style={{ backgroundColor: meta.bg, color: meta.color }}>
                        {meta.icon}
                      </div>
                      <div className="notif-item-body">
                        <div className="notif-item-top">
                          <span className="notif-cat-badge" style={{ color: meta.color, backgroundColor: meta.bg }}>
                            {meta.label}
                          </span>
                          {isUrgent && <span className="badge-priority-urgent">🚨 URGENT</span>}
                          <span className="notif-time">{formatTimeAgo(item.createdAt)}</span>
                        </div>
                        <h4 className="notif-item-title">{item.title}</h4>
                        <p className="notif-item-snippet">{item.message}</p>
                        <div className="notif-item-footer">
                          <span className="notif-author">By {item.actorName || 'HostelSync'}</span>
                          <span className="notif-audience-pill">Open &rarr;</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )
            ) : loading && notices.length === 0 ? (
              <div className="notif-empty-state">
                <span className="notif-spinner"></span>
                <span>Checking for circulars...</span>
              </div>
            ) : filteredNotices.length === 0 ? (
              <div className="notif-empty-state">
                <span className="empty-icon">📭</span>
                <p className="empty-title">No notices match this filter.</p>
                <p className="empty-sub">Official campus announcements and directives will appear here.</p>
              </div>
            ) : (
              filteredNotices.map((n) => {
                const isRead = readIds.has(n.id);
                const meta = CATEGORY_META[n.category] || CATEGORY_META.GENERAL;
                const isUrgent = n.priority === 'URGENT';
                const isImportant = n.priority === 'IMPORTANT';

                return (
                  <div
                    key={n.id}
                    className={`notif-item ${!isRead ? 'unread' : ''} ${isUrgent ? 'item-urgent' : ''}`}
                    onClick={() => handleOpenNotice(n)}
                  >
                    {!isRead && <span className="unread-dot" title="Unread circular"></span>}
                    <div className="notif-cat-avatar" style={{ backgroundColor: meta.bg, color: meta.color }}>
                      {meta.icon}
                    </div>

                    <div className="notif-item-body">
                      <div className="notif-item-top">
                        <span className="notif-cat-badge" style={{ color: meta.color, backgroundColor: meta.bg }}>
                          {meta.label}
                        </span>
                        {isUrgent && <span className="badge-priority-urgent">🚨 URGENT</span>}
                        {isImportant && !isUrgent && <span className="badge-priority-important">⚠️ IMPORTANT</span>}
                        {n.isPinned && <span className="pinned-pin" title="Pinned Announcement">📌</span>}
                        <span className="notif-time">{formatTimeAgo(n.createdAt)}</span>
                      </div>

                      <h4 className="notif-item-title">{n.title}</h4>
                      <p className="notif-item-snippet">{n.content}</p>

                      <div className="notif-item-footer">
                        <span className="notif-author">✍️ {n.postedByName || 'Hostel Admin'}</span>
                        <span className="notif-audience-pill">{n.hostelName || 'All Hostels'}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Notice Detail Modal */}
      {selectedNotice && (
        <div className="notif-modal-backdrop" onClick={() => setSelectedNotice(null)}>
          <div className="notif-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="notif-modal-header">
              <div className="notif-modal-tags">
                <span
                  className="modal-cat-pill"
                  style={{
                    backgroundColor: CATEGORY_META[selectedNotice.category]?.bg || '#eff6ff',
                    color: CATEGORY_META[selectedNotice.category]?.color || '#2563eb'
                  }}
                >
                  {CATEGORY_META[selectedNotice.category]?.icon || '📢'}{' '}
                  {CATEGORY_META[selectedNotice.category]?.label || selectedNotice.category}
                </span>

                {selectedNotice.priority === 'URGENT' && (
                  <span className="badge-priority-urgent">🚨 URGENT DIRECTIVE</span>
                )}
                {selectedNotice.priority === 'IMPORTANT' && (
                  <span className="badge-priority-important">⚠️ IMPORTANT NOTICE</span>
                )}
                {selectedNotice.isPinned && (
                  <span className="modal-pinned-badge">📌 PINNED ON NOTICE BOARD</span>
                )}
              </div>

              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedNotice(null)}
                aria-label="Close Notice"
              >
                &times;
              </button>
            </div>

            <div className="notif-modal-body">
              <div className="official-crest-strip">
                <span className="mini-emblem">🏛️</span>
                <span className="gov-inst-title">GOVERNMENT POLYTECHNIC SAKOLI &bull; HOSTEL ADMINISTRATION</span>
              </div>

              <h2 className="modal-notice-title">{selectedNotice.title}</h2>

              <div className="modal-notice-meta">
                <div className="meta-block">
                  <span className="meta-label">Issued By</span>
                  <span className="meta-val">{selectedNotice.postedByName || 'Chief Warden / Principal'}</span>
                </div>
                <div className="meta-block">
                  <span className="meta-label">Target Residents</span>
                  <span className="meta-val">{selectedNotice.hostelName || 'All Hostel Blocks (Boys & Girls)'}</span>
                </div>
                <div className="meta-block">
                  <span className="meta-label">Date Published</span>
                  <span className="meta-val">
                    {new Date(selectedNotice.createdAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
              </div>

              <div className="modal-notice-content">
                {selectedNotice.content.split('\n').map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </div>

              <div className="official-disclaimer-box">
                <span>📋</span>
                <p>
                  This circular constitutes an official hostel notice issued by the authority of Government Polytechnic Sakoli.
                  Residents are expected to comply with instructions by the specified dates.
                </p>
              </div>
            </div>

            <div className="notif-modal-footer">
              <button
                type="button"
                className="btn-print-notice"
                onClick={() => window.print()}
              >
                🖨️ Print Circular
              </button>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setSelectedNotice(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
