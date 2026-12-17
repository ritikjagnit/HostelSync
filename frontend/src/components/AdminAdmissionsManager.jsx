import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { downloadExcel, downloadCsv } from '../utils/exportUtils';
import './AdminAdmissionsManager.css';

const COURSES = [
  'Diploma in Computer Engineering',
  'Diploma in Electrical Engineering',
  'Diploma in Mechanical Engineering',
  'Diploma in Civil Engineering',
  'Diploma in Electronics & Telecommunication'
];

export default function AdminAdmissionsManager({
  apiPrefix = '/api/admin/admissions',
  role = 'ADMIN',
  hostels = []
}) {
  const { authFetch } = useAuth();
  const isAdmin = role === 'ADMIN';

  // Data states
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState({
    totalApplications: 0,
    pendingCount: 0,
    selectedCount: 0,
    admittedCount: 0,
    rejectedCount: 0
  });

  // Filter states
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterGender, setFilterGender] = useState('ALL');
  const [filterCourse, setFilterCourse] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // UI & Loading states
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState('');
  const [feedbackError, setFeedbackError] = useState('');

  // Modals state
  const [reviewApp, setReviewApp] = useState(null);
  const [statusModalApp, setStatusModalApp] = useState(null);
  const [statusAction, setStatusAction] = useState('SELECTED'); // 'SELECTED' | 'REJECTED'
  const [statusRemarks, setStatusRemarks] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  // Admission & Room Allocation Modal state
  const [admitApp, setAdmitApp] = useState(null);
  const [targetHostelId, setTargetHostelId] = useState('');
  const [targetRoomId, setTargetRoomId] = useState('');
  const [availableRooms, setAvailableRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [defaultPassword, setDefaultPassword] = useState('');
  const [slipVerified, setSlipVerified] = useState(true);

  // Slip Verification & Post-Admission Auto-Credential Receipt state
  const [slipTrackId, setSlipTrackId] = useState('');
  const [slipLookupLoading, setSlipLookupLoading] = useState(false);
  const [admittedReceipt, setAdmittedReceipt] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  const formatFloorLabel = (floor) => {
    if (floor === null || floor === undefined) return 'Assigned Floor';
    if (floor === 0) return 'Ground Floor';
    if (floor === 1) return '1st Floor';
    if (floor === 2) return '2nd Floor';
    if (floor === 3) return '3rd Floor';
    return `${floor}th Floor`;
  };

  const handleCopyText = (key, value) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(''), 1800);
  };

  // Yearly Intake Cycle & Automated Merit Engine State
  const [cycleSummary, setCycleSummary] = useState(null);
  const [engineBusy, setEngineBusy] = useState(false);
  const [cycleModalOpen, setCycleModalOpen] = useState(false);
  const [cycleForm, setCycleForm] = useState({
    academicYear: '2026-27',
    admissionsOpen: true,
    admissionStartDate: '',
    admissionLastDate: '',
    boysSeatLimit: 0,
    girlsSeatLimit: 0,
    openQuotaPct: 40,
    obcQuotaPct: 19,
    scQuotaPct: 13,
    stQuotaPct: 7,
    vjntQuotaPct: 11,
    ewsQuotaPct: 10,
    meritListTitle: 'AY 2026-27 First Provisional & Final Hostel Merit List'
  });

  // Clear feedback after delay
  const clearFeedback = () => {
    setFeedbackSuccess('');
    setFeedbackError('');
  };

  // Load Statistics
  const loadStats = useCallback(() => {
    authFetch(`${apiPrefix}/stats`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load admission stats');
        return res.json();
      })
      .then((data) => setStats(data))
      .catch((err) => console.warn('Could not load admission stats:', err.message));
  }, [authFetch, apiPrefix]);

  // Load Cycle Summary & Live Seat Availability
  const loadCycleSummary = useCallback(() => {
    authFetch(`${apiPrefix}/cycle`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setCycleSummary(data);
      })
      .catch((err) => console.warn('Could not load intake cycle summary:', err.message));
  }, [authFetch, apiPrefix]);

  // Load Applications
  const loadApplications = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filterStatus && filterStatus !== 'ALL') params.append('status', filterStatus);
    if (filterGender && filterGender !== 'ALL') params.append('gender', filterGender);
    if (filterCourse && filterCourse !== 'ALL') params.append('course', filterCourse);
    if (searchQuery && searchQuery.trim()) params.append('search', searchQuery.trim());

    authFetch(`${apiPrefix}?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load hostel applications');
        return res.json();
      })
      .then((data) => {
        setApplications(data);
      })
      .catch((err) => {
        setFeedbackError(err.message || 'Error fetching applications');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [authFetch, apiPrefix, filterStatus, filterGender, filterCourse, searchQuery]);

  // Synchronize on mount and filter changes
  useEffect(() => {
    let isMounted = true;
    loadStats();
    loadCycleSummary();

    const params = new URLSearchParams();
    if (filterStatus && filterStatus !== 'ALL') params.append('status', filterStatus);
    if (filterGender && filterGender !== 'ALL') params.append('gender', filterGender);
    if (filterCourse && filterCourse !== 'ALL') params.append('course', filterCourse);
    if (searchQuery && searchQuery.trim()) params.append('search', searchQuery.trim());

    authFetch(`${apiPrefix}?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load hostel applications');
        return res.json();
      })
      .then((data) => {
        if (isMounted) setApplications(data);
      })
      .catch((err) => {
        if (isMounted) setFeedbackError(err.message || 'Error fetching applications');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [authFetch, apiPrefix, filterStatus, filterGender, filterCourse, searchQuery, loadStats, loadCycleSummary]);

  // Fetch Available Rooms for Admission Modal
  const loadAvailableRooms = useCallback((hostelId, preferredRoomId = '') => {
    if (!hostelId) {
      setAvailableRooms([]);
      return;
    }
    setLoadingRooms(true);
    authFetch(`/api/admin/allocations/available-rooms?hostelId=${hostelId}&includeFull=false`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load vacant rooms');
        return res.json();
      })
      .then((rooms) => {
        setAvailableRooms(rooms);
        if (preferredRoomId && rooms.some((r) => String(r.id) === String(preferredRoomId))) {
          setTargetRoomId(String(preferredRoomId));
        } else if (rooms.length > 0) {
          setTargetRoomId(String(rooms[0].id));
        } else {
          setTargetRoomId('');
        }
      })
      .catch((err) => {
        setAvailableRooms([]);
        setTargetRoomId('');
        console.warn('Error loading available rooms:', err.message);
      })
      .finally(() => {
        setLoadingRooms(false);
      });
  }, [authFetch]);

  // Open Admit Modal (pre-fills provisionally allotted Hostel & Room from Merit List if available)
  const handleOpenAdmitModal = (app) => {
    clearFeedback();
    setAdmitApp(app);
    setSlipVerified(true);

    const expectedType = app.gender === 'MALE' ? 'BOYS' : 'GIRLS';
    const matchingHostel =
      (app.allocatedHostelId && hostels.find((h) => String(h.id) === String(app.allocatedHostelId) && h.active)) ||
      hostels.find((h) => h.hostelType === expectedType && h.active) ||
      hostels[0];

    const hId = matchingHostel ? String(matchingHostel.id) : '';
    const preferredRoomId = app.allocatedRoomId ? String(app.allocatedRoomId) : '';
    setTargetHostelId(hId);
    setDefaultPassword('');

    if (hId) {
      loadAvailableRooms(hId, preferredRoomId);
    }
  };

  // Verify student's physical Track ID slip & jump directly to registration confirmation
  const handleVerifySlipLookup = async (e) => {
    e.preventDefault();
    const clean = slipTrackId.trim();
    if (!clean) {
      setFeedbackError('Please enter the Track ID / Application Number printed on the student slip.');
      return;
    }

    setSlipLookupLoading(true);
    clearFeedback();
    try {
      const res = await authFetch(`${apiPrefix}?search=${encodeURIComponent(clean)}`);
      const list = await res.json();
      if (!res.ok) throw new Error(list.message || 'Unable to search Track ID');

      const exact =
        list.find((item) => item.applicationNumber?.toLowerCase() === clean.toLowerCase()) ||
        list.find((item) => item.enrollmentNumber?.toLowerCase() === clean.toLowerCase()) ||
        list[0];

      if (!exact) {
        throw new Error(`No application found matching Track ID or Enrollment "${clean}".`);
      }

      if (exact.status === 'ADMITTED') {
        setFeedbackSuccess(
          `${exact.fullName} (${exact.applicationNumber}) is already ADMITTED to ${exact.allocatedHostelName || 'Hostel'} (${formatFloorLabel(exact.allocatedRoomFloor)} • Room ${exact.allocatedRoomNumber}).`
        );
        setReviewApp(exact);
        return;
      }

      if (exact.status === 'REJECTED') {
        throw new Error(`Application ${exact.applicationNumber} (${exact.fullName}) is marked REJECTED.`);
      }

      setSlipTrackId('');
      handleOpenAdmitModal(exact);
    } catch (err) {
      setFeedbackError(err.message || 'Track ID slip verification failed.');
    } finally {
      setSlipLookupLoading(false);
    }
  };

  // Submit Admission (Allocate Room, Register Student, Auto-Generate & Email Credentials)
  const handleSubmitAdmission = async (e) => {
    e.preventDefault();
    if (!admitApp || !targetRoomId) {
      setFeedbackError('Please select a valid vacant room to finalize hostel admission.');
      return;
    }
    if (!slipVerified) {
      setFeedbackError('Please confirm verification of the candidate Track ID Reporting Slip & documents.');
      return;
    }

    setActionLoading(true);
    clearFeedback();

    try {
      const res = await authFetch(`${apiPrefix}/${admitApp.id}/admit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: parseInt(targetRoomId, 10),
          defaultPassword: defaultPassword.trim() || null
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to complete admission.');
      }

      setFeedbackSuccess(
        `Registered & Admitted! ${data.fullName} allotted ${data.allocatedHostelName}, ${formatFloorLabel(data.allocatedRoomFloor)}, Room ${data.allocatedRoomNumber}. Username: ${data.generatedUsername || data.email}.`
      );
      setAdmitApp(null);
      setAdmittedReceipt(data);
      loadStats();
      loadApplications();
      loadCycleSummary();
    } catch (err) {
      setFeedbackError(err.message || 'Error admitting student.');
    } finally {
      setActionLoading(false);
    }
  };

  // Submit Status Change (Select / Reject)
  const handleSubmitStatus = async (e) => {
    e.preventDefault();
    if (!statusModalApp) return;

    setActionLoading(true);
    clearFeedback();

    try {
      const res = await authFetch(`${apiPrefix}/${statusModalApp.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: statusAction,
          rejectionReason: statusAction === 'REJECTED' ? rejectionReason.trim() : null,
          remarks: statusRemarks.trim() || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to update review status.');
      }

      const actionText = statusAction === 'SELECTED' ? 'SHORTLISTED / SELECTED' : 'REJECTED';
      const mailNote =
        statusAction === 'SELECTED' && data.credentialEmailMessage
          ? ` — ${data.credentialEmailMessage}`
          : '';
      setFeedbackSuccess(`Application ${data.applicationNumber} (${data.fullName}) updated to ${actionText}${mailNote}`);
      setStatusModalApp(null);
      loadStats();
      loadApplications();
    } catch (err) {
      setFeedbackError(err.message || 'Error updating status.');
    } finally {
      setActionLoading(false);
    }
  };

  // Open Cycle Config Modal
  const openCycleModal = () => {
    clearFeedback();
    if (cycleSummary) {
      setCycleForm({
        academicYear: cycleSummary.academicYear || '2026-27',
        admissionsOpen: Boolean(cycleSummary.admissionsOpen),
        admissionStartDate: cycleSummary.admissionStartDate || '',
        admissionLastDate: cycleSummary.admissionLastDate || '',
        boysSeatLimit: cycleSummary.boysSeatLimit ?? 0,
        girlsSeatLimit: cycleSummary.girlsSeatLimit ?? 0,
        openQuotaPct: cycleSummary.openQuotaPct ?? 40,
        obcQuotaPct: cycleSummary.obcQuotaPct ?? 19,
        scQuotaPct: cycleSummary.scQuotaPct ?? 13,
        stQuotaPct: cycleSummary.stQuotaPct ?? 7,
        vjntQuotaPct: cycleSummary.vjntQuotaPct ?? 11,
        ewsQuotaPct: cycleSummary.ewsQuotaPct ?? 10,
        meritListTitle: cycleSummary.meritListTitle || 'AY 2026-27 First Provisional & Final Hostel Merit List'
      });
    }
    setCycleModalOpen(true);
  };

  const quotaSum =
    Number(cycleForm.openQuotaPct || 0) +
    Number(cycleForm.obcQuotaPct || 0) +
    Number(cycleForm.scQuotaPct || 0) +
    Number(cycleForm.stQuotaPct || 0) +
    Number(cycleForm.vjntQuotaPct || 0) +
    Number(cycleForm.ewsQuotaPct || 0);

  // Save Cycle Config
  const handleSaveCycleConfig = async (e) => {
    e.preventDefault();
    if (quotaSum !== 100) {
      setFeedbackError(`Reservation percentages must equal exactly 100% (currently ${quotaSum}%).`);
      return;
    }
    if (cycleForm.admissionStartDate && cycleForm.admissionLastDate && cycleForm.admissionLastDate < cycleForm.admissionStartDate) {
      setFeedbackError('Admission Last Date cannot be earlier than Admission Start Date.');
      return;
    }

    setEngineBusy(true);
    clearFeedback();
    try {
      const res = await authFetch('/api/admin/admissions/cycle', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          academicYear: cycleForm.academicYear.trim(),
          admissionsOpen: Boolean(cycleForm.admissionsOpen),
          admissionStartDate: cycleForm.admissionStartDate || null,
          admissionLastDate: cycleForm.admissionLastDate || null,
          boysSeatLimit: Number(cycleForm.boysSeatLimit || 0),
          girlsSeatLimit: Number(cycleForm.girlsSeatLimit || 0),
          openQuotaPct: Number(cycleForm.openQuotaPct || 0),
          obcQuotaPct: Number(cycleForm.obcQuotaPct || 0),
          scQuotaPct: Number(cycleForm.scQuotaPct || 0),
          stQuotaPct: Number(cycleForm.stQuotaPct || 0),
          vjntQuotaPct: Number(cycleForm.vjntQuotaPct || 0),
          ewsQuotaPct: Number(cycleForm.ewsQuotaPct || 0),
          meritListTitle: cycleForm.meritListTitle.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update intake configuration');
      setCycleSummary(data);
      setCycleModalOpen(false);
      setFeedbackSuccess('Admission intake limits & DTE reservation rules updated successfully.');
    } catch (err) {
      setFeedbackError(err.message);
    } finally {
      setEngineBusy(false);
    }
  };

  // Run Automated Merit & Category Engine
  const handleGenerateMeritList = async () => {
    setEngineBusy(true);
    clearFeedback();
    try {
      const res = await authFetch(`${apiPrefix}/generate-merit-list`, {
        method: 'POST'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to auto-generate merit list');
      setFeedbackSuccess(data.summaryMessage || 'Automated merit list generated successfully!');
      loadStats();
      loadCycleSummary();
      loadApplications();
    } catch (err) {
      setFeedbackError(err.message);
    } finally {
      setEngineBusy(false);
    }
  };

  // Publish / Unpublish Final Merit List to Public Portal
  const handleTogglePublishMerit = async (publishState) => {
    setEngineBusy(true);
    clearFeedback();
    try {
      const res = await authFetch('/api/admin/admissions/publish-merit-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          published: publishState,
          meritListTitle: cycleSummary?.meritListTitle || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update merit publication state');
      setCycleSummary(data);
      setFeedbackSuccess(
        publishState
          ? 'Final Merit List PUBLISHED! Students can now open the HostelSync landing portal and check their name & rank.'
          : 'Merit List moved back to Draft mode (hidden from public landing page).'
      );
    } catch (err) {
      setFeedbackError(err.message);
    } finally {
      setEngineBusy(false);
    }
  };

  const buildSpreadsheetExport = () => {
    const headers = [
      'Rank',
      'Application No',
      'Enrollment No',
      'Full Name',
      'Email',
      'Phone',
      'Course',
      'Semester',
      'Gender / Block',
      'Category',
      'Merit %',
      'Distance (km)',
      'Allotted Quota',
      'Status',
      'Allotted Hostel / Floor / Room'
    ];
    const rows = applications.map((a) => [
      a.meritRank != null ? `#${a.meritRank}` : '-',
      a.applicationNumber,
      a.enrollmentNumber,
      a.fullName,
      a.email,
      a.phone,
      a.course,
      a.semester,
      a.gender === 'MALE' ? 'Sahyadri (Boys)' : 'Jijau (Girls)',
      a.category,
      a.meritPercentage,
      a.distanceFromCollege,
      a.allottedQuota || '-',
      a.status,
      a.allocatedRoomNumber
        ? `${a.allocatedHostelName || ''} (${formatFloorLabel(a.allocatedRoomFloor)}, Rm ${a.allocatedRoomNumber})`
        : '-'
    ]);
    return { headers, rows };
  };

  const handleExportApplicantsExcel = () => {
    const { headers, rows } = buildSpreadsheetExport();
    downloadExcel(
      `GPSakoli_Hostel_Admissions_${cycleSummary?.academicYear || '2026-27'}`,
      `Hostel Admission Merit & Applicant Ledger (${cycleSummary?.academicYear || '2026-27'})`,
      'Merit & Reservation Scrutiny',
      headers,
      rows,
      [
        { label: 'Total Applicants', value: applications.length },
        { label: 'Boys Vacant Beds', value: cycleSummary?.boysVacantBeds ?? '-' },
        { label: 'Girls Vacant Beds', value: cycleSummary?.girlsVacantBeds ?? '-' },
        { label: 'List Status', value: cycleSummary?.meritListPublished ? 'PUBLISHED' : 'DRAFT' }
      ]
    );
  };

  const handleExportApplicantsCsv = () => {
    const { headers, rows } = buildSpreadsheetExport();
    downloadCsv(`GPSakoli_Hostel_Admissions_${cycleSummary?.academicYear || '2026-27'}`, headers, rows);
  };

  return (
    <div className="adm-manager-root">
      {/* Feedback Alerts */}
      {feedbackSuccess && (
        <div className="adm-mgr-alert success" role="alert">
          <span className="adm-mgr-icon">&#10003;</span>
          <div>{feedbackSuccess}</div>
          <button className="adm-mgr-close" onClick={() => setFeedbackSuccess('')}>&times;</button>
        </div>
      )}

      {feedbackError && (
        <div className="adm-mgr-alert error" role="alert">
          <span className="adm-mgr-icon">&#9888;</span>
          <div>{feedbackError}</div>
          <button className="adm-mgr-close" onClick={() => setFeedbackError('')}>&times;</button>
        </div>
      )}

      {/* Header Banner */}
      <div className="adm-mgr-header">
        <div>
          <div className="adm-mgr-badge">
            <span className="adm-mgr-flag"></span>
            <span>HOSTEL ADMISSION &amp; SCRUTINY DESK</span>
          </div>
          <h2 className="adm-mgr-title">Student Hostel Registrations &amp; Merit Selection</h2>
          <p className="adm-mgr-subtitle">
            Review incoming student registration applications, evaluate merit and district distance, select shortlisted candidates, and admit them to vacant hostel rooms.
          </p>
        </div>
        <button
          type="button"
          className="adm-btn adm-btn-secondary"
          onClick={() => {
            loadStats();
            loadApplications();
          }}
          disabled={loading}
        >
          &#8635; Refresh Records
        </button>
      </div>

      {/* Stat Cards Strip */}
      <div className="adm-mgr-stats-grid">
        <div className="adm-mgr-stat-card total" onClick={() => setFilterStatus('ALL')}>
          <div className="adm-mgr-stat-val">{stats.totalApplications}</div>
          <div className="adm-mgr-stat-lbl">Total Registrations</div>
          <div className="adm-mgr-stat-sub">Across all courses</div>
        </div>

        <div className="adm-mgr-stat-card pending" onClick={() => setFilterStatus('PENDING')}>
          <div className="adm-mgr-stat-val">{stats.pendingCount}</div>
          <div className="adm-mgr-stat-lbl">Pending Scrutiny</div>
          <div className="adm-mgr-stat-sub">Awaiting In-Charge Review</div>
        </div>

        <div className="adm-mgr-stat-card selected" onClick={() => setFilterStatus('SELECTED')}>
          <div className="adm-mgr-stat-val">{stats.selectedCount}</div>
          <div className="adm-mgr-stat-lbl">Shortlisted / Selected</div>
          <div className="adm-mgr-stat-sub">Ready for Room Allotment</div>
        </div>

        <div className="adm-mgr-stat-card admitted" onClick={() => setFilterStatus('ADMITTED')}>
          <div className="adm-mgr-stat-val">{stats.admittedCount}</div>
          <div className="adm-mgr-stat-lbl">Final Admitted</div>
          <div className="adm-mgr-stat-sub">Rooms &amp; Logins Activated</div>
        </div>

        <div className="adm-mgr-stat-card rejected" onClick={() => setFilterStatus('REJECTED')}>
          <div className="adm-mgr-stat-val">{stats.rejectedCount}</div>
          <div className="adm-mgr-stat-lbl">Not Selected</div>
          <div className="adm-mgr-stat-sub">Criteria / Distance</div>
        </div>
      </div>

      {/* Automated Merit & Live Seat Availability Control Panel */}
      <div className="adm-engine-card">
        <div className="adm-engine-top">
          <div>
            <div className="adm-engine-badge">
              <span>AUTOMATED MERIT &amp; RESERVATION ENGINE &bull; AY {cycleSummary?.academicYear || '2026-27'}</span>
            </div>
            <h3 className="adm-engine-title">
              {cycleSummary?.meritListTitle || 'Yearly Hostel Seat Intake & Merit Allotment'}
            </h3>
            <p className="adm-engine-sub">
              Quotas: OPEN {cycleSummary?.openQuotaPct ?? 40}% &bull; OBC {cycleSummary?.obcQuotaPct ?? 19}% &bull; SC {cycleSummary?.scQuotaPct ?? 13}% &bull; ST {cycleSummary?.stQuotaPct ?? 7}% &bull; VJNT/NT {cycleSummary?.vjntQuotaPct ?? 11}% &bull; EWS {cycleSummary?.ewsQuotaPct ?? 10}%
            </p>
          </div>
          <span className={`adm-pub-pill ${cycleSummary?.meritListPublished ? 'published' : 'draft'}`}>
            {cycleSummary?.meritListPublished ? 'PUBLISHED TO PORTAL' : 'DRAFT (NOT PUBLIC)'}
          </span>
        </div>

        <div className="adm-engine-metrics">
          <div className="adm-engine-box">
            <span className="box-lbl">Sahyadri Boys Hostel</span>
            <span className="box-val">{cycleSummary?.boysVacantBeds ?? 0} Beds Vacant</span>
            <span className="box-sub">
              {cycleSummary?.boysApplicantsCount ?? 0} Boys Applied &bull; Total Capacity {cycleSummary?.boysTotalBeds ?? 0}
              {cycleSummary?.boysSeatLimit > 0 ? ` (Intake Limit: ${cycleSummary.boysSeatLimit})` : ''}
            </span>
          </div>

          <div className="adm-engine-box">
            <span className="box-lbl">Jijau Girls Hostel</span>
            <span className="box-val">{cycleSummary?.girlsVacantBeds ?? 0} Beds Vacant</span>
            <span className="box-sub">
              {cycleSummary?.girlsApplicantsCount ?? 0} Girls Applied &bull; Total Capacity {cycleSummary?.girlsTotalBeds ?? 0}
              {cycleSummary?.girlsSeatLimit > 0 ? ` (Intake Limit: ${cycleSummary.girlsSeatLimit})` : ''}
            </span>
          </div>

          <div className="adm-engine-box">
            <span className="box-lbl">Admission Window &amp; Deadline</span>
            <span className="box-val">
              {cycleSummary?.submissionOpenNow === false ? 'Closed / Expired' : 'Forms Open'}
            </span>
            <span className="box-sub">
              {cycleSummary?.admissionStartDate || cycleSummary?.admissionLastDate
                ? `${cycleSummary.admissionStartDate || 'Immediate'} to ${cycleSummary.admissionLastDate || 'No Deadline'}`
                : 'No fixed start/last date set yet'}
            </span>
          </div>
        </div>

        <div className="adm-engine-actions">
          {isAdmin && (
            <button
              type="button"
              className="adm-eng-btn config"
              onClick={openCycleModal}
              disabled={engineBusy}
            >
              Configure Intake &amp; Quotas
            </button>
          )}
          <button
            type="button"
            className="adm-eng-btn merit"
            onClick={handleGenerateMeritList}
            disabled={engineBusy || applications.length === 0}
          >
            {engineBusy ? 'Processing...' : 'Auto-Generate Merit List'}
          </button>
          {isAdmin && (
            <button
              type="button"
              className={`adm-eng-btn ${cycleSummary?.meritListPublished ? 'unpublish' : 'publish'}`}
              onClick={() => handleTogglePublishMerit(!cycleSummary?.meritListPublished)}
              disabled={engineBusy}
            >
              {cycleSummary?.meritListPublished ? 'Unpublish List' : 'Publish Final List to Portal'}
            </button>
          )}
          <button
            type="button"
            className="adm-eng-btn excel"
            onClick={handleExportApplicantsExcel}
            disabled={applications.length === 0}
          >
            Export Excel (.xls)
          </button>
          <button
            type="button"
            className="adm-eng-btn csv"
            onClick={handleExportApplicantsCsv}
            disabled={applications.length === 0}
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Reporting Slip Verification Desk */}
      <form onSubmit={handleVerifySlipLookup} className="adm-slip-desk-card">
        <div className="adm-slip-desk-info">
          <span className="adm-slip-desk-badge">PHYSICAL REPORTING DESK</span>
          <h4>Verify Student Track ID Slip &amp; Complete Registration</h4>
          <p>Enter the Track ID from the student&apos;s printed Merit Reporting Slip to verify documents, confirm room allotment, and auto-send Student Portal login credentials.</p>
        </div>
        <div className="adm-slip-desk-form">
          <input
            type="text"
            placeholder="Enter Track ID / App No (e.g. HSA-2026-7604)"
            value={slipTrackId}
            onChange={(e) => setSlipTrackId(e.target.value)}
          />
          <button type="submit" className="adm-btn adm-btn-primary" disabled={slipLookupLoading}>
            {slipLookupLoading ? 'Searching...' : 'Verify Slip & Register Student'}
          </button>
        </div>
      </form>

      {/* Filter & Search Bar */}
      <div className="adm-mgr-filters-card">
        <div className="adm-mgr-filter-group">
          <label htmlFor="filter-search">Search Applicant</label>
          <input
            type="text"
            id="filter-search"
            placeholder="Name, App No, Enrollment..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="adm-mgr-filter-group">
          <label htmlFor="filter-status">Review Status</label>
          <select
            id="filter-status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending Scrutiny</option>
            <option value="SELECTED">Shortlisted / Selected</option>
            <option value="ADMITTED">Officially Admitted</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div className="adm-mgr-filter-group">
          <label htmlFor="filter-gender">Gender &amp; Block</label>
          <select
            id="filter-gender"
            value={filterGender}
            onChange={(e) => setFilterGender(e.target.value)}
          >
            <option value="ALL">All Blocks</option>
            <option value="MALE">Boys Hostel (Sahyadri)</option>
            <option value="FEMALE">Girls Hostel (Jijau)</option>
          </select>
        </div>

        <div className="adm-mgr-filter-group">
          <label htmlFor="filter-course">Course / Department</label>
          <select
            id="filter-course"
            value={filterCourse}
            onChange={(e) => setFilterCourse(e.target.value)}
          >
            <option value="ALL">All Departments</option>
            {COURSES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="adm-mgr-filter-actions">
          <button
            type="button"
            className="adm-btn adm-btn-secondary"
            onClick={() => {
              setSearchQuery('');
              setFilterStatus('ALL');
              setFilterGender('ALL');
              setFilterCourse('ALL');
            }}
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Applications Data Table */}
      <div className="adm-mgr-table-card">
        <div className="adm-mgr-table-header">
          <h3>Registered Candidates ({applications.length})</h3>
          <span className="adm-mgr-sort-hint">Sorted by Merit Rank &amp; Distance</span>
        </div>

        {loading ? (
          <div className="adm-mgr-loading">
            <span className="adm-spinner" style={{ width: 28, height: 28, borderColor: '#cbd5e1', borderTopColor: '#0a2540' }}></span>
            <p>Loading hostel registration pool...</p>
          </div>
        ) : applications.length === 0 ? (
          <div className="adm-mgr-empty">
            <div className="adm-empty-icon">&#128221;</div>
            <h4>No registration records found</h4>
            <p>No student applications match the selected status or search criteria.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="adm-mgr-table">
              <thead>
                <tr>
                  <th>App # &amp; Date</th>
                  <th>Student Details</th>
                  <th>Course &amp; Sem</th>
                  <th>Block</th>
                  <th>Merit &amp; Quota</th>
                  <th>Home &amp; Distance</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.id} className={`adm-row-${app.status.toLowerCase()}`}>
                    <td>
                      <strong className="adm-app-code">{app.applicationNumber}</strong>
                      <div className="adm-date-sub">
                        {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString('en-IN') : 'N/A'}
                      </div>
                    </td>
                    <td>
                      <div className="adm-student-name">{app.fullName}</div>
                      <div className="adm-student-sub">
                        <span>{app.enrollmentNumber}</span> &bull; <span>{app.phone}</span>
                      </div>
                    </td>
                    <td>
                      <div className="adm-course-name">{app.course}</div>
                      <span className="badge badge-secondary">Sem {app.semester}</span>
                    </td>
                    <td>
                      <span className={`adm-block-pill ${app.gender === 'MALE' ? 'boys' : 'girls'}`}>
                        {app.gender === 'MALE' ? 'Sahyadri (Boys)' : 'Jijau (Girls)'}
                      </span>
                    </td>
                    <td>
                      <div className="adm-merit-val">
                        {app.meritRank != null && (
                          <span className="adm-rank-chip">#{app.meritRank}</span>
                        )}
                        {app.meritPercentage}%
                      </div>
                      <span className="adm-cat-tag">{app.category}</span>
                      {app.allottedQuota && (
                        <div style={{ marginTop: '0.25rem' }}>
                          <span className={`adm-quota-chip ${app.allottedQuota === 'WAITLIST' ? 'waitlist' : ''}`}>
                            {app.allottedQuota}
                          </span>
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="adm-dist-val">{app.distanceFromCollege} km</div>
                      <div className="adm-home-sub" title={app.homeAddress}>{app.homeAddress}</div>
                    </td>
                    <td>
                      <span className={`adm-status-badge ${app.status.toLowerCase()}`}>
                        {app.status === 'SELECTED' && '✓ SHORTLISTED'}
                        {app.status === 'ADMITTED' && '★ ADMITTED'}
                        {app.status === 'PENDING' && '⏳ PENDING'}
                        {app.status === 'REJECTED' && '✕ REJECTED'}
                      </span>
                      {app.allocatedRoomNumber && (
                        <div className="adm-room-mini-tag">
                          {formatFloorLabel(app.allocatedRoomFloor)} &bull; Rm {app.allocatedRoomNumber}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="adm-action-btn-group">
                        {/* View Details */}
                        <button
                          type="button"
                          className="adm-action-btn view"
                          title="View Application Details"
                          onClick={() => setReviewApp(app)}
                        >
                          Review
                        </button>

                        {/* If PENDING: Select or Reject */}
                        {app.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              className="adm-action-btn select"
                              title="Shortlist for Admission"
                              onClick={() => {
                                setStatusModalApp(app);
                                setStatusAction('SELECTED');
                                setStatusRemarks('Selected on merit criteria');
                                setRejectionReason('');
                              }}
                            >
                              Select
                            </button>
                            <button
                              type="button"
                              className="adm-action-btn reject"
                              title="Reject Application"
                              onClick={() => {
                                setStatusModalApp(app);
                                setStatusAction('REJECTED');
                                setRejectionReason('Does not meet merit/distance criteria');
                                setStatusRemarks('');
                              }}
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {/* If SELECTED or PENDING: Confirm Slip & Register / Admit */}
                        {(app.status === 'SELECTED' || app.status === 'PENDING') && (
                          <button
                            type="button"
                            className="adm-action-btn admit"
                            title="Verify Track ID Slip, Confirm Room & Generate Login Credentials"
                            onClick={() => handleOpenAdmitModal(app)}
                          >
                            {app.status === 'SELECTED' ? 'Confirm Slip & Admit' : 'Admit'}
                          </button>
                        )}

                        {/* If ADMITTED: Room Badge */}
                        {app.status === 'ADMITTED' && (
                          <span className="adm-admitted-label" title={`${formatFloorLabel(app.allocatedRoomFloor)} • Room ${app.allocatedRoomNumber}`}>
                            {formatFloorLabel(app.allocatedRoomFloor)} &bull; Rm {app.allocatedRoomNumber}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL 1: VIEW FULL DETAILS */}
      {reviewApp && (
        <div className="adm-modal-backdrop" onClick={() => setReviewApp(null)}>
          <div className="adm-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <div className="adm-header-badge">
                <span className="adm-flag-strip"></span>
                <span>CANDIDATE ADMISSION PROFILE &bull; {reviewApp.applicationNumber}</span>
              </div>
              <button className="adm-close-btn" onClick={() => setReviewApp(null)}>&times;</button>
              <h2 className="adm-title">{reviewApp.fullName}</h2>
              <p className="adm-subtitle">{reviewApp.course} &bull; Semester {reviewApp.semester}</p>
            </div>
            <div className="adm-modal-body">
              <div className="adm-receipt-grid">
                <div className="adm-receipt-item">
                  <span className="adm-label">Enrollment Number:</span>
                  <span className="adm-val">{reviewApp.enrollmentNumber}</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Contact Email:</span>
                  <span className="adm-val">{reviewApp.email}</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Student Phone:</span>
                  <span className="adm-val">{reviewApp.phone}</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Gender &amp; Block:</span>
                  <span className="adm-val">
                    {reviewApp.gender === 'MALE' ? 'Male (Sahyadri Boys Hostel)' : 'Female (Jijau Girls Hostel)'}
                  </span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Merit Marks (%):</span>
                  <span className="adm-val">{reviewApp.meritPercentage}%</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Category:</span>
                  <span className="adm-val">{reviewApp.category}</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Parent / Guardian:</span>
                  <span className="adm-val">{reviewApp.parentName}</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Parent Phone:</span>
                  <span className="adm-val">{reviewApp.parentPhone}</span>
                </div>
                <div className="adm-receipt-item full-width">
                  <span className="adm-label">Permanent Address:</span>
                  <span className="adm-val">{reviewApp.homeAddress}</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Distance from Sakoli:</span>
                  <span className="adm-val">{reviewApp.distanceFromCollege} km</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Application Status:</span>
                  <span className="adm-val"><strong>{reviewApp.status}</strong></span>
                </div>
              </div>

              {reviewApp.remarks && (
                <div className="adm-receipt-instructions" style={{ marginTop: '1rem' }}>
                  <h4>Applicant Remarks:</h4>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#475569' }}>{reviewApp.remarks}</p>
                </div>
              )}

              {reviewApp.status === 'ADMITTED' && (
                <div className="adm-admitted-box">
                  <h4>Official Admission Record</h4>
                  <p><strong>Hostel:</strong> {reviewApp.allocatedHostelName}</p>
                  <p><strong>Floor &amp; Room:</strong> {formatFloorLabel(reviewApp.allocatedRoomFloor)} &bull; Room {reviewApp.allocatedRoomNumber}</p>
                  <p><strong>Admitted By:</strong> {reviewApp.reviewedBy}</p>
                </div>
              )}

              {reviewApp.status === 'SELECTED' && reviewApp.allocatedRoomNumber && (
                <div className="adm-provisional-banner" style={{ marginTop: '1rem' }}>
                  <strong>Merit List Provisional Room Allotment:</strong>{' '}
                  {reviewApp.allocatedHostelName} &bull; {formatFloorLabel(reviewApp.allocatedRoomFloor)} &bull; Room {reviewApp.allocatedRoomNumber}
                </div>
              )}

              <div className="adm-form-footer">
                <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setReviewApp(null)}>
                  Close
                </button>
                {reviewApp.status !== 'ADMITTED' && (
                  <button
                    type="button"
                    className="adm-btn adm-btn-primary"
                    onClick={() => {
                      const appToAdmit = reviewApp;
                      setReviewApp(null);
                      handleOpenAdmitModal(appToAdmit);
                    }}
                  >
                    &#128716; Proceed to Room Admission
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: STATUS UPDATE (SELECT / REJECT) */}
      {statusModalApp && (
        <div className="adm-modal-backdrop" onClick={() => setStatusModalApp(null)}>
          <div className="adm-modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <button className="adm-close-btn" onClick={() => setStatusModalApp(null)}>&times;</button>
              <h2 className="adm-title">
                {statusAction === 'SELECTED' ? '✓ Shortlist Candidate for Admission' : '✕ Reject Application'}
              </h2>
              <p className="adm-subtitle">
                {statusModalApp.fullName} &bull; {statusModalApp.applicationNumber}
              </p>
            </div>
            <form onSubmit={handleSubmitStatus} className="adm-modal-body">
              <div className="adm-receipt-grid" style={{ marginBottom: '1rem' }}>
                <div className="adm-receipt-item">
                  <span className="adm-label">Qualifying Merit:</span>
                  <span className="adm-val">{statusModalApp.meritPercentage}%</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Distance:</span>
                  <span className="adm-val">{statusModalApp.distanceFromCollege} km</span>
                </div>
              </div>

              {statusAction === 'REJECTED' && (
                <div className="adm-form-group" style={{ marginBottom: '1rem' }}>
                  <label htmlFor="modal-rejection">Rejection Reason *</label>
                  <input
                    type="text"
                    id="modal-rejection"
                    required
                    placeholder="e.g. Merit below cutoff, Local resident < 10km"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                  />
                </div>
              )}

              <div className="adm-form-group">
                <label htmlFor="modal-remarks">Hostel In-Charge Remarks (Optional)</label>
                <input
                  type="text"
                  id="modal-remarks"
                  placeholder="e.g. Merit verified with DTE marksheet"
                  value={statusRemarks}
                  onChange={(e) => setStatusRemarks(e.target.value)}
                />
              </div>

              <div className="adm-form-footer">
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary"
                  onClick={() => setStatusModalApp(null)}
                  disabled={actionLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`adm-btn ${statusAction === 'SELECTED' ? 'adm-btn-primary' : 'adm-btn-outline'}`}
                  disabled={actionLoading}
                >
                  {actionLoading ? <span className="adm-spinner"></span> : `Confirm ${statusAction}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: VERIFY REPORTING SLIP, CONFIRM ROOM & AUTO-GENERATE CREDENTIALS */}
      {admitApp && (
        <div className="adm-modal-backdrop" onClick={() => setAdmitApp(null)}>
          <div className="adm-modal-card" style={{ maxWidth: 660 }} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <div className="adm-header-badge">
                <span className="adm-flag-strip"></span>
                <span>VERIFY REPORTING SLIP &bull; TRACK ID: {admitApp.applicationNumber}</span>
              </div>
              <button className="adm-close-btn" onClick={() => setAdmitApp(null)}>&times;</button>
              <h2 className="adm-title">Confirm Final Hostel Admission &amp; Register Account</h2>
              <p className="adm-subtitle">
                {admitApp.fullName} ({admitApp.enrollmentNumber}) &bull; {admitApp.gender === 'MALE' ? 'Male (Boys Hostel)' : 'Female (Girls Hostel)'}
              </p>
            </div>

            <form onSubmit={handleSubmitAdmission} className="adm-modal-body">
              {admitApp.allocatedRoomNumber && (
                <div className="adm-provisional-banner">
                  <strong>Merit List Provisional Room Allotment:</strong>{' '}
                  {admitApp.allocatedHostelName || 'Assigned Hostel'} &bull;{' '}
                  {formatFloorLabel(admitApp.allocatedRoomFloor)} &bull; Room {admitApp.allocatedRoomNumber}
                </div>
              )}

              <div className="adm-form-row">
                <div className="adm-form-group">
                  <label htmlFor="admit-hostel">Confirmed Hostel Block *</label>
                  <select
                    id="admit-hostel"
                    value={targetHostelId}
                    onChange={(e) => {
                      const hId = e.target.value;
                      setTargetHostelId(hId);
                      loadAvailableRooms(hId);
                    }}
                    required
                  >
                    {hostels
                      .filter((h) => h.active)
                      .map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.hostelType === 'BOYS' ? 'Boys' : 'Girls'})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="adm-form-group">
                  <label htmlFor="admit-room">Confirm Floor &amp; Room *</label>
                  {loadingRooms ? (
                    <div style={{ padding: '0.6rem', color: '#64748b', fontSize: '0.85rem' }}>
                      <span className="adm-spinner" style={{ width: 14, height: 14, borderColor: '#94a3b8', borderTopColor: '#0a2540' }}></span> Loading rooms...
                    </div>
                  ) : availableRooms.length === 0 ? (
                    <div style={{ padding: '0.6rem', color: '#ef4444', fontSize: '0.85rem', fontWeight: 600 }}>
                      No vacant rooms available in this block!
                    </div>
                  ) : (
                    <select
                      id="admit-room"
                      value={targetRoomId}
                      onChange={(e) => setTargetRoomId(e.target.value)}
                      required
                    >
                      {availableRooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          Room {r.roomNumber} ({formatFloorLabel(r.floor)} &bull; {r.currentOccupancy || 0}/{r.capacity} beds)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <label className="adm-slip-verify-check">
                <input
                  type="checkbox"
                  checked={slipVerified}
                  onChange={(e) => setSlipVerified(e.target.checked)}
                />
                <span>
                  I confirm that <strong>{admitApp.fullName}</strong> reported in person with Track ID Reporting Slip <strong>{admitApp.applicationNumber}</strong> and original documents.
                </span>
              </label>

              <div className="adm-form-group" style={{ marginTop: '0.85rem' }}>
                <label htmlFor="admit-password">
                  Custom Password Override (Optional — leave blank to auto-generate)
                </label>
                <input
                  type="text"
                  id="admit-password"
                  value={defaultPassword}
                  onChange={(e) => setDefaultPassword(e.target.value)}
                  placeholder="Leave blank to auto-generate secure password (recommended)"
                />
                <span style={{ fontSize: '0.76rem', color: '#475569' }}>
                  System automatically creates a unique <strong>Student Username</strong> &amp; Password and sends login credentials to <strong>{admitApp.email}</strong>.
                </span>
              </div>

              <div className="adm-receipt-instructions" style={{ marginTop: '1rem' }}>
                <h4>Automated Final Registration Actions:</h4>
                <ol>
                  <li>Confirms final bed &amp; room allocation (<code>ACTIVE</code>) on the verified floor and room.</li>
                  <li>Generates unique <strong>Username</strong> + Password with <code>ROLE_STUDENT</code> access.</li>
                  <li>Emails credentials to <strong>{admitApp.email}</strong> and displays an official login slip.</li>
                </ol>
              </div>

              <div className="adm-form-footer">
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary"
                  onClick={() => setAdmitApp(null)}
                  disabled={actionLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="adm-btn adm-btn-primary"
                  disabled={actionLoading || availableRooms.length === 0 || !slipVerified}
                >
                  {actionLoading ? (
                    <>
                      <span className="adm-spinner"></span>
                      Registering &amp; Sending Credentials...
                    </>
                  ) : (
                    'Confirm Admission & Send Login Email'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: ADMISSION CREDENTIALS & EMAIL DISPATCH RECEIPT */}
      {admittedReceipt && (
        <div className="adm-modal-backdrop" onClick={() => setAdmittedReceipt(null)}>
          <div className="adm-modal-card adm-creds-printable" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <div className="adm-header-badge">
                <span className="adm-flag-strip"></span>
                <span>OFFICIAL ADMISSION REGISTERED &bull; {admittedReceipt.applicationNumber}</span>
              </div>
              <button className="adm-close-btn adm-no-print" onClick={() => setAdmittedReceipt(null)}>&times;</button>
              <h2 className="adm-title">Student Account Activated &amp; Room Confirmed</h2>
              <p className="adm-subtitle">
                {admittedReceipt.fullName} ({admittedReceipt.enrollmentNumber})
              </p>
            </div>

            <div className="adm-modal-body">
              <div className={`adm-email-dispatch-banner ${admittedReceipt.credentialEmailSent ? 'sent' : 'logged'}`}>
                <strong>{admittedReceipt.credentialEmailSent ? '✓ Email Sent to Inbox:' : 'ℹ Credential Dispatch Status:'}</strong>{' '}
                {admittedReceipt.credentialEmailMessage}
              </div>

              <div className="adm-receipt-grid" style={{ marginTop: '0.9rem' }}>
                <div className="adm-receipt-item">
                  <span className="adm-label">Allocated Hostel:</span>
                  <span className="adm-val">{admittedReceipt.allocatedHostelName}</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Floor &amp; Room Number:</span>
                  <span className="adm-val">
                    {formatFloorLabel(admittedReceipt.allocatedRoomFloor)} &bull; Room {admittedReceipt.allocatedRoomNumber}
                  </span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Student Email:</span>
                  <span className="adm-val">{admittedReceipt.email}</span>
                </div>
                <div className="adm-receipt-item">
                  <span className="adm-label">Merit Rank / Quota:</span>
                  <span className="adm-val">
                    {admittedReceipt.meritRank ? `#${admittedReceipt.meritRank} • ` : ''}
                    {admittedReceipt.allottedQuota || 'CONFIRMED'}
                  </span>
                </div>
              </div>

              <div className="adm-creds-box">
                <div className="adm-creds-box-title">AUTO-GENERATED STUDENT PORTAL LOGIN CREDENTIALS</div>
                <div className="adm-creds-row">
                  <div>
                    <span className="lbl">Login Username</span>
                    <code>{admittedReceipt.generatedUsername}</code>
                  </div>
                  <button
                    type="button"
                    className="adm-copy-btn adm-no-print"
                    onClick={() => handleCopyText('user', admittedReceipt.generatedUsername)}
                  >
                    {copiedField === 'user' ? 'Copied!' : 'Copy Username'}
                  </button>
                </div>
                <div className="adm-creds-row">
                  <div>
                    <span className="lbl">Temporary Password</span>
                    <code>{admittedReceipt.generatedPassword}</code>
                  </div>
                  <button
                    type="button"
                    className="adm-copy-btn adm-no-print"
                    onClick={() => handleCopyText('pass', admittedReceipt.generatedPassword)}
                  >
                    {copiedField === 'pass' ? 'Copied!' : 'Copy Password'}
                  </button>
                </div>
                <p className="adm-creds-hint">
                  The student can immediately log in at <code>/login</code> using either <strong>{admittedReceipt.generatedUsername}</strong> or <strong>{admittedReceipt.email}</strong> along with this password.
                </p>
              </div>

              <div className="adm-form-footer adm-no-print">
                <button type="button" className="adm-btn adm-btn-secondary" onClick={() => window.print()}>
                  Print Login Credential Slip
                </button>
                <button type="button" className="adm-btn adm-btn-primary" onClick={() => setAdmittedReceipt(null)}>
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* MODAL 4: INTAKE & CATEGORY QUOTA CONFIGURATION */}
      {cycleModalOpen && (
        <div className="adm-modal-backdrop" onClick={() => setCycleModalOpen(false)}>
          <div className="adm-modal-card" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <div className="adm-header-badge">
                <span className="adm-flag-strip"></span>
                <span>ANNUAL INTAKE &amp; DTE RESERVATION RULES</span>
              </div>
              <button className="adm-close-btn" onClick={() => setCycleModalOpen(false)}>&times;</button>
              <h2 className="adm-title">Configure Yearly Hostel Intake</h2>
              <p className="adm-subtitle">
                Set academic session, seat intake limits (0 = auto-sync with vacant rooms), and caste/category priority percentages.
              </p>
            </div>
            <form onSubmit={handleSaveCycleConfig} className="adm-modal-body">
              <div className="adm-form-row">
                <div className="adm-form-group">
                  <label htmlFor="cfg-year">Academic Year *</label>
                  <input
                    id="cfg-year"
                    type="text"
                    required
                    value={cycleForm.academicYear}
                    onChange={(e) => setCycleForm((p) => ({ ...p, academicYear: e.target.value }))}
                  />
                </div>
                <div className="adm-form-group" style={{ justifyContent: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginTop: '1.25rem' }}>
                    <input
                      type="checkbox"
                      checked={cycleForm.admissionsOpen}
                      onChange={(e) => setCycleForm((p) => ({ ...p, admissionsOpen: e.target.checked }))}
                    />
                    <span>Accept Online Applications (Forms Open)</span>
                  </label>
                </div>
              </div>

              <div className="adm-form-row" style={{ marginTop: '0.75rem' }}>
                <div className="adm-form-group">
                  <label htmlFor="cfg-start-date">Admission Start Date</label>
                  <input
                    id="cfg-start-date"
                    type="date"
                    value={cycleForm.admissionStartDate}
                    onChange={(e) => setCycleForm((p) => ({ ...p, admissionStartDate: e.target.value }))}
                  />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="cfg-last-date">Last Date (Strict Deadline)</label>
                  <input
                    id="cfg-last-date"
                    type="date"
                    value={cycleForm.admissionLastDate}
                    onChange={(e) => setCycleForm((p) => ({ ...p, admissionLastDate: e.target.value }))}
                  />
                </div>
              </div>

              <div className="adm-form-group" style={{ marginTop: '0.75rem' }}>
                <label htmlFor="cfg-title">Merit List Public Heading</label>
                <input
                  id="cfg-title"
                  type="text"
                  value={cycleForm.meritListTitle}
                  onChange={(e) => setCycleForm((p) => ({ ...p, meritListTitle: e.target.value }))}
                />
              </div>

              <div className="adm-form-row" style={{ marginTop: '0.75rem' }}>
                <div className="adm-form-group">
                  <label htmlFor="cfg-boys">Boys Seat Override (0 = Auto: {cycleSummary?.boysVacantBeds ?? 0} vacant)</label>
                  <input
                    id="cfg-boys"
                    type="number"
                    min="0"
                    value={cycleForm.boysSeatLimit}
                    onChange={(e) => setCycleForm((p) => ({ ...p, boysSeatLimit: e.target.value }))}
                  />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="cfg-girls">Girls Seat Override (0 = Auto: {cycleSummary?.girlsVacantBeds ?? 0} vacant)</label>
                  <input
                    id="cfg-girls"
                    type="number"
                    min="0"
                    value={cycleForm.girlsSeatLimit}
                    onChange={(e) => setCycleForm((p) => ({ ...p, girlsSeatLimit: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ marginTop: '1rem' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                  Maharashtra DTE Reservation Percentages (Must Total 100%)
                </label>
                <div className="adm-quota-grid">
                  {[
                    { key: 'openQuotaPct', label: 'OPEN Merit %' },
                    { key: 'obcQuotaPct', label: 'OBC / SEBC %' },
                    { key: 'scQuotaPct', label: 'SC %' },
                    { key: 'stQuotaPct', label: 'ST %' },
                    { key: 'vjntQuotaPct', label: 'VJNT / NT / SBC %' },
                    { key: 'ewsQuotaPct', label: 'EWS %' }
                  ].map((q) => (
                    <div key={q.key} className="adm-form-group">
                      <label>{q.label}</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={cycleForm[q.key]}
                        onChange={(e) => setCycleForm((p) => ({ ...p, [q.key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
                <div className={`adm-quota-sum ${quotaSum === 100 ? 'valid' : 'invalid'}`}>
                  Total Reservation Allocation: {quotaSum}% {quotaSum === 100 ? '(Valid)' : '(Must equal 100%)'}
                </div>
              </div>

              <div className="adm-form-footer">
                <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setCycleModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="adm-btn adm-btn-primary" disabled={engineBusy || quotaSum !== 100}>
                  {engineBusy ? 'Saving...' : 'Save Intake Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
