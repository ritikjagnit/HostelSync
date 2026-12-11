import React, { useState, useEffect } from 'react';
import { getApiUrl } from '../config/api';
import './PublicMeritListModal.css';

export default function PublicMeritListModal({ isOpen, onClose, onTrackStatusClick }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [blockFilter, setBlockFilter] = useState('ALL'); // 'ALL' | 'MALE' | 'FEMALE' | 'SELECTED' | 'WAITLIST'
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    fetch(getApiUrl('/api/admissions/merit-list'))
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load official merit list at this moment.');
        return res.json();
      })
      .then((json) => {
        if (active) {
          setData(json);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to connect to server.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const formatFloorLabel = (floor) => {
    if (floor === null || floor === undefined) return '';
    if (floor === 0) return 'Ground Floor';
    if (floor === 1) return '1st Floor';
    if (floor === 2) return '2nd Floor';
    if (floor === 3) return '3rd Floor';
    return `${floor}th Floor`;
  };

  if (!isOpen) return null;

  const entries = data?.entries || [];
  const filteredEntries = entries.filter((item) => {
    if (blockFilter === 'MALE' && item.gender !== 'MALE') return false;
    if (blockFilter === 'FEMALE' && item.gender !== 'FEMALE') return false;
    if (blockFilter === 'SELECTED' && item.status !== 'SELECTED' && item.status !== 'ADMITTED') return false;
    if (blockFilter === 'WAITLIST' && item.status !== 'PENDING') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = item.fullName?.toLowerCase().includes(q);
      const matchApp = item.applicationNumber?.toLowerCase().includes(q);
      const matchEnr = item.enrollmentNumber?.toLowerCase().includes(q);
      const matchCourse = item.course?.toLowerCase().includes(q);
      if (!matchName && !matchApp && !matchEnr && !matchCourse) return false;
    }
    return true;
  });

  return (
    <div className="pml-backdrop" onClick={onClose}>
      <div className="pml-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pml-header">
          <div>
            <div className="pml-gov-badge">
              <span className="pml-flag-strip"></span>
              <span>GOVERNMENT POLYTECHNIC SAKOLI &bull; DTE CODE: 04008</span>
            </div>
            <h2 className="pml-title">
              {data?.meritListTitle || 'Hostel Admission Merit & Selection List'}
            </h2>
            <p className="pml-subtitle">
              Academic Session {data?.academicYear || '2026-27'} &bull; Ranked by DTE Maharashtra Category Reservation, Merit % &amp; Distance
            </p>
          </div>
          <div className="pml-header-actions no-print">
            {data?.published && (
              <button type="button" className="pml-btn-print" onClick={() => window.print()}>
                Print / Save PDF
              </button>
            )}
            <button type="button" className="pml-close-btn" onClick={onClose} aria-label="Close">
              &times;
            </button>
          </div>
        </div>

        <div className="pml-body">
          {loading ? (
            <div className="pml-state-box">
              <span className="pml-spinner"></span>
              <p>Loading official hostel merit list...</p>
            </div>
          ) : error ? (
            <div className="pml-state-box error">
              <h4>Backend Connection Unavailable</h4>
              <p>{error}</p>
            </div>
          ) : !data?.published ? (
            <div className="pml-state-box draft">
              <div className="pml-draft-badge">MERIT LIST UNDER SCRUTINY</div>
              <h3>Final Merit List Not Yet Published</h3>
              <p>
                The Hostel Admission Committee is currently verifying applicant credentials, reservation categories, and vacant beds (<strong>{data?.boysVacantBeds ?? 0} Boys</strong> &bull; <strong>{data?.girlsVacantBeds ?? 0} Girls</strong> beds available).
              </p>
              <div className="pml-state-actions">
                <button
                  type="button"
                  className="pml-btn-primary"
                  onClick={() => {
                    onClose();
                    if (onTrackStatusClick) onTrackStatusClick('');
                  }}
                >
                  Track Individual Application Status &rarr;
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Live Summary Strip */}
              <div className="pml-summary-strip">
                <div className="pml-stat-chip">
                  <span className="lbl">Boys Selected</span>
                  <span className="val boys">{data.totalSelectedBoys}</span>
                </div>
                <div className="pml-stat-chip">
                  <span className="lbl">Girls Selected</span>
                  <span className="val girls">{data.totalSelectedGirls}</span>
                </div>
                <div className="pml-stat-chip">
                  <span className="lbl">Waitlisted</span>
                  <span className="val amber">{data.totalWaitlisted}</span>
                </div>
                <div className="pml-stat-chip">
                  <span className="lbl">Published On</span>
                  <span className="val date">
                    {data.publishedAt ? new Date(data.publishedAt).toLocaleDateString('en-IN') : 'Active'}
                  </span>
                </div>
              </div>

              {/* Filter & Search Toolbar */}
              <div className="pml-toolbar no-print">
                <div className="pml-filter-tabs">
                  {[
                    { key: 'ALL', label: `All (${entries.length})` },
                    { key: 'SELECTED', label: 'Selected / Admitted' },
                    { key: 'MALE', label: 'Boys Hostel' },
                    { key: 'FEMALE', label: 'Girls Hostel' },
                    { key: 'WAITLIST', label: 'Waitlist' }
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      className={`pml-tab-btn ${blockFilter === tab.key ? 'active' : ''}`}
                      onClick={() => setBlockFilter(tab.key)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="pml-search-box">
                  <input
                    type="text"
                    placeholder="Search your Name, App No, or Enrollment..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              {/* Merit Table */}
              {filteredEntries.length === 0 ? (
                <div className="pml-state-box">
                  <p>No candidates match your current filter or search query.</p>
                </div>
              ) : (
                <div className="pml-table-wrap">
                  <table className="pml-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>App Number</th>
                        <th>Candidate Name</th>
                        <th>Branch &amp; Sem</th>
                        <th>Block</th>
                        <th>Category</th>
                        <th>Merit %</th>
                        <th>Distance</th>
                        <th>Allotted Quota</th>
                        <th>Allotted Hostel / Floor / Room</th>
                        <th>Status</th>
                        <th className="no-print">Reporting Slip</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEntries.map((row) => (
                        <tr key={row.applicationNumber} className={row.status === 'PENDING' ? 'row-waitlist' : ''}>
                          <td>
                            <span className={`pml-rank-badge ${row.status === 'PENDING' ? 'wait' : 'win'}`}>
                              #{row.meritRank ?? '-'}
                            </span>
                          </td>
                          <td className="font-mono">{row.applicationNumber}</td>
                          <td>
                            <div className="pml-name">{row.fullName}</div>
                            <div className="pml-enr">{row.enrollmentNumber}</div>
                          </td>
                          <td>
                            <div className="pml-course">{row.course}</div>
                            <span className="pml-sem">Sem {row.semester}</span>
                          </td>
                          <td>
                            <span className={`pml-block ${row.gender === 'MALE' ? 'boys' : 'girls'}`}>
                              {row.gender === 'MALE' ? 'Boys' : 'Girls'}
                            </span>
                          </td>
                          <td><span className="pml-cat">{row.category}</span></td>
                          <td className="pml-merit">{row.meritPercentage}%</td>
                          <td>{row.distanceFromCollege} km</td>
                          <td>
                            <span className={`pml-quota ${row.allottedQuota === 'WAITLIST' ? 'wait' : 'ok'}`}>
                              {row.allottedQuota || 'MERIT'}
                            </span>
                          </td>
                          <td>
                            {row.allocatedRoomNumber ? (
                              <div className="pml-room-allot">
                                <strong>{row.allocatedHostelName || (row.gender === 'MALE' ? 'Sahyadri Boys Hostel' : 'Jijau Girls Hostel')}</strong>
                                <span>
                                  {formatFloorLabel(row.allocatedRoomFloor) ? `${formatFloorLabel(row.allocatedRoomFloor)} • ` : ''}
                                  Room {row.allocatedRoomNumber}
                                </span>
                              </div>
                            ) : (
                              <span className="pml-room-pending">
                                {row.status === 'PENDING' ? 'Waitlisted' : 'Office Desk Allotment'}
                              </span>
                            )}
                          </td>
                          <td>
                            <span className={`pml-status ${row.status.toLowerCase()}`}>
                              {row.status === 'ADMITTED'
                                ? 'ADMITTED'
                                : row.status === 'SELECTED'
                                ? 'SELECTED'
                                : 'WAITLIST'}
                            </span>
                          </td>
                          <td className="no-print">
                            {(row.status === 'SELECTED' || row.status === 'ADMITTED') && onTrackStatusClick ? (
                              <button
                                type="button"
                                className="pml-slip-btn"
                                onClick={() => {
                                  onClose();
                                  onTrackStatusClick(row.applicationNumber);
                                }}
                              >
                                Track / Slip
                              </button>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>&mdash;</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
