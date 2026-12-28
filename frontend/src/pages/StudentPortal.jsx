import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import ImageWithFallback from '../components/ImageWithFallback';
import StudentComplaintSection from '../components/StudentComplaintSection';
import DigitalGatePassManager from '../components/DigitalGatePassManager';
import NoticeBoardManager from '../components/NoticeBoardManager';
import MessManagementSection from '../components/MessManagementSection';
import FeeManagerSection from '../components/FeeManagerSection';
import ResidentIdCardModal from '../components/ResidentIdCardModal';
import RoomQrCodeModal from '../components/RoomQrCodeModal';
import EmergencySosModal from '../components/EmergencySosModal';
import ChangePasswordModal from '../components/ChangePasswordModal';
import {
  IconOverview,
  IconRoom,
  IconGatePass,
  IconMess,
  IconFees,
  IconNotice,
  IconGrievance,
  IconAttendance,
  IconHistory,
  IconProfile,
  IconSos,
  IconIdCard,
  IconQrCode,
  IconLogout,
  IconBuilding,
  IconGraduationCap,
  IconPhone,
  IconArrowRight,
  IconCheck,
  IconAlertTriangle,
  IconShield
} from '../components/icons/PortalIcons';
import { MEDIA_REGISTRY, getHostelImage } from '../config/media';
import './PortalCommon.css';
import './StudentPortal.css';

function getCurrentYearMonth() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function getGreetingByHour() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function getTodayDayKey() {
  const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  return dayNames[new Date().getDay()];
}

function getCurrentMealSlot() {
  const hour = new Date().getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 18) return 'snacks';
  return 'dinner';
}

const FALLBACK_TODAY_MENU = {
  MONDAY: { breakfast: 'Kanda Poha, Sprouted Moong & Masala Chai', lunch: 'Roti, Dal Tadka, Aloo Gobhi Matar & Rice', snacks: 'Ginger Tea & Khari Biscuits', dinner: 'Chapati, Shev Bhaji, Varan Bhat & Gulab Jamun' },
  TUESDAY: { breakfast: 'Steamed Idli Sambhar, Chutney & Coffee/Tea', lunch: 'Phulka, Chana Masala, Jeera Rice & Raita', snacks: 'Masala Chai & Bhakarwadi', dinner: 'Bhakri/Chapati, Baingan Bharta, Dal & Besan Ladoo' },
  WEDNESDAY: { breakfast: 'Rava Upma with Peanuts & Tea/Milk', lunch: 'Butter Roti, Paneer Butter Masala, Dal & Pulao', snacks: 'Masala Chai & Batata Vada', dinner: 'Chapati, Methi Aloo, Dal Tadka & Fruit Salad' },
  THURSDAY: { breakfast: 'Sabudana Khichdi, Curd & Tea/Milk', lunch: 'Chapati, Rajma Masala, Palak Dal & Rice', snacks: 'Ginger Tea & Kanda Bhaji', dinner: 'Phulka, Matar Paneer, Dal Fry & Kheer' },
  FRIDAY: { breakfast: 'Kolhapuri Misal Pav & Masala Chai', lunch: 'Chapati, Bhindi Fry, Dal/Kadi & Rice', snacks: 'Tea & Cream Toast Biscuits', dinner: 'Roti, Dum Aloo, Dal Tadka & Jalebi' },
  SATURDAY: { breakfast: 'Medu Vada & Uttapam with Sambhar', lunch: 'Chapati, Veg Kolhapuri, Dal & Lemon Rice', snacks: 'Masala Tea & Veg Samosa', dinner: 'Poori, Aloo Bhaji, Dal & Shrikhand' },
  SUNDAY: { breakfast: 'Stuffed Aloo Paratha, Butter & Curd', lunch: 'Sunday Feast: Paneer Angara, Biryani & Gulab Jamun', snacks: 'Evening Tea & Mysore Pak', dinner: 'Phulka, Malai Kofta, Dal & Fruit Custard' }
};

const TAB_GUIDES = {
  'my-room': {
    title: 'My Room & Bed Details',
    subtitle: 'Check your allotted hostel wing, bed capacity, roommates count, and print your Room QR poster.',
    steps: [
      'Review your Room Number, Floor, and Hostel Building at the top.',
      'Check vacant beds in your room if expecting a new roommate.',
      'Use "Print Room QR Door Poster" to stick a clean QR ID sheet on your room door.'
    ]
  },
  gatepass: {
    title: 'Gate Pass (Going Out / Home Visit)',
    subtitle: 'Apply digitally before stepping out of campus and show the approved QR pass at the main gate.',
    steps: [
      'Tap "+ Apply for Gate Pass", pick Outing or Home Visit, and enter your return time.',
      'Once your Warden approves, you will get an alert and QR pass code.',
      'Show the approved slip or pass number to security while exiting and returning.'
    ]
  },
  mess: {
    title: 'Weekly Mess Menu & Meal Rating',
    subtitle: 'See what is cooking today for Breakfast, Lunch, Snacks & Dinner, plus rate food quality.',
    steps: [
      'Switch between Monday to Sunday tabs to view the full vegetarian meal timetable.',
      'Tap "Rate Meal" after eating to send hygiene & taste feedback straight to the Mess Committee.'
    ]
  },
  fees: {
    title: 'Fees, Receipts & No-Dues (NOC)',
    subtitle: 'Check pending hostel rent/mess dues, download official receipts, and view your NOC status.',
    steps: [
      'Check "Pending Dues" at the top to see any unpaid hostel challan or rent.',
      'After payment verification by the hostel office, click "View Receipt" to print/save PDF.',
      'Once all dues are ₹0, your No-Dues Clearance (NOC) turns Eligible for semester sign-off.'
    ]
  },
  notices: {
    title: 'Official Notices & Circulars',
    subtitle: 'Read pinned hostel circulars, exam quiet-hour rules, fee deadlines, and event updates.',
    steps: [
      'Pinned urgent circulars always stay at the top.',
      'Use category filters (Mess, Discipline, Event) or search keywords to find older notices fast.'
    ]
  },
  complaints: {
    title: 'Report a Room / Hostel Problem',
    subtitle: 'Log electrical, plumbing, carpentry, Wi-Fi, or cleaning complaints with live status tracking.',
    steps: [
      'Click "+ Raise Complaint", choose the problem category (Fan, Tap, Wi-Fi, etc.), and room number.',
      'Track whether your ticket is Pending, In Progress, or Resolved — you get notified when fixed!'
    ]
  },
  attendance: {
    title: 'Night Roll Call & Attendance',
    subtitle: 'Monitor your monthly hostel attendance percentage (minimum 75% required).',
    steps: [
      'Pick any month at the top right to see Present, Absent, and Sanctioned Leave days.',
      'Approved home-visit Gate Passes count as Authorized Leave instead of unexcused absence.'
    ]
  },
  allocations: {
    title: 'Hostel & Room History',
    subtitle: 'Audit log of every hostel room assigned to your enrollment across semesters.',
    steps: [
      'Verify your past check-in and checkout dates.',
      'Use "Refresh Records" if your warden just updated your semester room shift.'
    ]
  },
  profile: {
    title: 'My Profile & Contact Phone',
    subtitle: 'Keep your emergency contact phone updated and download your Smart Resident ID card.',
    steps: [
      'Use "Edit Phone" if you changed your mobile number so wardens and alerts reach you.',
      'Academic details (Enrollment, Branch, Sem) are synced directly with Polytechnic Student Section.'
    ]
  }
};

export default function StudentPortal() {
  const { user, logout, authFetch } = useAuth();

  // Tab State: 'overview' | 'my-room' | 'gatepass' | 'mess' | 'fees' | 'notices' | 'complaints' | 'attendance' | 'allocations' | 'profile'
  const [activeTab, setActiveTab] = useState('overview');
  const [navSearch, setNavSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showTabGuide, setShowTabGuide] = useState(false);
  const [helpGuideOpen, setHelpGuideOpen] = useState(false);

  // Core Data States
  const [dashboardData, setDashboardData] = useState(null);
  const [allocations, setAllocations] = useState([]);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [loadingAllocations, setLoadingAllocations] = useState(false);
  const [sosModalOpen, setSosModalOpen] = useState(false);

  // Overview Live Snapshot States (non-blocking summaries for Student Home)
  const [overviewSnapshot, setOverviewSnapshot] = useState({
    pendingFeeAmount: 0,
    pendingFeeCount: 0,
    activePassesCount: 0,
    openComplaintsCount: 0,
    latestNotices: [],
    noticesCount: 0,
    attendanceRate: null,
    todayMenu: null,
    loaded: false
  });

  // Attendance States
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth());
  const [attendanceSummary, setAttendanceSummary] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [loadingAttendanceSummary, setLoadingAttendanceSummary] = useState(false);
  const [loadingAttendanceHistory, setLoadingAttendanceHistory] = useState(false);
  const [historyFilterStatus, setHistoryFilterStatus] = useState('ALL');
  const [historyDateFrom, setHistoryDateFrom] = useState('');
  const [historyDateTo, setHistoryDateTo] = useState('');

  // Profile Edit Modal State
  const [editPhoneModalOpen, setEditPhoneModalOpen] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);

  // Modals
  const [idCardModalOpen, setIdCardModalOpen] = useState(false);
  const [roomQrModalOpen, setRoomQrModalOpen] = useState(false);
  const [changePwdModalOpen, setChangePwdModalOpen] = useState(false);

  // Feedback States
  const [feedbackSuccess, setFeedbackSuccess] = useState('');
  const [feedbackError, setFeedbackError] = useState('');

  const clearFeedback = () => {
    setFeedbackSuccess('');
    setFeedbackError('');
  };

  // Load Primary Dashboard Data
  const loadDashboard = useCallback(() => {
    let isMounted = true;
    authFetch('/api/student/dashboard')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load student dashboard');
        return res.json();
      })
      .then((data) => {
        if (!isMounted) return;
        setDashboardData(data);
        if (data.profile?.phone) {
          setPhoneInput(data.profile.phone);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setFeedbackError(err.message || 'Unable to fetch student profile data');
      })
      .finally(() => {
        if (isMounted) setLoadingDashboard(false);
      });

    return () => {
      isMounted = false;
    };
  }, [authFetch]);

  // Load Live Overview Snapshot (non-blocking)
  const loadOverviewSnapshot = useCallback(() => {
    let isMounted = true;
    const todayKey = getTodayDayKey();
    const currentMonth = getCurrentYearMonth();

    Promise.allSettled([
      authFetch('/api/student/fees').then((r) => (r.ok ? r.json() : [])),
      authFetch('/api/student/gatepass').then((r) => (r.ok ? r.json() : [])),
      authFetch('/api/student/complaints').then((r) => (r.ok ? r.json() : [])),
      authFetch('/api/student/notices').then((r) => (r.ok ? r.json() : [])),
      authFetch(`/api/student/attendance/summary?month=${currentMonth}`).then((r) => (r.ok ? r.json() : null)),
      authFetch('/api/student/mess/menu').then((r) => (r.ok ? r.json() : []))
    ]).then((results) => {
      if (!isMounted) return;
      const fees = results[0].status === 'fulfilled' && Array.isArray(results[0].value) ? results[0].value : [];
      const passes = results[1].status === 'fulfilled' && Array.isArray(results[1].value) ? results[1].value : [];
      const complaints = results[2].status === 'fulfilled' && Array.isArray(results[2].value) ? results[2].value : [];
      const notices = results[3].status === 'fulfilled' && Array.isArray(results[3].value) ? results[3].value : [];
      const attSummary = results[4].status === 'fulfilled' ? results[4].value : null;
      const menuList = results[5].status === 'fulfilled' && Array.isArray(results[5].value) ? results[5].value : [];

      const unpaidFees = fees.filter((f) => f.status !== 'PAID' && f.status !== 'WAIVED');
      const pendingFeeAmount = unpaidFees.reduce((sum, f) => {
        const due = Number(f.amount || 0) - Number(f.paidAmount || 0);
        return sum + (due > 0 ? due : 0);
      }, 0);

      const activePassesCount = passes.filter((p) =>
        ['PENDING', 'APPROVED', 'OUT_OF_CAMPUS'].includes(p.status)
      ).length;

      const openComplaintsCount = complaints.filter((c) =>
        ['OPEN', 'PENDING', 'IN_PROGRESS'].includes(c.status)
      ).length;

      const matchedMenu = menuList.find((m) => String(m.dayOfWeek).toUpperCase() === todayKey) || null;

      setOverviewSnapshot({
        pendingFeeAmount,
        pendingFeeCount: unpaidFees.length,
        activePassesCount,
        openComplaintsCount,
        latestNotices: notices.slice(0, 2),
        noticesCount: notices.length,
        attendanceRate: attSummary && typeof attSummary.attendancePercentage === 'number'
          ? attSummary.attendancePercentage
          : null,
        todayMenu: matchedMenu || FALLBACK_TODAY_MENU[todayKey],
        loaded: true
      });
    });

    return () => {
      isMounted = false;
    };
  }, [authFetch]);

  // Load Allocation History
  const loadAllocations = useCallback(() => {
    let isMounted = true;
    setLoadingAllocations(true);
    authFetch('/api/student/allocations')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load room allocation records');
        return res.json();
      })
      .then((data) => {
        if (!isMounted) return;
        setAllocations(data);
      })
      .catch((err) => {
        if (!isMounted) return;
        setFeedbackError(err.message || 'Unable to fetch room allocation history');
      })
      .finally(() => {
        if (isMounted) setLoadingAllocations(false);
      });

    return () => {
      isMounted = false;
    };
  }, [authFetch]);

  // Load Attendance Monthly Summary
  const loadAttendanceSummary = useCallback((month = selectedMonth) => {
    let isMounted = true;
    setLoadingAttendanceSummary(true);
    const query = month ? `?month=${month}` : '';
    authFetch(`/api/student/attendance/summary${query}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load attendance summary');
        return res.json();
      })
      .then((data) => {
        if (!isMounted) return;
        setAttendanceSummary(data);
      })
      .catch((err) => {
        if (!isMounted) return;
        setFeedbackError(err.message || 'Unable to fetch monthly attendance summary');
      })
      .finally(() => {
        if (isMounted) setLoadingAttendanceSummary(false);
      });

    return () => {
      isMounted = false;
    };
  }, [authFetch, selectedMonth]);

  // Load Personal Attendance History
  const loadAttendanceHistory = useCallback((from = historyDateFrom, to = historyDateTo, status = historyFilterStatus) => {
    let isMounted = true;
    setLoadingAttendanceHistory(true);
    const params = new URLSearchParams();
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    if (status && status !== 'ALL') params.append('status', status);

    const queryStr = params.toString() ? `?${params.toString()}` : '';
    authFetch(`/api/student/attendance/history${queryStr}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load attendance history records');
        return res.json();
      })
      .then((data) => {
        if (!isMounted) return;
        setAttendanceHistory(data);
      })
      .catch((err) => {
        if (!isMounted) return;
        setFeedbackError(err.message || 'Unable to fetch attendance history');
      })
      .finally(() => {
        if (isMounted) setLoadingAttendanceHistory(false);
      });

    return () => {
      isMounted = false;
    };
  }, [authFetch, historyDateFrom, historyDateTo, historyFilterStatus]);

  // Initial Load
  useEffect(() => {
    const cleanupDashboard = loadDashboard();
    const cleanupSnapshot = loadOverviewSnapshot();
    return () => {
      cleanupDashboard();
      cleanupSnapshot();
    };
  }, [loadDashboard, loadOverviewSnapshot]);

  // Tab Switch Handler
  const handleTabChange = (tab) => {
    clearFeedback();
    setActiveTab(tab);
    setShowTabGuide(false);
    setMobileMenuOpen(false);
    if (tab === 'allocations') {
      loadAllocations();
    } else if (tab === 'attendance') {
      loadAttendanceSummary(selectedMonth);
      loadAttendanceHistory(historyDateFrom, historyDateTo, historyFilterStatus);
    } else if (tab === 'overview') {
      loadOverviewSnapshot();
    }
    if (typeof window !== 'undefined' && window.innerWidth <= 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAttendanceMonthChange = (newMonth) => {
    setSelectedMonth(newMonth);
    loadAttendanceSummary(newMonth);
  };

  const handleStudentHistorySearch = (e) => {
    if (e) e.preventDefault();
    clearFeedback();
    loadAttendanceHistory(historyDateFrom, historyDateTo, historyFilterStatus);
  };

  const handleStudentHistoryReset = () => {
    clearFeedback();
    setHistoryDateFrom('');
    setHistoryDateTo('');
    setHistoryFilterStatus('ALL');
    loadAttendanceHistory('', '', 'ALL');
  };

  // Open Edit Phone Modal
  const openEditPhoneModal = () => {
    clearFeedback();
    setPhoneInput(dashboardData?.profile?.phone || '');
    setEditPhoneModalOpen(true);
  };

  // Submit Phone Number Update
  const handlePhoneUpdateSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    const trimmedPhone = phoneInput.trim();
    if (!trimmedPhone) {
      setFeedbackError('Phone number cannot be blank.');
      return;
    }
    const phoneRegex = /^[0-9+\-\s()]{7,20}$/;
    if (!phoneRegex.test(trimmedPhone)) {
      setFeedbackError('Please enter a valid phone number (between 7 and 20 digits/symbols).');
      return;
    }

    setSavingPhone(true);
    try {
      const res = await authFetch('/api/student/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: trimmedPhone })
      });

      const updatedProfile = await res.json();
      if (!res.ok) {
        throw new Error(updatedProfile.message || 'Failed to update phone number');
      }

      setFeedbackSuccess('Contact phone number updated successfully!');
      setDashboardData((prev) => (prev ? { ...prev, profile: updatedProfile } : prev));
      setEditPhoneModalOpen(false);
    } catch (err) {
      setFeedbackError(err.message);
    } finally {
      setSavingPhone(false);
    }
  };

  const profile = dashboardData?.profile;
  const currentRoom = dashboardData?.currentRoom;
  const roomAllocated = dashboardData?.roomAllocated;
  const displayName = profile?.fullName || user?.fullName || 'Student Resident';
  const firstName = displayName.split(' ')[0];
  const todayDayKey = getTodayDayKey();
  const currentMealSlot = getCurrentMealSlot();

  // Structured Nav Registry for Easy Search & Clean Grouping
  const navGroups = useMemo(() => [
    {
      label: 'START HERE',
      items: [
        {
          id: 'tab-student-overview',
          key: 'overview',
          title: 'Home Dashboard',
          hint: 'Summary & quick actions',
          keywords: 'home overview dashboard summary start',
          icon: <IconOverview size={18} />,
          badge: 'Home',
          badgeTone: ''
        },
        {
          id: 'tab-student-room',
          key: 'my-room',
          title: 'My Room & Bed',
          hint: 'Hostel wing & Door QR',
          keywords: 'room bed floor hostel qr wing',
          icon: <IconRoom size={18} />,
          badge: roomAllocated && currentRoom ? `Rm ${currentRoom.roomNumber}` : 'Pending',
          badgeTone: roomAllocated ? 'active-room-badge' : ''
        },
        {
          id: 'tab-student-attendance',
          key: 'attendance',
          title: 'My Attendance',
          hint: 'Night roll call record',
          keywords: 'attendance roll call present absent percentage',
          icon: <IconAttendance size={18} />,
          badge: overviewSnapshot.attendanceRate !== null
            ? `${overviewSnapshot.attendanceRate.toFixed(0)}%`
            : 'Roll Call',
          badgeTone: overviewSnapshot.attendanceRate !== null && overviewSnapshot.attendanceRate >= 75
            ? 'active-room-badge'
            : ''
        }
      ]
    },
    {
      label: 'DAILY HOSTEL SERVICES',
      items: [
        {
          id: 'tab-student-gatepass',
          key: 'gatepass',
          title: 'Gate Pass (Outing)',
          hint: 'Apply for outing / home',
          keywords: 'gate pass outing home leave permission qr',
          icon: <IconGatePass size={18} />,
          badge: overviewSnapshot.activePassesCount > 0
            ? `${overviewSnapshot.activePassesCount} Active`
            : 'Digital QR',
          badgeTone: overviewSnapshot.activePassesCount > 0 ? 'badge-warn' : ''
        },
        {
          id: 'tab-student-mess',
          key: 'mess',
          title: 'Mess Menu & Food',
          hint: 'Today food & meal rating',
          keywords: 'mess menu food breakfast lunch snacks dinner rating',
          icon: <IconMess size={18} />,
          badge: 'Today',
          badgeTone: ''
        },
        {
          id: 'tab-student-complaints',
          key: 'complaints',
          title: 'Report a Problem',
          hint: 'Fan, tap, Wi-Fi & repairs',
          keywords: 'complaint grievance maintenance repair fan tap wifi ragging',
          icon: <IconGrievance size={18} />,
          badge: overviewSnapshot.openComplaintsCount > 0
            ? `${overviewSnapshot.openComplaintsCount} Open`
            : 'Help Desk',
          badgeTone: overviewSnapshot.openComplaintsCount > 0 ? 'badge-warn' : ''
        }
      ]
    },
    {
      label: 'FEES, NOTICES & PROFILE',
      items: [
        {
          id: 'tab-student-fees',
          key: 'fees',
          title: 'Fees & NOC Receipt',
          hint: 'Dues, receipts & clearance',
          keywords: 'fees payment receipt noc clearance challan rent dues',
          icon: <IconFees size={18} />,
          badge: overviewSnapshot.loaded
            ? (overviewSnapshot.pendingFeeCount > 0 ? `${overviewSnapshot.pendingFeeCount} Due` : 'Cleared')
            : 'NOC',
          badgeTone: overviewSnapshot.pendingFeeCount > 0 ? 'badge-danger' : 'active-room-badge'
        },
        {
          id: 'tab-student-notices',
          key: 'notices',
          title: 'Notices & Circulars',
          hint: 'Official hostel updates',
          keywords: 'notice circular announcement exam rules holiday',
          icon: <IconNotice size={18} />,
          badge: overviewSnapshot.noticesCount > 0 ? `${overviewSnapshot.noticesCount}` : 'Circulars',
          badgeTone: ''
        },
        {
          id: 'tab-student-history',
          key: 'allocations',
          title: 'Room History',
          hint: 'Past hostel allocations',
          keywords: 'history allocation past records log',
          icon: <IconHistory size={18} />,
          badge: 'Logs',
          badgeTone: ''
        },
        {
          id: 'tab-student-profile',
          key: 'profile',
          title: 'My Profile & Phone',
          hint: 'Phone update & ID info',
          keywords: 'profile phone contact enrollment branch semester id',
          icon: <IconProfile size={18} />,
          badge: 'Verified',
          badgeTone: ''
        }
      ]
    }
  ], [roomAllocated, currentRoom, overviewSnapshot]);

  const filteredNavGroups = useMemo(() => {
    const q = navSearch.trim().toLowerCase();
    if (!q) return navGroups;
    return navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.hint.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q)
        )
      }))
      .filter((group) => group.items.length > 0);
  }, [navGroups, navSearch]);

  const flatNavItems = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);
  const activeTabGuide = TAB_GUIDES[activeTab];

  return (
    <div className="student-portal-wrapper mesh-ambient-bg">
      <div className="container">
        {/* ============================================================= */}
        {/* 1. CLEAN PERSONAL GREETING & STATUS BAR                        */}
        {/* ============================================================= */}
        <header className="student-header-card">
          <div className="student-header-left">
            <div className="student-welcome-badge">
              <span className="live-pulse-dot"></span>
              <span className="inst-badge-text">STUDENT RESIDENT PORTAL &bull; GOVT. POLYTECHNIC SAKOLI</span>
            </div>
            <h1 className="student-portal-title">
              {getGreetingByHour()}, {firstName}
            </h1>
            <div className="student-header-meta">
              <span className="meta-pill">
                <IconGraduationCap size={15} />
                <span>{profile ? `${profile.course} (Sem ${profile.semester})` : 'Diploma Engineering'}</span>
              </span>
              <span className="meta-pill font-mono">
                <IconShield size={14} />
                <span>{profile?.enrollmentNumber || user?.enrollmentNumber || 'Verified Resident'}</span>
              </span>
              {roomAllocated && currentRoom ? (
                <span className="meta-pill room-pill">
                  <IconRoom size={15} />
                  <span>Room {currentRoom.roomNumber} &bull; {currentRoom.hostelName}</span>
                </span>
              ) : (
                <span className="meta-pill pending-pill">
                  <IconRoom size={15} />
                  <span>Room Allotment Pending</span>
                </span>
              )}
              <span className="meta-pill curfew-pill">
                <span>Night Curfew: 9:00 PM</span>
              </span>
            </div>
          </div>

          <div className="student-header-actions">
            <button
              type="button"
              onClick={() => setIdCardModalOpen(true)}
              className="btn btn-id-card"
              title="View & Print Official Hostel ID Card"
            >
              <IconIdCard size={18} />
              <span>My ID Card</span>
            </button>
            <button
              type="button"
              onClick={() => setHelpGuideOpen(true)}
              className="btn btn-help-guide"
              title="Open Quick Student Portal Guide"
            >
              <span>? Quick Help</span>
            </button>
            <button
              type="button"
              onClick={() => setSosModalOpen(true)}
              className="btn btn-student-sos"
              title="Trigger 24x7 Emergency SOS Panic Alarm"
            >
              <IconSos size={18} className="sos-pulse-icon" />
              <span>Emergency SOS</span>
            </button>
            <button
              id="btn-student-logout"
              type="button"
              onClick={logout}
              className="btn btn-logout"
              title="Sign out of student account"
            >
              <IconLogout size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Global Feedback Notifications */}
        {feedbackSuccess && (
          <div className="student-alert-success" role="alert">
            <IconCheck size={20} />
            <div>{feedbackSuccess}</div>
          </div>
        )}
        {feedbackError && (
          <div className="student-alert-error" role="alert">
            <IconAlertTriangle size={20} />
            <div>{feedbackError}</div>
          </div>
        )}

        {/* ============================================================= */}
        {/* 2. EASY-HANDLE SAAS SHELL (SEARCHABLE RAIL + MOBILE BAR)        */}
        {/* ============================================================= */}
        <div className="student-portal-shell">
          {/* Left Navigation Rail (Desktop) */}
          <aside className="portal-nav-rail" aria-label="Portal Navigation Rail">
            {/* Quick Search Box */}
            <div className="rail-search-wrap">
              <input
                type="text"
                className="rail-search-input"
                placeholder="Find service (pass, fee, mess...)"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                aria-label="Filter student menu"
              />
              {navSearch && (
                <button
                  type="button"
                  className="rail-search-clear"
                  onClick={() => setNavSearch('')}
                  aria-label="Clear search"
                >
                  &times;
                </button>
              )}
            </div>

            {filteredNavGroups.length === 0 ? (
              <div className="rail-empty-search">
                No matching menu item. <button type="button" onClick={() => setNavSearch('')}>Show all</button>
              </div>
            ) : (
              filteredNavGroups.map((group) => (
                <div className="nav-group" key={group.label}>
                  <span className="nav-group-label">{group.label}</span>
                  {group.items.map((item) => (
                    <button
                      key={item.key}
                      id={item.id}
                      type="button"
                      className={`nav-item-btn ${activeTab === item.key ? 'active' : ''}`}
                      onClick={() => handleTabChange(item.key)}
                    >
                      <div className="nav-item-icon-box">
                        {item.icon}
                      </div>
                      <div className="nav-item-text-col">
                        <span className="nav-item-title">{item.title}</span>
                        <span className="nav-item-hint">{item.hint}</span>
                      </div>
                      {item.badge && (
                        <span className={`nav-item-badge ${item.badgeTone || ''}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ))
            )}

            {/* Sidebar Bottom Resident Mini Card */}
            <div className="nav-resident-card" onClick={() => handleTabChange('profile')} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && handleTabChange('profile')}>
              <div className="resident-mini-avatar">
                <span>{displayName.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}</span>
              </div>
              <div className="resident-mini-info">
                <span className="mini-name">{displayName}</span>
                <span className="mini-branch">{profile?.phone || profile?.course || 'Tap to view profile'}</span>
              </div>
            </div>
          </aside>

          {/* Mobile Quick Switch Strip (Tablets & Phones Top Strip) */}
          <nav className="portal-tabs-mobile" aria-label="Mobile Quick Navigation">
            <button type="button" className={`mobile-tab-btn ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => handleTabChange('overview')}>
              <IconOverview size={16} /> Home
            </button>
            <button type="button" className={`mobile-tab-btn ${activeTab === 'gatepass' ? 'active' : ''}`} onClick={() => handleTabChange('gatepass')}>
              <IconGatePass size={16} /> Gate Pass
            </button>
            <button type="button" className={`mobile-tab-btn ${activeTab === 'mess' ? 'active' : ''}`} onClick={() => handleTabChange('mess')}>
              <IconMess size={16} /> Mess
            </button>
            <button type="button" className={`mobile-tab-btn ${activeTab === 'fees' ? 'active' : ''}`} onClick={() => handleTabChange('fees')}>
              <IconFees size={16} /> Fees
            </button>
            <button type="button" className={`mobile-tab-btn ${activeTab === 'complaints' ? 'active' : ''}`} onClick={() => handleTabChange('complaints')}>
              <IconGrievance size={16} /> Problem
            </button>
            <button type="button" className="mobile-tab-btn more-pill" onClick={() => setMobileMenuOpen(true)}>
              All Menu ({flatNavItems.length})
            </button>
          </nav>

          {/* Main Content Workspace */}
          <main className="portal-main-workspace">
            {/* Contextual Breadcrumb & Easy Guide Bar on Sub-Tabs */}
            {activeTab !== 'overview' && activeTabGuide && (
              <div className="workspace-context-bar">
                <div className="workspace-context-top">
                  <div className="workspace-context-left">
                    <button
                      type="button"
                      className="btn-back-home"
                      onClick={() => handleTabChange('overview')}
                    >
                      &larr; Home
                    </button>
                    <div>
                      <h2 className="workspace-context-title">{activeTabGuide.title}</h2>
                      <p className="workspace-context-sub">{activeTabGuide.subtitle}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`btn-guide-toggle ${showTabGuide ? 'open' : ''}`}
                    onClick={() => setShowTabGuide((prev) => !prev)}
                  >
                    {showTabGuide ? 'Hide Steps' : 'How to use?'}
                  </button>
                </div>

                {showTabGuide && (
                  <div className="workspace-guide-box">
                    <div className="guide-steps-title">Quick 1-Minute Steps:</div>
                    <ol className="guide-steps-list">
                      {activeTabGuide.steps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 1: STUDENT HOME OVERVIEW                                  */}
            {/* ============================================================= */}
            {activeTab === 'overview' && (
              <div className="overview-tab-content">
                {loadingDashboard ? (
                  <div className="portal-loading-card">
                    <span className="spinner"></span>
                    <p>Loading your hostel dashboard...</p>
                  </div>
                ) : (
                  <>
                    {/* Row 1: 4 Clickable Live Status Cards */}
                    <div className="student-stats-grid">
                      {/* Housing Status */}
                      <div
                        className="student-stat-card card-accent-emerald clickable-card"
                        onClick={() => handleTabChange('my-room')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && handleTabChange('my-room')}
                      >
                        <div className="stat-card-header">
                          <span className="stat-card-title">My Hostel Room</span>
                          <div className="stat-icon-wrapper icon-emerald">
                            <IconRoom size={20} />
                          </div>
                        </div>
                        <div className="stat-card-value">
                          {roomAllocated ? `Room ${currentRoom?.roomNumber}` : 'Pending'}
                        </div>
                        <div className="stat-card-footer">
                          {roomAllocated ? (
                            <span className="pulse-badge green">
                              <span className="dot"></span>
                              <span>{currentRoom?.hostelName} &bull; Floor {currentRoom?.floor}</span>
                            </span>
                          ) : (
                            <span className="pulse-badge amber">
                              <span className="dot"></span>
                              <span>Awaiting office allocation</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Fees & Dues */}
                      <div
                        className="student-stat-card card-accent-indigo clickable-card"
                        onClick={() => handleTabChange('fees')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && handleTabChange('fees')}
                      >
                        <div className="stat-card-header">
                          <span className="stat-card-title">Hostel Fees</span>
                          <div className="stat-icon-wrapper icon-indigo">
                            <IconFees size={20} />
                          </div>
                        </div>
                        <div className="stat-card-value">
                          {overviewSnapshot.loaded
                            ? (overviewSnapshot.pendingFeeAmount > 0
                              ? `₹${overviewSnapshot.pendingFeeAmount.toLocaleString('en-IN')}`
                              : 'All Paid')
                            : 'Check Fees'}
                        </div>
                        <div className="stat-card-footer">
                          {overviewSnapshot.pendingFeeCount > 0 ? (
                            <span className="pulse-badge amber">
                              <span className="dot"></span>
                              <span>{overviewSnapshot.pendingFeeCount} pending invoice &rarr;</span>
                            </span>
                          ) : (
                            <span className="pulse-badge green">
                              <span className="dot"></span>
                              <span>Receipts &amp; NOC ready &rarr;</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Attendance Snapshot */}
                      <div
                        className="student-stat-card card-accent-cyan clickable-card"
                        onClick={() => handleTabChange('attendance')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && handleTabChange('attendance')}
                      >
                        <div className="stat-card-header">
                          <span className="stat-card-title">Monthly Attendance</span>
                          <div className="stat-icon-wrapper icon-cyan">
                            <IconAttendance size={20} />
                          </div>
                        </div>
                        <div className="stat-card-value">
                          {overviewSnapshot.attendanceRate !== null
                            ? `${overviewSnapshot.attendanceRate.toFixed(1)}%`
                            : '--'}
                        </div>
                        <div className="stat-card-footer">
                          {overviewSnapshot.attendanceRate !== null ? (
                            <span className={`pulse-badge ${overviewSnapshot.attendanceRate >= 75 ? 'green' : 'amber'}`}>
                              <span className="dot"></span>
                              <span>{overviewSnapshot.attendanceRate >= 75 ? 'Safe (Above 75%)' : 'Keep above 75%'}</span>
                            </span>
                          ) : (
                            <span className="pulse-badge blue">
                              <span className="dot"></span>
                              <span>Tap to view roll call &rarr;</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Gate Pass & Phone */}
                      <div
                        className="student-stat-card card-accent-violet clickable-card"
                        onClick={() => handleTabChange('gatepass')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && handleTabChange('gatepass')}
                      >
                        <div className="stat-card-header">
                          <span className="stat-card-title">Gate Pass Status</span>
                          <div className="stat-icon-wrapper icon-violet">
                            <IconGatePass size={20} />
                          </div>
                        </div>
                        <div className="stat-card-value">
                          {overviewSnapshot.activePassesCount > 0
                            ? `${overviewSnapshot.activePassesCount} Active`
                            : 'No Pass'}
                        </div>
                        <div className="stat-card-footer">
                          <span className="pulse-badge blue">
                            <span className="dot"></span>
                            <span>Apply outing / QR pass &rarr;</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Simple "What Do You Want To Do?" Action Grid */}
                    <div className="quick-services-section">
                      <div className="section-header-row-flex">
                        <div>
                          <div className="section-kicker">EASY STUDENT ACTIONS</div>
                          <h3 className="section-heading-title">What would you like to do today?</h3>
                          <p className="section-heading-sub">Tap any card below to complete your hostel work in 2 clicks</p>
                        </div>
                        <button
                          type="button"
                          onClick={openEditPhoneModal}
                          className="btn-phone-pill"
                        >
                          <IconPhone size={15} />
                          <span>Phone: {profile?.phone || 'Add Number'}</span>
                        </button>
                      </div>

                      <div className="quick-services-grid">
                        <div className="service-hub-card" onClick={() => handleTabChange('gatepass')}>
                          <div className="service-icon-box box-amber">
                            <IconGatePass size={22} />
                          </div>
                          <div className="service-content">
                            <h4>Need to go outside?</h4>
                            <p>Apply for Day Outing or Home Visit and get your QR Gate Pass.</p>
                          </div>
                          <span className="service-arrow"><IconArrowRight size={16} /></span>
                        </div>

                        <div className="service-hub-card" onClick={() => handleTabChange('complaints')}>
                          <div className="service-icon-box box-purple">
                            <IconGrievance size={22} />
                          </div>
                          <div className="service-content">
                            <h4>Report a room problem</h4>
                            <p>Fan, water tap, light, carpentry, or hostel Wi-Fi repair request.</p>
                          </div>
                          <span className="service-arrow"><IconArrowRight size={16} /></span>
                        </div>

                        <div className="service-hub-card" onClick={() => handleTabChange('mess')}>
                          <div className="service-icon-box box-emerald">
                            <IconMess size={22} />
                          </div>
                          <div className="service-content">
                            <h4>Check today&apos;s mess food</h4>
                            <p>See breakfast, lunch, snacks, dinner timings and rate food quality.</p>
                          </div>
                          <span className="service-arrow"><IconArrowRight size={16} /></span>
                        </div>

                        <div className="service-hub-card" onClick={() => handleTabChange('fees')}>
                          <div className="service-icon-box box-indigo">
                            <IconFees size={22} />
                          </div>
                          <div className="service-content">
                            <h4>Pay fees &amp; get NOC receipt</h4>
                            <p>Check rent dues, print payment receipts, and track clearance.</p>
                          </div>
                          <span className="service-arrow"><IconArrowRight size={16} /></span>
                        </div>

                        <div className="service-hub-card" onClick={() => setIdCardModalOpen(true)}>
                          <div className="service-icon-box box-sky">
                            <IconIdCard size={22} />
                          </div>
                          <div className="service-content">
                            <h4>Show my Hostel ID Card</h4>
                            <p>Open or print your official Government Polytechnic Sakoli ID.</p>
                          </div>
                          <span className="service-arrow"><IconArrowRight size={16} /></span>
                        </div>

                        <div className="service-hub-card service-hub-sos" onClick={() => setSosModalOpen(true)}>
                          <div className="service-icon-box box-red">
                            <IconSos size={22} />
                          </div>
                          <div className="service-content">
                            <h4>Emergency SOS Help</h4>
                            <p>Instant alert to hostel wardens for medical or urgent safety help.</p>
                          </div>
                          <span className="service-arrow"><IconArrowRight size={16} /></span>
                        </div>
                      </div>
                    </div>

                    {/* Row 3: Live Two-Column Preview (Today's Mess + Latest Notices) */}
                    <div className="overview-live-split">
                      {/* Left: Today's Mess Preview */}
                      <div className="live-preview-card">
                        <div className="live-preview-header">
                          <div>
                            <span className="preview-kicker">MESS TIMETABLE &bull; {todayDayKey}</span>
                            <h3 className="preview-title">Today&apos;s Meals at a Glance</h3>
                          </div>
                          <button
                            type="button"
                            className="btn-preview-link"
                            onClick={() => handleTabChange('mess')}
                          >
                            Full Week &rarr;
                          </button>
                        </div>

                        <div className="today-meals-list">
                          {[
                            { key: 'breakfast', label: 'Breakfast', time: '7:30 - 9:00 AM', text: overviewSnapshot.todayMenu?.breakfast },
                            { key: 'lunch', label: 'Lunch', time: '12:30 - 2:00 PM', text: overviewSnapshot.todayMenu?.lunch },
                            { key: 'snacks', label: 'Evening Tea', time: '5:00 - 6:00 PM', text: overviewSnapshot.todayMenu?.snacks },
                            { key: 'dinner', label: 'Dinner', time: '8:00 - 9:30 PM', text: overviewSnapshot.todayMenu?.dinner }
                          ].map((meal) => (
                            <div
                              key={meal.key}
                              className={`today-meal-row ${currentMealSlot === meal.key ? 'current-slot' : ''}`}
                            >
                              <div className="meal-slot-meta">
                                <span className="meal-slot-name">
                                  {meal.label}
                                  {currentMealSlot === meal.key && <span className="now-pill">Next / Now</span>}
                                </span>
                                <span className="meal-slot-time">{meal.time}</span>
                              </div>
                              <p className="meal-slot-items">{meal.text || 'Menu updated by Mess Committee'}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Right: Latest Notices & Open Requests */}
                      <div className="live-preview-card">
                        <div className="live-preview-header">
                          <div>
                            <span className="preview-kicker">CIRCULARS &amp; UPDATES</span>
                            <h3 className="preview-title">Latest Hostel Notices</h3>
                          </div>
                          <button
                            type="button"
                            className="btn-preview-link"
                            onClick={() => handleTabChange('notices')}
                          >
                            All Notices &rarr;
                          </button>
                        </div>

                        {overviewSnapshot.latestNotices.length > 0 ? (
                          <div className="latest-notices-preview">
                            {overviewSnapshot.latestNotices.map((notice) => (
                              <div
                                key={notice.id}
                                className="notice-preview-item"
                                onClick={() => handleTabChange('notices')}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => e.key === 'Enter' && handleTabChange('notices')}
                              >
                                <div className="notice-preview-top">
                                  <span className={`notice-cat-pill ${String(notice.priority || '').toLowerCase()}`}>
                                    {notice.priority || notice.category || 'NOTICE'}
                                  </span>
                                  <span className="notice-preview-date">
                                    {notice.createdAt ? new Date(notice.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Recent'}
                                  </span>
                                </div>
                                <h4 className="notice-preview-title">{notice.title}</h4>
                                <p className="notice-preview-excerpt">
                                  {notice.content ? `${notice.content.slice(0, 95)}...` : 'Tap to read full official circular'}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="notice-preview-empty">
                            <p>Tap &ldquo;All Notices&rdquo; to read exam quiet-hour rules, mess advisories, and campus circulars.</p>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleTabChange('notices')}>
                              Open Notice Board
                            </button>
                          </div>
                        )}

                        <div className="active-requests-footer">
                          <span>Open Complaints: <strong>{overviewSnapshot.openComplaintsCount}</strong></span>
                          <span>&bull;</span>
                          <span>Active Gate Passes: <strong>{overviewSnapshot.activePassesCount}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Row 4: Current Room Highlight Banner (Compact & Visual) */}
                    {roomAllocated && currentRoom ? (
                      <div className="student-accommodation-banner">
                        <div className="accommodation-banner-media">
                          <ImageWithFallback
                            src={getHostelImage(currentRoom.hostelName, currentRoom.hostelType).src}
                            fallbackSrc={getHostelImage(currentRoom.hostelName, currentRoom.hostelType).fallbackSrc}
                            alt={`${currentRoom.hostelName} accommodation`}
                            className="accommodation-banner-img"
                          />
                          <div className="accommodation-banner-overlay"></div>
                          <span className="accommodation-banner-badge">
                            Active Residence
                          </span>
                        </div>
                        <div className="accommodation-banner-content">
                          <div className="accommodation-banner-header">
                            <div>
                              <span className="accommodation-hostel-tag">
                                {currentRoom.hostelType} HOSTEL &bull; FLOOR {currentRoom.floor}
                              </span>
                              <h2 className="accommodation-room-title">
                                Room {currentRoom.roomNumber} &bull; {currentRoom.hostelName}
                              </h2>
                              <p className="accommodation-address">
                                <IconBuilding size={15} />
                                <span>{currentRoom.hostelAddress || 'Government Polytechnic Sakoli Campus'}</span>
                              </p>
                            </div>
                            <div className="accommodation-alloc-date">
                              <span className="alloc-label">Allotted On</span>
                              <span className="alloc-val">{currentRoom.allocationDate}</span>
                            </div>
                          </div>

                          <div className="accommodation-metrics-pills">
                            <div className="acc-pill">
                              <span className="acc-pill-lbl">Capacity</span>
                              <span className="acc-pill-val">{currentRoom.capacity} Beds</span>
                            </div>
                            <div className="acc-pill">
                              <span className="acc-pill-lbl">Occupants</span>
                              <span className="acc-pill-val">{currentRoom.currentOccupancy} Active</span>
                            </div>
                            <div className="acc-pill">
                              <span className="acc-pill-lbl">Vacant</span>
                              <span className="acc-pill-val" style={{ color: currentRoom.availableBeds > 0 ? '#10b981' : '#64748b' }}>
                                {currentRoom.availableBeds} Beds
                              </span>
                            </div>
                          </div>

                          <div className="banner-cta-row">
                            <button
                              type="button"
                              onClick={() => setRoomQrModalOpen(true)}
                              className="btn btn-secondary btn-sm"
                            >
                              <IconQrCode size={16} />
                              <span>Door QR Poster</span>
                            </button>
                            <button
                              id="btn-goto-room"
                              type="button"
                              onClick={() => handleTabChange('my-room')}
                              className="btn btn-primary btn-sm"
                            >
                              <span>Inspect Room Details &rarr;</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="empty-state-panel" style={{ marginTop: '1.5rem' }}>
                        <div className="empty-icon-circle">
                          <IconRoom size={32} />
                        </div>
                        <h2 className="empty-state-title">Room Not Allocated Yet</h2>
                        <p className="empty-state-desc">
                          Your room is currently being finalized by the Hostel Office. Please keep your phone number updated so you receive an alert as soon as your bed is assigned.
                        </p>
                        <button
                          type="button"
                          onClick={openEditPhoneModal}
                          className="btn btn-secondary"
                        >
                          Verify Contact Phone Number
                        </button>
                      </div>
                    )}

                    {/* Clean Compact Rules Reminder */}
                    <div className="guidelines-box">
                      <div className="guidelines-header-bar">
                        <IconShield size={20} />
                        <h3 className="guidelines-title">Quick Hostel Rules Reminder</h3>
                      </div>
                      <ul className="guidelines-list">
                        <li><strong>Night Curfew:</strong> Be inside the hostel campus by <strong>9:00 PM</strong> unless you hold an approved Gate Pass.</li>
                        <li><strong>Keep Phone Active:</strong> Always keep your registered mobile number updated for warden alerts and OTPs.</li>
                        <li><strong>Need Repairs?</strong> Report any fan, tap, light, or Wi-Fi problem via <strong>Report a Problem</strong> anytime.</li>
                      </ul>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 2: MY ROOM                                                */}
            {/* ============================================================= */}
            {activeTab === 'my-room' && (
              <div className="my-room-tab-content">
                {loadingDashboard ? (
                  <div className="portal-loading-card">
                    <span className="spinner"></span>
                    <p>Loading room assignment details...</p>
                  </div>
                ) : roomAllocated && currentRoom ? (
                  <div className="room-showcase-card">
                    <div className="room-showcase-photo-banner">
                      <ImageWithFallback
                        src={MEDIA_REGISTRY.roomInterior.src}
                        fallbackSrc={MEDIA_REGISTRY.roomInterior.fallbackSrc}
                        alt={MEDIA_REGISTRY.roomInterior.alt}
                        className="room-showcase-bg-img"
                      />
                      <div className="room-showcase-photo-overlay"></div>
                      <div className="room-showcase-photo-content">
                        <div className="room-showcase-header-top">
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span className="badge badge-gold" style={{ background: 'rgba(255, 255, 255, 0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.4)' }}>
                              {currentRoom.hostelType} HOSTEL
                            </span>
                            <span className="status-badge-active">ACTIVE RESIDENCE</span>
                          </div>
                          <div className="room-allotted-since">
                            <span className="allotted-lbl">Allotted Since</span>
                            <span className="allotted-date">{currentRoom.allocationDate}</span>
                          </div>
                        </div>
                        <h2 className="room-hero-title">
                          Room {currentRoom.roomNumber} &bull; {currentRoom.hostelName}
                        </h2>
                        <p className="room-hero-subtitle">
                          {currentRoom.hostelAddress || 'Government Polytechnic Sakoli Campus'}
                        </p>
                      </div>
                    </div>

                    <div className="room-showcase-body">
                      <h3 style={{ fontSize: '1.15rem', color: '#0f172a', fontWeight: 800, marginBottom: '1.25rem' }}>
                        Room Specifications &amp; Live Bed Metrics
                      </h3>

                      <div className="room-metrics-row">
                        <div className="room-metric-box">
                          <div className="metric-label">Room Number</div>
                          <div className="metric-value">{currentRoom.roomNumber}</div>
                        </div>
                        <div className="room-metric-box">
                          <div className="metric-label">Floor Level</div>
                          <div className="metric-value">
                            {currentRoom.floor === 0 ? 'Ground' : `Floor ${currentRoom.floor}`}
                          </div>
                        </div>
                        <div className="room-metric-box">
                          <div className="metric-label">Total Bed Capacity</div>
                          <div className="metric-value">{currentRoom.capacity} Beds</div>
                        </div>
                        <div className="room-metric-box">
                          <div className="metric-label">Current Occupancy</div>
                          <div className="metric-value">{currentRoom.currentOccupancy} Active</div>
                        </div>
                        <div className="room-metric-box">
                          <div className="metric-label">Available Beds</div>
                          <div className="metric-value" style={{ color: currentRoom.availableBeds > 0 ? '#10b981' : '#ef4444' }}>
                            {currentRoom.availableBeds} Vacant
                          </div>
                        </div>
                      </div>

                      <div className="guidelines-box" style={{ marginTop: '1.25rem' }}>
                        <h4 className="guidelines-title">Room Occupancy &amp; Maintenance Policy</h4>
                        <p style={{ fontSize: '0.875rem', color: '#475569', margin: 0, lineHeight: '1.6' }}>
                          This bed allocation is linked to your Enrollment ID ({profile?.enrollmentNumber}). Room changes or checkout require approval from the Hostel Warden.
                        </p>
                      </div>

                      <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setRoomQrModalOpen(true)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}
                        >
                          <IconQrCode size={18} />
                          <span>Print Room QR Door Poster</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => handleTabChange('complaints')}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}
                        >
                          <IconGrievance size={18} />
                          <span>Report Room Issue</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="empty-state-panel">
                    <div className="empty-icon-circle">
                      <IconRoom size={32} />
                    </div>
                    <h2 className="empty-state-title">No Active Room Allocation</h2>
                    <p className="empty-state-desc">
                      You do not have an active hostel bed assignment yet. Please check with the hostel office once merit allotment is finalized.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 3: ALLOCATION HISTORY                                     */}
            {/* ============================================================= */}
            {activeTab === 'allocations' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      Your Allotted Rooms Over Time
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={loadAllocations}
                    className="btn btn-secondary btn-sm"
                    disabled={loadingAllocations}
                  >
                    {loadingAllocations ? 'Refreshing...' : 'Refresh Records'}
                  </button>
                </div>

                {loadingAllocations ? (
                  <div className="portal-loading-card">
                    <span className="spinner"></span>
                    <p>Loading historical records...</p>
                  </div>
                ) : allocations.length === 0 ? (
                  <div className="empty-state-panel">
                    <div className="empty-icon-circle">
                      <IconHistory size={32} />
                    </div>
                    <h2 className="empty-state-title">No Allocation History Found</h2>
                    <p className="empty-state-desc">
                      There are no past or active room allocations associated with your student account yet.
                    </p>
                  </div>
                ) : (
                  <div className="student-data-table-wrap">
                    <table className="student-data-table">
                      <thead>
                        <tr>
                          <th>Allocation ID</th>
                          <th>Hostel &amp; Wing</th>
                          <th>Room Number</th>
                          <th>Floor</th>
                          <th>Allotted On</th>
                          <th>Checkout Date</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allocations.map((a) => (
                          <tr key={a.id}>
                            <td className="font-mono font-bold">#ALC-{a.id}</td>
                            <td>{a.room?.hostel?.name || currentRoom?.hostelName || 'Hostel'}</td>
                            <td className="font-bold">Room {a.room?.roomNumber}</td>
                            <td>Floor {a.room?.floor}</td>
                            <td>{a.allocationDate}</td>
                            <td>{a.checkoutDate || <span style={{ color: '#94a3b8' }}>Active Allotment</span>}</td>
                            <td>
                              {a.active ? (
                                <span className="pulse-badge green"><span className="dot"></span>ACTIVE</span>
                              ) : (
                                <span className="pulse-badge blue"><span className="dot"></span>COMPLETED</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 4: MY PROFILE                                             */}
            {/* ============================================================= */}
            {activeTab === 'profile' && (
              <div className="profile-section-container">
                {/* Executive Profile Hero Banner */}
                <div className="profile-hero-card">
                  <div className="profile-hero-left">
                    <div className="profile-avatar-large">
                      <span>{displayName.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}</span>
                    </div>
                    <div className="profile-hero-info">
                      <div className="profile-badge-row">
                        <span className="profile-verified-badge">
                          <IconShield size={14} />
                          <span>Verified MSBTE Resident</span>
                        </span>
                        <span className="profile-quota-tag">Govt. Polytechnic Sakoli</span>
                      </div>
                      <h2 className="profile-name-title">{displayName}</h2>
                      <div className="profile-meta-pills">
                        <span className="meta-chip font-mono">
                          <IconShield size={13} />
                          <span>{profile?.enrollmentNumber || user?.enrollmentNumber || 'Verified'}</span>
                        </span>
                        <span className="meta-chip">
                          <IconGraduationCap size={14} />
                          <span>{profile?.course || 'Diploma Engineering'}</span>
                        </span>
                        <span className="meta-chip">
                          <span>Semester {profile?.semester || '-'}</span>
                        </span>
                        <span className="meta-chip room-chip">
                          <IconRoom size={14} />
                          <span>{currentRoom ? `Room ${currentRoom.roomNumber}` : 'Room Pending'}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="profile-hero-actions">
                    <button
                      type="button"
                      onClick={() => setIdCardModalOpen(true)}
                      className="btn btn-id-card"
                      id="btn-profile-view-id"
                    >
                      <IconIdCard size={18} />
                      <span>Smart Resident ID</span>
                    </button>
                    <button
                      id="btn-edit-phone"
                      type="button"
                      onClick={openEditPhoneModal}
                      className="btn btn-edit-contact"
                    >
                      <IconPhone size={16} />
                      <span>Edit Phone</span>
                    </button>
                    <button
                      id="btn-open-change-password"
                      type="button"
                      onClick={() => setChangePwdModalOpen(true)}
                      className="btn btn-edit-contact"
                    >
                      <IconShield size={16} />
                      <span>Change Password</span>
                    </button>
                  </div>
                </div>

                {/* Profile Information Dual Cards */}
                <div className="profile-card-grid">
                  {/* Card 1: Academic & Institutional Identity */}
                  <div className="profile-data-card">
                    <div className="card-heading-bar">
                      <div className="card-icon-tag icon-blue">
                        <IconGraduationCap size={22} />
                      </div>
                      <div>
                        <h3 className="card-main-title">Academic Details</h3>
                        <p className="card-sub-title">Official MSBTE enrollment &amp; branch details</p>
                      </div>
                    </div>

                    <div className="profile-field-list">
                      <div className="profile-field-row">
                        <span className="field-label">Student Full Name</span>
                        <span className="field-value strong">{profile?.fullName || displayName}</span>
                      </div>
                      <div className="profile-field-row">
                        <span className="field-label">Enrollment Number</span>
                        <span className="field-value badge-val">
                          <span className="enrollment-badge">{profile?.enrollmentNumber || 'N/A'}</span>
                        </span>
                      </div>
                      <div className="profile-field-row">
                        <span className="field-label">Branch / Course</span>
                        <span className="field-value">{profile?.course || 'Diploma Engineering'}</span>
                      </div>
                      <div className="profile-field-row">
                        <span className="field-label">Current Semester</span>
                        <span className="field-value">Semester {profile?.semester || '-'}</span>
                      </div>
                      <div className="profile-field-row">
                        <span className="field-label">Campus Institute</span>
                        <span className="field-value">Government Polytechnic Sakoli</span>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Contact & Housing Credentials */}
                  <div className="profile-data-card">
                    <div className="card-heading-bar">
                      <div className="card-icon-tag icon-emerald">
                        <IconShield size={22} />
                      </div>
                      <div>
                        <h3 className="card-main-title">Contact &amp; Hostel Info</h3>
                        <p className="card-sub-title">Keep your mobile number updated for alerts</p>
                      </div>
                    </div>

                    <div className="profile-field-list">
                      <div className="profile-field-row">
                        <span className="field-label">Email Address</span>
                        <span className="field-value">{profile?.email || user?.email}</span>
                      </div>
                      <div className="profile-field-row">
                        <span className="field-label">Mobile Number</span>
                        <span className="field-value phone-val">
                          <strong>{profile?.phone || 'Not Registered'}</strong>
                          <button
                            type="button"
                            onClick={openEditPhoneModal}
                            className="btn-link-edit"
                            title="Update contact phone"
                          >
                            Change
                          </button>
                        </span>
                      </div>
                      <div className="profile-field-row">
                        <span className="field-label">Allotted Hostel</span>
                        <span className="field-value">{currentRoom?.hostelName || 'Pending Assignment'}</span>
                      </div>
                      <div className="profile-field-row">
                        <span className="field-label">Room &amp; Floor</span>
                        <span className="field-value">
                          {currentRoom ? `Room ${currentRoom.roomNumber} (Floor ${currentRoom.floor})` : 'Pending'}
                        </span>
                      </div>
                      <div className="profile-field-row">
                        <span className="field-label">Account Role</span>
                        <span className="field-value">
                          <span className="role-chip">{user?.role || 'STUDENT'}</span>
                        </span>
                      </div>
                      <div className="profile-field-row">
                        <span className="field-label">Portal Password</span>
                        <span className="field-value phone-val">
                          <strong>&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;</strong>
                          <button
                            type="button"
                            onClick={() => setChangePwdModalOpen(true)}
                            className="btn-link-edit"
                            title="Change portal password"
                          >
                            Change
                          </button>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="guidelines-box profile-notice-box">
                  <h4 className="guidelines-title">Need to correct your Name, Branch, or Enrollment No?</h4>
                  <p style={{ fontSize: '0.875rem', color: '#475569', margin: 0, lineHeight: '1.6' }}>
                    You can update your mobile phone number directly above anytime. Academic fields are verified with the Polytechnic Student Section — contact the Hostel Office if any academic detail needs correction.
                  </p>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 5: MY ATTENDANCE                                           */}
            {/* ============================================================= */}
            {activeTab === 'attendance' && (
              <div>
                <div className="section-action-bar" style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      Select Month to View Attendance
                    </h3>
                  </div>

                  {/* Month Selector */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <label htmlFor="student-month-select" style={{ fontSize: '0.875rem', fontWeight: 600, color: '#334155' }}>
                      Month:
                    </label>
                    <input
                      id="student-month-select"
                      type="month"
                      value={selectedMonth}
                      onChange={(e) => handleAttendanceMonthChange(e.target.value)}
                      style={{
                        padding: '0.45rem 0.75rem',
                        borderRadius: '0.5rem',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.875rem',
                        color: '#0f172a',
                        background: 'white'
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        loadAttendanceSummary(selectedMonth);
                        loadAttendanceHistory(historyDateFrom, historyDateTo, historyFilterStatus);
                      }}
                      disabled={loadingAttendanceSummary || loadingAttendanceHistory}
                    >
                      {loadingAttendanceSummary ? 'Refreshing...' : 'Refresh'}
                    </button>
                  </div>
                </div>

                {/* Friendly Attendance Policy Box */}
                <div className="attendance-calc-formula">
                  <strong>Attendance Rule:</strong> Keep at least <strong>75% monthly attendance</strong>. Approved Gate Passes count as Authorized Leave and won&apos;t hurt your standing.
                </div>

                {/* Monthly KPI Metrics */}
                {loadingAttendanceSummary ? (
                  <div className="portal-loading-card">
                    <span className="spinner"></span>
                    <p>Loading monthly attendance...</p>
                  </div>
                ) : attendanceSummary ? (
                  <div className="student-attendance-kpis">
                    <div className={`student-attendance-card ${attendanceSummary.attendancePercentage >= 75 ? 'card-green' : attendanceSummary.attendancePercentage >= 50 ? 'card-amber' : 'card-red'}`}>
                      <div className="stat-card-title">Monthly Attendance</div>
                      <div className={`attendance-percentage-gauge ${attendanceSummary.attendancePercentage >= 75 ? 'good' : attendanceSummary.attendancePercentage >= 50 ? 'warning' : 'danger'}`}>
                        {attendanceSummary.attendancePercentage.toFixed(1)}%
                      </div>
                      <div className="stat-card-detail">
                        {attendanceSummary.attendancePercentage >= 75 ? 'Good Standing (>= 75%)' : 'Below 75% Requirement'}
                      </div>
                    </div>

                    <div className="student-attendance-card card-green">
                      <div className="stat-card-title">Present Days</div>
                      <div className="stat-card-value" style={{ color: '#10b981' }}>
                        {attendanceSummary.presentDays}
                      </div>
                      <div className="stat-card-detail">Verified in hostel room</div>
                    </div>

                    <div className="student-attendance-card card-red">
                      <div className="stat-card-title">Absent Days</div>
                      <div className="stat-card-value" style={{ color: '#ef4444' }}>
                        {attendanceSummary.absentDays}
                      </div>
                      <div className="stat-card-detail">Missed night roll calls</div>
                    </div>

                    <div className="student-attendance-card card-amber">
                      <div className="stat-card-title">Authorized Leave</div>
                      <div className="stat-card-value" style={{ color: '#f59e0b' }}>
                        {attendanceSummary.onLeaveDays}
                      </div>
                      <div className="stat-card-detail">Approved pass / medical</div>
                    </div>

                    <div className="student-attendance-card card-blue">
                      <div className="stat-card-title">Total Marked Days</div>
                      <div className="stat-card-value">
                        {attendanceSummary.totalMarkedDays}
                      </div>
                      <div className="stat-card-detail">In {attendanceSummary.month}</div>
                    </div>
                  </div>
                ) : null}

                {/* Attendance History Section */}
                <div className="saas-card" style={{ padding: '1.5rem', marginTop: '1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                    <div>
                      <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Day-by-Day Roll Call Log
                      </h3>
                      <p style={{ fontSize: '0.8125rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
                        Filter by date range or status to check any specific night.
                      </p>
                    </div>
                    <span className="pulse-badge blue">{attendanceHistory.length} Days Recorded</span>
                  </div>

                  {/* Filter Controls */}
                  <form onSubmit={handleStudentHistorySearch} className="student-filter-controls">
                    <div style={{ flex: '1 1 140px' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                        From Date:
                      </label>
                      <input
                        type="date"
                        className="form-input"
                        value={historyDateFrom}
                        onChange={(e) => setHistoryDateFrom(e.target.value)}
                        style={{ width: '100%', padding: '0.45rem 0.65rem', fontSize: '0.875rem' }}
                      />
                    </div>

                    <div style={{ flex: '1 1 140px' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                        To Date:
                      </label>
                      <input
                        type="date"
                        className="form-input"
                        value={historyDateTo}
                        onChange={(e) => setHistoryDateTo(e.target.value)}
                        style={{ width: '100%', padding: '0.45rem 0.65rem', fontSize: '0.875rem' }}
                      />
                    </div>

                    <div style={{ flex: '1 1 140px' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                        Status:
                      </label>
                      <select
                        className="form-input"
                        value={historyFilterStatus}
                        onChange={(e) => setHistoryFilterStatus(e.target.value)}
                        style={{ width: '100%', padding: '0.45rem 0.65rem', fontSize: '0.875rem' }}
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="PRESENT">Present</option>
                        <option value="ABSENT">Absent</option>
                        <option value="ON_LEAVE">On Leave</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={loadingAttendanceHistory}>
                        {loadingAttendanceHistory ? 'Filtering...' : 'Filter'}
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={handleStudentHistoryReset} disabled={loadingAttendanceHistory}>
                        Reset
                      </button>
                    </div>
                  </form>

                  {loadingAttendanceHistory ? (
                    <div className="portal-loading-card">
                      <span className="spinner"></span>
                      <p>Loading roll call records...</p>
                    </div>
                  ) : attendanceHistory.length === 0 ? (
                    <div className="empty-state-panel" style={{ padding: '2rem 1rem' }}>
                      <div className="empty-icon-circle">
                        <IconAttendance size={28} />
                      </div>
                      <h4 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem 0' }}>
                        No Attendance Records Found
                      </h4>
                      <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>
                        No night roll calls have been marked for the selected date range.
                      </p>
                    </div>
                  ) : (
                    <div className="student-data-table-wrap">
                      <table className="student-data-table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Status</th>
                            <th>Hostel &amp; Room</th>
                            <th>Remarks</th>
                            <th>Verified By</th>
                            <th>Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {attendanceHistory.map((rec) => (
                            <tr key={rec.id}>
                              <td className="font-bold">{rec.attendanceDate}</td>
                              <td>
                                {rec.status === 'PRESENT' ? (
                                  <span className="pulse-badge green"><span className="dot"></span>PRESENT</span>
                                ) : rec.status === 'ABSENT' ? (
                                  <span className="pulse-badge red"><span className="dot"></span>ABSENT</span>
                                ) : (
                                  <span className="pulse-badge amber"><span className="dot"></span>ON LEAVE</span>
                                )}
                              </td>
                              <td>
                                <div>{rec.hostelName}</div>
                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Room {rec.roomNumber}</span>
                              </td>
                              <td>
                                {rec.remarks ? rec.remarks : <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>—</span>}
                              </td>
                              <td>
                                {rec.recordedByWardenName || `Warden #${rec.recordedByWardenId}`}
                              </td>
                              <td style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                {rec.updatedAt ? new Date(rec.updatedAt).toLocaleString() : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 6: REPORT A PROBLEM / GRIEVANCES                           */}
            {/* ============================================================= */}
            {activeTab === 'complaints' && (
              <StudentComplaintSection
                currentRoomNumber={currentRoom?.roomNumber || ''}
                hostelName={currentRoom?.hostelName || ''}
              />
            )}

            {/* ============================================================= */}
            {/* TAB 7: DIGITAL GATE PASS & OUTING                             */}
            {/* ============================================================= */}
            {activeTab === 'gatepass' && (
              <DigitalGatePassManager role="STUDENT" />
            )}

            {/* ============================================================= */}
            {/* TAB 8: MESS TIMETABLE & QUALITY INDEX                         */}
            {/* ============================================================= */}
            {activeTab === 'mess' && (
              <MessManagementSection role="STUDENT" />
            )}

            {/* ============================================================= */}
            {/* TAB 9: FEES, RECEIPTS & NO-DUES CLEARANCE (NOC)               */}
            {/* ============================================================= */}
            {activeTab === 'fees' && (
              <FeeManagerSection role="STUDENT" />
            )}

            {/* ============================================================= */}
            {/* TAB 10: DIGITAL NOTICE BOARD & CIRCULARS                      */}
            {/* ============================================================= */}
            {activeTab === 'notices' && (
              <NoticeBoardManager role="STUDENT" />
            )}
          </main>
        </div>

        {/* ============================================================= */}
        {/* MOBILE BOTTOM APP NAVIGATION BAR (Phones <= 768px)            */}
        {/* ============================================================= */}
        <nav className="mobile-bottom-nav" aria-label="Bottom Navigation">
          <button
            type="button"
            className={`bottom-nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => handleTabChange('overview')}
          >
            <IconOverview size={20} />
            <span>Home</span>
          </button>
          <button
            type="button"
            className={`bottom-nav-item ${activeTab === 'gatepass' ? 'active' : ''}`}
            onClick={() => handleTabChange('gatepass')}
          >
            <IconGatePass size={20} />
            <span>Gate Pass</span>
          </button>
          <button
            type="button"
            className={`bottom-nav-item ${activeTab === 'mess' ? 'active' : ''}`}
            onClick={() => handleTabChange('mess')}
          >
            <IconMess size={20} />
            <span>Mess</span>
          </button>
          <button
            type="button"
            className={`bottom-nav-item ${activeTab === 'fees' ? 'active' : ''}`}
            onClick={() => handleTabChange('fees')}
          >
            <IconFees size={20} />
            <span>Fees</span>
          </button>
          <button
            type="button"
            className={`bottom-nav-item ${mobileMenuOpen ? 'active' : ''}`}
            onClick={() => setMobileMenuOpen(true)}
          >
            <IconBuilding size={20} />
            <span>All Menu</span>
          </button>
        </nav>

        {/* ============================================================= */}
        {/* MOBILE "ALL SERVICES" SLIDE-UP DRAWER                         */}
        {/* ============================================================= */}
        {mobileMenuOpen && (
          <div className="mobile-drawer-backdrop" onClick={() => setMobileMenuOpen(false)}>
            <div className="mobile-drawer-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="mobile-drawer-handle"></div>
              <div className="mobile-drawer-header">
                <div>
                  <h3>All Student Services</h3>
                  <p>Tap any option to jump straight there</p>
                </div>
                <button type="button" className="btn-close-modal" onClick={() => setMobileMenuOpen(false)}>
                  &times;
                </button>
              </div>

              <div className="mobile-drawer-grid">
                {flatNavItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`mobile-drawer-tile ${activeTab === item.key ? 'active' : ''}`}
                    onClick={() => handleTabChange(item.key)}
                  >
                    <div className="drawer-tile-icon">{item.icon}</div>
                    <span className="drawer-tile-title">{item.title}</span>
                    {item.badge && <span className="drawer-tile-badge">{item.badge}</span>}
                  </button>
                ))}
              </div>

              <div className="mobile-drawer-footer">
                <button
                  type="button"
                  className="btn btn-id-card"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setIdCardModalOpen(true);
                  }}
                >
                  <IconIdCard size={16} />
                  <span>ID Card</span>
                </button>
                <button
                  type="button"
                  className="btn btn-student-sos"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSosModalOpen(true);
                  }}
                >
                  <IconSos size={16} />
                  <span>SOS</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={logout}
                >
                  <IconLogout size={16} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* MODAL: QUICK STUDENT PORTAL HELP GUIDE                        */}
        {/* ============================================================= */}
        {helpGuideOpen && (
          <div className="student-modal-backdrop" onClick={() => setHelpGuideOpen(false)}>
            <div className="student-modal-card help-guide-modal" onClick={(e) => e.stopPropagation()}>
              <div className="student-modal-header">
                <h3 className="student-modal-title">How to Use Student Portal</h3>
                <button type="button" className="btn-close-modal" onClick={() => setHelpGuideOpen(false)}>
                  &times;
                </button>
              </div>
              <div className="help-guide-list">
                <div className="help-guide-item" onClick={() => { setHelpGuideOpen(false); handleTabChange('gatepass'); }}>
                  <strong>1. Going out or going home?</strong>
                  <p>Open <b>Gate Pass (Outing)</b> &rarr; Apply &rarr; Show approved QR at the main gate.</p>
                </div>
                <div className="help-guide-item" onClick={() => { setHelpGuideOpen(false); handleTabChange('complaints'); }}>
                  <strong>2. Fan, water tap, or Wi-Fi not working?</strong>
                  <p>Open <b>Report a Problem</b> &rarr; Pick issue category &rarr; Submit ticket with your room no.</p>
                </div>
                <div className="help-guide-item" onClick={() => { setHelpGuideOpen(false); handleTabChange('fees'); }}>
                  <strong>3. Checking fees or printing receipt / NOC?</strong>
                  <p>Open <b>Fees &amp; NOC Receipt</b> &rarr; Download receipts or verify No-Dues status.</p>
                </div>
                <div className="help-guide-item" onClick={() => { setHelpGuideOpen(false); setSosModalOpen(true); }}>
                  <strong>4. Medical or urgent emergency?</strong>
                  <p>Tap the red <b>Emergency SOS</b> button anytime to alert all wardens instantly.</p>
                </div>
              </div>
              <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-primary" onClick={() => setHelpGuideOpen(false)}>
                  Got It
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* MODAL: EDIT PHONE NUMBER                                      */}
        {/* ============================================================= */}
        {editPhoneModalOpen && (
          <div className="student-modal-backdrop" onClick={() => !savingPhone && setEditPhoneModalOpen(false)}>
            <div className="student-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="student-modal-header">
                <h3 className="student-modal-title">Update Contact Phone</h3>
                <button
                  type="button"
                  className="btn-close-modal"
                  onClick={() => setEditPhoneModalOpen(false)}
                  disabled={savingPhone}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handlePhoneUpdateSubmit}>
                <div style={{ marginBottom: '1.25rem' }}>
                  <label htmlFor="student-phone-input" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 700, color: '#334155', marginBottom: '0.5rem' }}>
                    Mobile Phone Number <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    id="student-phone-input"
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="e.g. 9822110011"
                    maxLength={20}
                    required
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      borderRadius: '0.5rem',
                      border: '1px solid #cbd5e1',
                      fontSize: '1rem',
                      color: '#0f172a'
                    }}
                  />
                  <small style={{ color: '#64748b', fontSize: '0.8125rem', marginTop: '0.35rem', display: 'block' }}>
                    Used for important hostel updates and emergency alerts.
                  </small>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setEditPhoneModalOpen(false)}
                    disabled={savingPhone}
                  >
                    Cancel
                  </button>
                  <button
                    id="btn-save-phone"
                    type="submit"
                    className="btn btn-primary"
                    disabled={savingPhone}
                  >
                    {savingPhone ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: RESIDENT ID CARD */}
        {idCardModalOpen && (
          <ResidentIdCardModal
            student={{
              fullName: displayName,
              enrollmentNumber: profile?.enrollmentNumber || user?.enrollmentNumber,
              course: profile?.course,
              semester: profile?.semester,
              phone: profile?.phone,
              hostelName: currentRoom?.hostelName || 'Government Polytechnic Hostel',
              roomNumber: currentRoom?.roomNumber || 'Pending'
            }}
            onClose={() => setIdCardModalOpen(false)}
          />
        )}

        {/* MODAL: EMERGENCY SOS PANIC */}
        <EmergencySosModal isOpen={sosModalOpen} onClose={() => setSosModalOpen(false)} />

        {/* MODAL: CHANGE PASSWORD */}
        <ChangePasswordModal isOpen={changePwdModalOpen} onClose={() => setChangePwdModalOpen(false)} />

        {/* MODAL: ROOM QR CODE POSTER */}
        {roomQrModalOpen && (
          <RoomQrCodeModal
            room={currentRoom || { roomNumber: 'Pending', capacity: 3, floor: '1' }}
            hostelName={currentRoom?.hostelName || 'Government Polytechnic Hostel'}
            onClose={() => setRoomQrModalOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
