/**
 * 🛡️ THE BDCF CREW HQ — Authenticated Crew Operations Module
 * Live Firestore Battle Logs, Pending Approval Queue, Crew Roster & 4-Zone Time Clocks.
 * Strict XSS escaping (100% esc()), zero inline onclick handlers, full listener cleanup.
 */

import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const PROTECTED_COMMANDER_EMAIL = 'briandivacox@gmail.com';
const LOGS_PER_PAGE = 50;

const TIMEZONES = [
  { id: 'America/Los_Angeles', name: 'Pacific', short: 'PT', label: 'Pacific (PST)' },
  { id: 'America/Denver',      name: 'Mountain', short: 'MT', label: 'Mountain (MST)' },
  { id: 'America/Chicago',     name: 'Central', short: 'CT', label: 'Central (CST)' },
  { id: 'America/New_York',    name: 'Eastern', short: 'ET', label: 'Eastern (EST)' }
];

const HOLIDAY_PRESETS = ['Easter', 'Halloween', 'Christmas', 'Independence Day', 'Thanksgiving', 'New Year', 'Summer'];

// ── Strict HTML Escaping (100% of dynamic content) ──
function esc(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function toast(msg, type = 'info', ms = 4000) {
  if (typeof window.firebaseToast === 'function') {
    window.firebaseToast(msg, type, ms);
  }
}

function isLocalhostDomain() {
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1';
}

function getDemoAuthParam() {
  if (!isLocalhostDomain()) return null;
  try {
    const p = (new URLSearchParams(window.location.search).get('demoAuth') || '').toLowerCase();
    if (p === 'commander' || p === 'crew') return p;
  } catch (_) {}
  return null;
}

// ── Localhost-Only Demo Fixtures (NEVER used on non-localhost domains) ──
function createDemoFixtures() {
  return {
    battleLogs: [
      { id: 'bl_0001', gtaName: 'Gee_Edward', reported: true, requestKick: true, friendly: false, helper: false, hitList: true, notes: 'kept orbing and leaving and doing it again x3', member: 'Brian', timestamp: '2026-11-18T03:14:00Z', sourceRow: 5 },
      { id: 'bl_0002', gtaName: 'Glock#1534', reported: true, requestKick: true, friendly: false, helper: false, hitList: true, notes: 'dwarf forget, so we have no notes :(', member: 'Thafkndwarf', timestamp: '2026-11-19T05:22:00Z', sourceRow: 11 },
      { id: 'bl_0003', gtaName: 'V8 SwiFTYy', reported: false, requestKick: false, friendly: true, helper: false, hitList: false, notes: 'dwarf forget, so we have no notes :(', member: 'Thafkndwarf', timestamp: '2026-11-20T01:40:00Z', sourceRow: 9 },
      { id: 'bl_0004', gtaName: 'Inedibleroom119', reported: true, requestKick: true, friendly: false, helper: false, hitList: true, notes: 'dwarf forget, so we have no notes :(', member: 'Thafkndwarf', timestamp: '2026-11-21T04:05:00Z', sourceRow: 8 },
      { id: 'bl_0005', gtaName: 'Vaughn Victoro', reported: true, requestKick: false, friendly: false, helper: false, hitList: false, notes: 'dwarf forget, so we have no notes :(', member: 'Thafkndwarf', timestamp: '2026-11-22T02:30:00Z', sourceRow: 7 },
      { id: 'bl_0006', gtaName: 'TBSVirus', reported: false, requestKick: true, friendly: false, helper: false, hitList: true, notes: 'dwarf forget, so we have no notes :(', member: 'Thafkndwarf', timestamp: '2026-11-23T06:10:00Z', sourceRow: 10 },
      { id: 'bl_0007', gtaName: 'Smokey Wrecks', reported: true, requestKick: true, friendly: false, helper: false, hitList: true, notes: 'Targeted crew cargo convoy on Mk2', member: 'Soul', timestamp: '2026-12-01T04:15:00Z', sourceRow: 12 },
      { id: 'bl_0008', gtaName: 'Barbanegra#5927', reported: true, requestKick: true, friendly: false, helper: false, hitList: true, notes: 'Spawn trapped crew member outside LS Customs', member: 'Brian', timestamp: '2026-12-05T02:45:00Z', sourceRow: 13 },
      { id: 'bl_0009', gtaName: 'LS_Medic_99', reported: false, requestKick: false, friendly: true, helper: true, hitList: false, notes: 'Helped escort bunker & nightclub sell missions cleanly', member: 'Soul', timestamp: '2026-12-10T03:00:00Z', sourceRow: 14 }
    ],
    pendingLogs: [
      { id: 'pend_001', gtaName: 'OppressorGriefer99', reported: true, requestKick: true, friendly: false, helper: false, hitList: true, notes: 'Blew up acid lab delivery in public lobby', member: 'Orlaandoo007', submittedBy: 'Orlaandoo007', submittedAt: '2026-12-25T21:15:00Z' },
      { id: 'pend_002', gtaName: 'ChillHeistRunner', reported: false, requestKick: false, friendly: true, helper: true, hitList: false, notes: 'Ran Cayo setups with crew and took 15% cut', member: 'Slicker2004', submittedBy: 'Slicker2004', submittedAt: '2026-12-26T01:40:00Z' }
    ],
    crewApplications: [
      { id: 'app_001', name: 'Marcus V.', gamertag: 'VinewoodAce88', platform: 'Xbox Series X|S', submittedAt: '2026-12-24T19:20:00Z', status: 'Pending' }
    ],
    crewRoster: [
      { id: 'member_briandcox', gamertag: 'BrianDcox', role: 'Commander', joinDate: '2023-03-02', timezone: 'America/Los_Angeles', tzLabel: 'Pacific (PST)', email: 'briandivacox@gmail.com', active: true },
      { id: 'member_magicskid', gamertag: 'MagicsKid', role: 'Officer', joinDate: '2023-03-02', timezone: 'America/Los_Angeles', tzLabel: 'Pacific (PST)', email: '', active: true },
      { id: 'member_soulcrusher4217', gamertag: 'Soulcrusher4217', role: 'Officer', joinDate: '2023-07-24', timezone: 'America/Los_Angeles', tzLabel: 'Pacific (PST)', email: '', active: true },
      { id: 'member_thafkndwarf', gamertag: 'Thafkndwarf', role: 'Officer', joinDate: '2024-03-19', timezone: 'America/New_York', tzLabel: 'Eastern (EST)', email: '', active: true },
      { id: 'member_orlaandoo007', gamertag: 'Orlaandoo007', role: 'Crew', joinDate: '2025-03-08', timezone: 'America/Chicago', tzLabel: 'Central (CST)', email: '', active: true },
      { id: 'member_redwolf4203523', gamertag: 'Redwolf4203523', role: 'Crew', joinDate: '2025-03-10', timezone: 'America/Denver', tzLabel: 'Mountain (MST)', email: '', active: true },
      { id: 'member_axelcanin', gamertag: 'AxelCanin', role: 'Crew', joinDate: '2025-07-25', timezone: 'America/New_York', tzLabel: 'Eastern (EST)', email: '', active: true },
      { id: 'member_w1ck3dj05h', gamertag: 'W1CK3DJ05H', role: 'Crew', joinDate: '2025-12-09', timezone: 'America/Chicago', tzLabel: 'Central (CST)', email: '', active: true },
      { id: 'member_slicker2004', gamertag: 'Slicker2004', role: 'Crew', joinDate: '2026-01-08', timezone: 'America/Los_Angeles', tzLabel: 'Pacific (PST)', email: '', active: true }
    ],
    crewMeta: {
      foundedPc: '2023-03-02',
      foundedXbox: '2023-07-24',
      holidayPic: 'Easter'
    }
  };
}

// ── Module State ──
const state = {
  auth: { user: null, role: 'guest', isCrew: false, isAdmin: false, authDenied: false },
  demoMode: false,
  activeSubTab: 'logs',       // 'logs' | 'pending' | 'roster'
  activeQueueTab: 'pending',  // 'pending' | 'applications'
  searchQuery: '',
  flagFilter: 'all',          // 'all' | 'hitList' | 'reported' | 'requestKick' | 'friendly' | 'helper'
  memberFilter: 'all',
  page: 1,
  battleLogs: [],
  pendingLogs: [],
  crewApplications: [],
  crewRoster: [],
  crewMeta: {
    foundedPc: '2023-03-02',
    foundedXbox: '2023-07-24',
    holidayPic: 'Easter'
  },
  editingLogId: null,
  editingMemberId: null,
  pendingConfirmAction: null
};

let unsubscribers = [];
let clockIntervalId = null;
let delegatedBound = false;

// ── Utility Formatters ──
function getRoleOrder(role) {
  const r = String(role || '').toLowerCase();
  if (r === 'commander') return 0;
  if (r === 'officer') return 1;
  return 2;
}

function getTzInfo(tzId) {
  return TIMEZONES.find(z => z.id === tzId) || TIMEZONES[0];
}

function calcTenure(isoDateStr) {
  if (!isoDateStr || typeof isoDateStr !== 'string') return '—';
  const match = isoDateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '—';
  const startY = Number(match[1]);
  const startM = Number(match[2]);
  const startD = Number(match[3]);
  const now = new Date();
  const nowY = now.getFullYear();
  const nowM = now.getMonth() + 1;
  const nowD = now.getDate();

  let years = nowY - startY;
  let months = nowM - startM;
  let days = nowD - startD;

  if (days < 0) {
    const prevMonthDays = new Date(nowY, nowM - 1, 0).getDate();
    days += prevMonthDays;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }
  if (years < 0) {
    return '0y 0m 0d';
  }
  return `${years}y ${months}m ${days}d`;
}

function formatDateShort(isoOrTs) {
  if (!isoOrTs) return '—';
  let d = null;
  if (typeof isoOrTs === 'object' && typeof isoOrTs.toDate === 'function') {
    d = isoOrTs.toDate();
  } else if (typeof isoOrTs === 'object' && typeof isoOrTs.seconds === 'number') {
    d = new Date(isoOrTs.seconds * 1000);
  } else if (typeof isoOrTs === 'string') {
    const ymd = isoOrTs.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymd) {
      d = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
    } else {
      const parsed = new Date(isoOrTs);
      if (!Number.isNaN(parsed.getTime())) d = parsed;
      else return isoOrTs;
    }
  }
  if (!d || Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
  } catch (_) {
    return d.toISOString().slice(0, 10);
  }
}

function getDefaultLoggerName() {
  const emailLower = (state.auth.user?.email || '').toLowerCase();
  if (emailLower) {
    const matched = state.crewRoster.find(m => (m.email || '').toLowerCase() === emailLower);
    if (matched && matched.gamertag) return matched.gamertag;
  }
  if (state.auth.user?.displayName) return state.auth.user.displayName;
  if (emailLower) return emailLower.split('@')[0];
  return state.auth.role === 'commander' ? 'BrianDcox' : 'Crew Member';
}

function renderFlagPillsHtml(entry) {
  const pills = [];
  if (entry.hitList)     pills.push('<span class="hq-flag-pill hq-flag-hitlist">🎯 HIT LIST</span>');
  if (entry.reported)    pills.push('<span class="hq-flag-pill hq-flag-reported">⚠️ REPORTED</span>');
  if (entry.requestKick) pills.push('<span class="hq-flag-pill hq-flag-kick">🥾 KICK</span>');
  if (entry.friendly)    pills.push('<span class="hq-flag-pill hq-flag-friendly">🤝 FRIENDLY</span>');
  if (entry.helper)      pills.push('<span class="hq-flag-pill hq-flag-helper">🛡️ HELPER</span>');
  if (!pills.length)     pills.push('<span class="hq-flag-pill hq-flag-none">NONE</span>');
  return `<div class="hq-flags-wrap">${pills.join('')}</div>`;
}

function renderRolePillHtml(role) {
  const r = String(role || 'Crew').toLowerCase();
  if (r === 'commander') return '<span class="hq-role-pill hq-role-commander">👑 Commander</span>';
  if (r === 'officer')   return '<span class="hq-role-pill hq-role-officer">⭐ Officer</span>';
  return '<span class="hq-role-pill hq-role-crew">🎮 Crew</span>';
}

// ── Listener & Timer Cleanup ──
function teardownListenersAndClock() {
  unsubscribers.forEach(unsub => {
    try { if (typeof unsub === 'function') unsub(); } catch (_) {}
  });
  unsubscribers = [];
  if (clockIntervalId !== null) {
    clearInterval(clockIntervalId);
    clockIntervalId = null;
  }
}

function activateLocalDemoFallback() {
  if (!getDemoAuthParam()) return false;
  if (state.demoMode) return true;
  teardownListenersAndClock();
  state.demoMode = true;
  const fx = createDemoFixtures();
  state.battleLogs = fx.battleLogs;
  state.pendingLogs = fx.pendingLogs;
  state.crewApplications = fx.crewApplications;
  state.crewRoster = fx.crewRoster;
  state.crewMeta = fx.crewMeta;
  renderCurrentView();
  startLiveClockTicker();
  return true;
}

// ── Live Firestore Subscriptions ──
function startFirestoreSubscriptions() {
  teardownListenersAndClock();
  state.demoMode = false;

  const fb = window._bdcfFirebase;
  const demoParam = getDemoAuthParam();

  // On localhost with ?demoAuth=commander|crew and no real signed-in Google session,
  // avoid firing unauthenticated RPCs that would trigger console errors in headless QA.
  if (demoParam && (!fb || !fb.db || !fb.auth || !fb.auth.currentUser)) {
    activateLocalDemoFallback();
    return;
  }

  if (!fb || !fb.db) {
    renderCurrentView();
    startLiveClockTicker();
    return;
  }

  const db = fb.db;
  const onSnapError = (colName) => (err) => {
    if (getDemoAuthParam()) {
      activateLocalDemoFallback();
      return;
    }
    console.warn(`[Crew HQ] Snapshot error on ${colName}:`, err?.code || err?.message);
    if (err?.code === 'permission-denied') {
      toast(`⚠️ Permission denied reading ${colName}. Please verify your Crew access.`, 'error', 5000);
    }
  };

  // 1. Battle Logs
  unsubscribers.push(
    onSnapshot(collection(db, 'battle_logs'), (snap) => {
      const rows = [];
      snap.forEach(d => {
        const data = d.data() || {};
        rows.push({
          id: d.id,
          gtaName: String(data.gtaName || ''),
          reported: Boolean(data.reported),
          requestKick: Boolean(data.requestKick),
          friendly: Boolean(data.friendly),
          helper: Boolean(data.helper),
          hitList: Boolean(data.hitList),
          notes: String(data.notes || ''),
          member: String(data.member || ''),
          timestamp: data.timestamp || data.createdAt || '',
          sourceRow: Number(data.sourceRow || 0)
        });
      });
      // Sort newest / highest sourceRow first
      rows.sort((a, b) => {
        const ta = typeof a.timestamp === 'string' ? Date.parse(a.timestamp) || 0 : (a.timestamp?.seconds ? a.timestamp.seconds * 1000 : 0);
        const tb = typeof b.timestamp === 'string' ? Date.parse(b.timestamp) || 0 : (b.timestamp?.seconds ? b.timestamp.seconds * 1000 : 0);
        if (tb !== ta) return tb - ta;
        return (b.sourceRow || 0) - (a.sourceRow || 0);
      });
      state.battleLogs = rows;
      renderCurrentView();
    }, onSnapError('battle_logs'))
  );

  // 2. Pending Battle Logs
  unsubscribers.push(
    onSnapshot(collection(db, 'pending_battle_logs'), (snap) => {
      const rows = [];
      snap.forEach(d => {
        const data = d.data() || {};
        rows.push({
          id: d.id,
          gtaName: String(data.gtaName || ''),
          reported: Boolean(data.reported),
          requestKick: Boolean(data.requestKick),
          friendly: Boolean(data.friendly),
          helper: Boolean(data.helper),
          hitList: Boolean(data.hitList),
          notes: String(data.notes || ''),
          member: String(data.member || data.submittedBy || ''),
          submittedBy: String(data.submittedBy || data.member || ''),
          submittedAt: data.submittedAt || data.timestamp || ''
        });
      });
      rows.sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
      state.pendingLogs = rows;
      renderCurrentView();
    }, onSnapError('pending_battle_logs'))
  );

  // 3. Crew Roster
  unsubscribers.push(
    onSnapshot(collection(db, 'crew_roster'), (snap) => {
      const rows = [];
      snap.forEach(d => {
        const data = d.data() || {};
        const tzInfo = getTzInfo(data.timezone);
        rows.push({
          id: d.id,
          gamertag: String(data.gamertag || d.id),
          role: String(data.role || 'Crew'),
          joinDate: String(data.joinDate || ''),
          timezone: tzInfo.id,
          tzLabel: String(data.tzLabel || tzInfo.label),
          email: String(data.email || ''),
          active: data.active !== false
        });
      });
      rows.sort((a, b) => {
        const ro = getRoleOrder(a.role) - getRoleOrder(b.role);
        if (ro !== 0) return ro;
        return String(a.joinDate || '9999').localeCompare(String(b.joinDate || '9999'));
      });
      state.crewRoster = rows;
      renderCurrentView();
    }, onSnapError('crew_roster'))
  );

  // 4. Crew Meta (crew_meta/config)
  unsubscribers.push(
    onSnapshot(doc(db, 'crew_meta', 'config'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() || {};
        state.crewMeta = {
          foundedPc: String(data.foundedPc || '2023-03-02'),
          foundedXbox: String(data.foundedXbox || '2023-07-24'),
          holidayPic: String(data.holidayPic || 'Easter')
        };
        renderCurrentView();
      }
    }, onSnapError('crew_meta'))
  );

  // 5. Join Applications (Officers & Commander ONLY — Firestore rules restrict read to isOfficer())
  if (state.auth.isAdmin) {
    unsubscribers.push(
      onSnapshot(collection(db, 'crew_applications'), (snap) => {
        const rows = [];
        snap.forEach(d => {
          const data = d.data() || {};
          rows.push({
            id: d.id,
            name: String(data.name || ''),
            gamertag: String(data.gamertag || ''),
            platform: String(data.platform || ''),
            discord: String(data.discord || ''),
            notes: String(data.notes || data.message || ''),
            status: String(data.status || 'Pending'),
            submittedAt: data.submittedAt || ''
          });
        });
        rows.sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
        state.crewApplications = rows;
        renderCurrentView();
      }, onSnapError('crew_applications'))
    );
  } else {
    state.crewApplications = [];
  }

  startLiveClockTicker();
}

// ── Live 4-Zone Clock Ticker (1s interval, lightweight text-only DOM updates) ──
function updateClockNodes() {
  const now = new Date();
  TIMEZONES.forEach(tz => {
    const el12 = document.getElementById(`hqClock12_${tz.short}`);
    const el24 = document.getElementById(`hqClock24_${tz.short}`);
    const elDate = document.getElementById(`hqClockDate_${tz.short}`);
    if (!el12 && !el24 && !elDate) return;
    try {
      if (el12) {
        el12.textContent = new Intl.DateTimeFormat('en-US', {
          timeZone: tz.id,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        }).format(now);
      }
      if (el24) {
        el24.textContent = new Intl.DateTimeFormat('en-US', {
          timeZone: tz.id,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        }).format(now);
      }
      if (elDate) {
        elDate.textContent = new Intl.DateTimeFormat('en-US', {
          timeZone: tz.id,
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        }).format(now);
      }
    } catch (_) {}
  });
}

function startLiveClockTicker() {
  if (clockIntervalId !== null) clearInterval(clockIntervalId);
  updateClockNodes();
  clockIntervalId = setInterval(updateClockNodes, 1000);
}

// ── Auth Gate Renderer ──
function renderAuthGate() {
  const denied = Boolean(state.auth.authDenied);
  const deniedHtml = denied
    ? `<div id="crewHqDeniedBanner" class="hq-denied-banner" role="alert">
        <strong>⛔ Access Denied — Unauthorized Google Account</strong>
        Your signed-in Google account is not on the authorized BDCF Crew allowlist. Please try another Google account or ask Commander BrianDcox or an Officer to link your email in Crew Roster.
      </div>`
    : '';

  const signOutGateBtn = denied
    ? `<button type="button" id="crewHqSignOutGateBtn" class="hq-gate-sec-btn">🚪 Sign Out / Reset</button>`
    : '';

  return `
    <section id="crewHqAuthGate" class="hq-gate-wrap" aria-label="BDCF Crew HQ Authentication">
      <div class="hq-gate-card">
        <div class="hq-gate-shield" aria-hidden="true">🛡️</div>
        <div class="hq-gate-badge">🔒 RESTRICTED CREW OPERATIONS</div>
        <h2 class="hq-gate-title">BDCF Crew Members Only</h2>
        <p class="hq-gate-desc">
          Sign in with your authorized Google account to view Battle Logs, Crew Roster &amp; Live Time Zones.
        </p>
        ${deniedHtml}
        <div class="hq-gate-actions">
          <button type="button" id="crewHqSignInBtn" class="hq-google-btn">
            <svg class="hq-google-icon" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            <span>${denied ? 'Try Another Google Account' : 'Sign in with Google'}</span>
          </button>
          ${signOutGateBtn}
        </div>
        <div class="hq-security-callout">
          <span class="hq-security-callout-icon" aria-hidden="true">✅</span>
          <div>
            <strong>Server-Side Firestore Rules Enforced:</strong> Private collections
            (<code>battle_logs</code>, <code>pending_battle_logs</code> &amp; <code>crew_roster</code>)
            are protected on Google's servers, while <strong>Theater</strong>, <strong>Weekly</strong> &amp; <strong>Join</strong> remain open to the public.
          </div>
        </div>
      </div>
    </section>
  `;
}

// ── Battle Logs Sub-Tab Renderer ──
function getFilteredBattleLogs() {
  const q = state.searchQuery.trim().toLowerCase();
  const flag = state.flagFilter;
  const logger = state.memberFilter;

  return state.battleLogs.filter(entry => {
    if (flag !== 'all' && !entry[flag]) return false;
    if (logger !== 'all' && (entry.member || '') !== logger) return false;
    if (q) {
      const hay = `${entry.gtaName} ${entry.notes} ${entry.member}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderBattleLogsPane() {
  const logs = state.battleLogs;
  const totalCount = logs.length;
  const hitListCount = logs.filter(l => l.hitList).length;
  const reportedCount = logs.filter(l => l.reported).length;
  const kickCount = logs.filter(l => l.requestKick).length;
  const reportedOrKickCount = logs.filter(l => l.reported || l.requestKick).length;
  const dwarfForgotCount = logs.filter(l => /dwarf\s*forget/i.test(l.notes || '')).length;

  // Dynamic Top Loggers Leaderboard
  const loggerCounts = new Map();
  logs.forEach(l => {
    const key = (l.member || 'Unknown').trim() || 'Unknown';
    loggerCounts.set(key, (loggerCounts.get(key) || 0) + 1);
  });
  const sortedLoggers = Array.from(loggerCounts.entries()).sort((a, b) => b[1] - a[1]);
  const topLeaderHtml = sortedLoggers.slice(0, 5)
    .map(([name, count]) => `<span class="hq-leader-chip">${esc(name)}: ${count}</span>`)
    .join('') || '<span class="hq-kpi-sub">No logs yet</span>';

  const uniqueLoggers = Array.from(loggerCounts.keys()).sort((a, b) => a.localeCompare(b));

  const filtered = getFilteredBattleLogs();
  const totalPages = Math.max(1, Math.ceil(filtered.length / LOGS_PER_PAGE));
  if (state.page > totalPages) state.page = totalPages;
  if (state.page < 1) state.page = 1;
  const startIdx = (state.page - 1) * LOGS_PER_PAGE;
  const pageItems = filtered.slice(startIdx, startIdx + LOGS_PER_PAGE);
  const showStart = filtered.length ? startIdx + 1 : 0;
  const showEnd = startIdx + pageItems.length;

  const flagButtons = [
    { key: 'all',         label: 'All' },
    { key: 'hitList',     label: '🎯 Hit List' },
    { key: 'reported',    label: '⚠️ Reported' },
    { key: 'requestKick', label: '🥾 Request Kick' },
    { key: 'friendly',    label: '🤝 Friendly' },
    { key: 'helper',      label: '🛡️ Helper' }
  ];

  const isAdmin = state.auth.isAdmin;

  const tableRowsHtml = pageItems.map(item => `
    <tr>
      <td><span class="hq-gta-name">${esc(item.gtaName)}</span></td>
      <td>${renderFlagPillsHtml(item)}</td>
      <td class="hq-notes-cell">${item.notes ? esc(item.notes) : '<span style="color:#64748b;">—</span>'}</td>
      <td><span class="hq-logger-badge">${esc(item.member || 'Unknown')}</span></td>
      <td style="white-space:nowrap; color:#94a3b8; font-size:12px;">${esc(formatDateShort(item.timestamp))}</td>
      ${isAdmin ? `
        <td>
          <div class="hq-row-actions">
            <button type="button" class="hq-btn hq-btn-secondary hq-btn-xs" data-action="edit-log" data-id="${esc(item.id)}">✏️ Edit</button>
            <button type="button" class="hq-btn hq-btn-danger hq-btn-xs" data-action="delete-log" data-id="${esc(item.id)}">🗑 Del</button>
          </div>
        </td>` : ''}
    </tr>
  `).join('');

  const mobileCardsHtml = pageItems.map(item => `
    <article class="hq-mobile-card">
      <div class="hq-mobile-card-head">
        <span class="hq-gta-name">${esc(item.gtaName)}</span>
        <span class="hq-logger-badge">${esc(item.member || 'Unknown')}</span>
      </div>
      ${renderFlagPillsHtml(item)}
      ${item.notes ? `<div class="hq-mobile-card-notes">${esc(item.notes)}</div>` : ''}
      <div class="hq-mobile-card-meta">
        <span>🕒 ${esc(formatDateShort(item.timestamp))}</span>
        ${isAdmin ? `
          <div class="hq-row-actions">
            <button type="button" class="hq-btn hq-btn-secondary hq-btn-xs" data-action="edit-log" data-id="${esc(item.id)}">✏️ Edit</button>
            <button type="button" class="hq-btn hq-btn-danger hq-btn-xs" data-action="delete-log" data-id="${esc(item.id)}">🗑 Del</button>
          </div>` : ''}
      </div>
    </article>
  `).join('');

  const emptyHtml = `
    <div class="hq-empty-state">
      <div class="hq-empty-icon">⚔️</div>
      <div class="hq-empty-title">No matching Battle Logs found</div>
      <p>Try clearing your search or flag filter, or log a new player.</p>
    </div>
  `;

  return `
    <div id="hqPaneLogs" class="hq-dashboard">
      <!-- 4-Card KPI Strip -->
      <div class="hq-kpi-grid">
        <div class="hq-kpi-card">
          <div class="hq-kpi-label">⚔️ Total Battle Logs</div>
          <div class="hq-kpi-value" id="hqKpiTotalLogs">${totalCount}</div>
          <div class="hq-kpi-sub">${filtered.length === totalCount ? 'All active records synced' : `${filtered.length} matching current filter`}</div>
        </div>
        <div class="hq-kpi-card kpi-rose">
          <div class="hq-kpi-label">🎯 Hit List / Sanctions</div>
          <div class="hq-kpi-value" id="hqKpiHitList">${hitListCount}</div>
          <div class="hq-kpi-sub">Active KOS / sanctioned players</div>
        </div>
        <div class="hq-kpi-card kpi-amber">
          <div class="hq-kpi-label">⚠️ Reported / Kick</div>
          <div class="hq-kpi-value" id="hqKpiReportedKick">${reportedOrKickCount}</div>
          <div class="hq-kpi-sub">${reportedCount} Reported • ${kickCount} Request Kick</div>
        </div>
        <div class="hq-kpi-card kpi-cyan">
          <div class="hq-kpi-label">🏆 Top Loggers</div>
          <div class="hq-leaderboard-list">${topLeaderHtml}</div>
          <div class="hq-dwarf-chip" id="hqDwarfForgotCount">📝 Dwarf Forgot Notes: ${dwarfForgotCount}</div>
        </div>
      </div>

      <!-- Search & Filter Toolbar -->
      <div class="hq-toolbar">
        <div class="hq-toolbar-row">
          <div class="hq-search-box">
            <span class="hq-search-icon" aria-hidden="true">🔍</span>
            <input type="search" id="hqLogSearch" class="hq-input" placeholder="Search GTA gamertag, notes, or logger..." value="${esc(state.searchQuery)}" autocomplete="off" />
          </div>
          <select id="hqLogMemberFilter" class="hq-select" aria-label="Filter by Logger">
            <option value="all"${state.memberFilter === 'all' ? ' selected' : ''}>All Loggers (${totalCount})</option>
            ${uniqueLoggers.map(name => `<option value="${esc(name)}"${state.memberFilter === name ? ' selected' : ''}>${esc(name)} (${loggerCounts.get(name)})</option>`).join('')}
          </select>
        </div>
        <div class="hq-filter-pills" role="group" aria-label="Filter Battle Logs by Flag">
          ${flagButtons.map(fb => `
            <button type="button" class="hq-filter-pill${state.flagFilter === fb.key ? ' active' : ''}" data-action="filter-flag" data-flag="${fb.key}">
              ${fb.label}
            </button>
          `).join('')}
        </div>
      </div>

      <!-- Data Results -->
      ${pageItems.length ? `
        <div class="hq-table-card">
          <div class="hq-table-scroll">
            <table class="hq-table" aria-label="BDCF Battle Logs">
              <thead>
                <tr>
                  <th>GTA Name</th>
                  <th>Flags</th>
                  <th>Notes</th>
                  <th>Logged By</th>
                  <th>Date</th>
                  ${isAdmin ? '<th>Actions</th>' : ''}
                </tr>
              </thead>
              <tbody>${tableRowsHtml}</tbody>
            </table>
          </div>
        </div>
        <div class="hq-mobile-cards">${mobileCardsHtml}</div>
        <div class="hq-pagination">
          <span>Showing <strong>${showStart}–${showEnd}</strong> of <strong>${filtered.length}</strong> logs (Page ${state.page} of ${totalPages})</span>
          <div class="hq-pagination-controls">
            <button type="button" class="hq-btn hq-btn-secondary hq-btn-xs" data-action="logs-prev"${state.page <= 1 ? ' disabled' : ''}>◀ Prev</button>
            <button type="button" class="hq-btn hq-btn-secondary hq-btn-xs" data-action="logs-next"${state.page >= totalPages ? ' disabled' : ''}>Next ▶</button>
          </div>
        </div>
      ` : emptyHtml}
    </div>
  `;
}

// ── Pending Queue Sub-Tab Renderer ──
function renderPendingPane() {
  const isAdmin = state.auth.isAdmin;
  if (!isAdmin && state.activeQueueTab === 'applications') {
    state.activeQueueTab = 'pending';
  }

  let bodyHtml = '';
  if (state.activeQueueTab === 'pending') {
    if (!state.pendingLogs.length) {
      bodyHtml = `
        <div class="hq-empty-state">
          <div class="hq-empty-icon">✅</div>
          <div class="hq-empty-title">Pending Battle Log Queue is Clear</div>
          <p>All crew submissions have been reviewed. Use "+ Log Player" to submit a new entry.</p>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="hq-pending-grid">
          ${state.pendingLogs.map(item => `
            <article class="hq-pending-card">
              <div class="hq-pending-head">
                <div class="hq-pending-title">${esc(item.gtaName)}</div>
                <span class="hq-pending-status">⏳ PENDING REVIEW</span>
              </div>
              ${renderFlagPillsHtml(item)}
              <div class="hq-pending-notes">${item.notes ? esc(item.notes) : '<span style="color:#64748b;">No notes provided</span>'}</div>
              <div class="hq-pending-meta">
                <span>Submitted by <strong>${esc(item.submittedBy || item.member || 'Crew')}</strong></span>
                <span>🕒 ${esc(formatDateShort(item.submittedAt))}</span>
              </div>
              <div class="hq-pending-actions">
                ${isAdmin ? `
                  <button type="button" class="hq-btn hq-btn-emerald hq-btn-xs" data-action="approve-pending" data-id="${esc(item.id)}">✓ Approve &amp; Publish</button>
                  <button type="button" class="hq-btn hq-btn-danger hq-btn-xs" data-action="reject-pending" data-id="${esc(item.id)}">✕ Reject</button>
                ` : `
                  <span class="hq-pending-status">👀 Awaiting Officer / Commander Review</span>
                `}
              </div>
            </article>
          `).join('')}
        </div>
      `;
    }
  } else {
    // Join Applications (Officers / Commander ONLY)
    if (!state.crewApplications.length) {
      bodyHtml = `
        <div class="hq-empty-state">
          <div class="hq-empty-icon">📝</div>
          <div class="hq-empty-title">No Pending Join Applications</div>
          <p>New portal applications submitted to <code>crew_applications</code> will appear here automatically.</p>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="hq-pending-grid">
          ${state.crewApplications.map(app => {
            const isReviewed = String(app.status || '').toLowerCase() === 'reviewed';
            return `
              <article class="hq-pending-card is-app">
                <div class="hq-pending-head">
                  <div>
                    <div class="hq-pending-title">${esc(app.gamertag || app.name || 'Applicant')}</div>
                    <div style="font-size:12px; color:#94a3b8; margin-top:2px;">Name: ${esc(app.name || '—')} • Platform: <strong>${esc(app.platform || '—')}</strong></div>
                  </div>
                  <span class="hq-pending-status${isReviewed ? ' is-reviewed' : ''}">${isReviewed ? '✓ REVIEWED' : '📝 NEW APP'}</span>
                </div>
                ${app.notes || app.discord ? `
                  <div class="hq-pending-notes">
                    ${app.discord ? `<div><strong>Discord:</strong> ${esc(app.discord)}</div>` : ''}
                    ${app.notes ? `<div>${esc(app.notes)}</div>` : ''}
                  </div>
                ` : ''}
                <div class="hq-pending-meta">
                  <span>Submitted: ${esc(formatDateShort(app.submittedAt))}</span>
                </div>
                <div class="hq-pending-actions">
                  ${!isReviewed ? `<button type="button" class="hq-btn hq-btn-emerald hq-btn-xs" data-action="review-app" data-id="${esc(app.id)}">✓ Mark Reviewed</button>` : ''}
                  <button type="button" class="hq-btn hq-btn-danger hq-btn-xs" data-action="delete-app" data-id="${esc(app.id)}">✕ Remove</button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }
  }

  return `
    <div id="hqPanePending" class="hq-dashboard">
      <div class="hq-queue-toggle-row">
        <div class="hq-queue-pills" role="tablist" aria-label="Pending Queue Views">
          <button type="button" id="hqQueueTabLogs" class="hq-queue-pill${state.activeQueueTab === 'pending' ? ' active' : ''}" data-action="switch-queue" data-queue="pending">
            <span>⚔️ Battle Log Submissions</span>
            <span class="hq-count-chip${state.pendingLogs.length ? ' has-pending' : ''}">${state.pendingLogs.length}</span>
          </button>
          ${isAdmin ? `
            <button type="button" id="hqQueueTabApps" class="hq-queue-pill${state.activeQueueTab === 'applications' ? ' active' : ''}" data-action="switch-queue" data-queue="applications">
              <span>📝 Join Applications</span>
              <span class="hq-count-chip">${state.crewApplications.length}</span>
            </button>
          ` : ''}
        </div>
      </div>

      ${bodyHtml}

      <div class="hq-note-strip">
        <span aria-hidden="true">ℹ️</span>
        <span><strong>Archive Note:</strong> TaskList is excluded from Crew HQ; the original Google Sheet is preserved as a read-only backup.</span>
      </div>
    </div>
  `;
}

// ── Crew Roster & Live Time Zones Sub-Tab Renderer ──
function renderRosterPane() {
  const isAdmin = state.auth.isAdmin;
  const roster = state.crewRoster;

  // 4-Zone Live Clock Strip
  const clocksHtml = TIMEZONES.map(tz => {
    const membersInZone = roster.filter(m => m.timezone === tz.id);
    const pillsHtml = membersInZone.length
      ? membersInZone.map(m => `<span class="hq-zone-member-pill">${esc(m.gamertag)}</span>`).join('')
      : '<span class="hq-zone-empty">No members</span>';
    return `
      <div class="hq-clock-card" data-tz="${esc(tz.id)}">
        <div class="hq-clock-head">
          <span class="hq-clock-zone-name">${esc(tz.name)}</span>
          <span class="hq-clock-zone-code">${esc(tz.short)}</span>
        </div>
        <div class="hq-clock-time-12" id="hqClock12_${tz.short}">--:--:-- --</div>
        <div class="hq-clock-sub-row">
          <span class="hq-clock-mil">24H: <span id="hqClock24_${tz.short}">--:--:--</span></span>
          <span id="hqClockDate_${tz.short}">---</span>
        </div>
        <div class="hq-clock-members">${pillsHtml}</div>
      </div>
    `;
  }).join('');

  // Milestones & Holiday Banner
  const pcTenure = calcTenure(state.crewMeta.foundedPc);
  const xboxTenure = calcTenure(state.crewMeta.foundedXbox);
  const milestonesHtml = `
    <div class="hq-milestones-banner">
      <div class="hq-milestone-card">
        <div>
          <div class="hq-milestone-label">🖥️ Crew Founded — PC</div>
          <div class="hq-milestone-title">${esc(formatDateShort(state.crewMeta.foundedPc))}</div>
          <div class="hq-milestone-tenure">${esc(pcTenure)}</div>
        </div>
        <span style="font-size:24px;" aria-hidden="true">🏴‍☠️</span>
      </div>
      <div class="hq-milestone-card">
        <div>
          <div class="hq-milestone-label">🎮 Crew Founded — Xbox</div>
          <div class="hq-milestone-title">${esc(formatDateShort(state.crewMeta.foundedXbox))}</div>
          <div class="hq-milestone-tenure">${esc(xboxTenure)}</div>
        </div>
        <span style="font-size:24px;" aria-hidden="true">🟢</span>
      </div>
      <div class="hq-milestone-card is-holiday">
        <div>
          <div class="hq-milestone-label">🎉 Holiday Crew Pic Theme</div>
          <div class="hq-milestone-title" id="hqHolidayPicValue">${esc(state.crewMeta.holidayPic || 'Easter')}</div>
          <div class="hq-milestone-tenure" style="color:#fcd34d;">Active Crew Theme</div>
        </div>
        ${isAdmin ? `<button type="button" class="hq-btn hq-btn-secondary hq-btn-xs" data-action="open-holiday-modal">✏️ Edit</button>` : '<span style="font-size:24px;" aria-hidden="true">📸</span>'}
      </div>
    </div>
  `;

  // Roster Rows (Desktop) & Cards (Mobile)
  const renderAuthStatusHtml = (m) => {
    const hasEmail = Boolean(m.email && m.email.trim());
    if (hasEmail) {
      return `<span class="hq-auth-pill hq-auth-linked" title="${isAdmin ? esc(m.email) : 'Google account linked'}">● Google Linked</span>`;
    }
    if (isAdmin) {
      return `<button type="button" class="hq-auth-pill hq-auth-unlinked hq-auth-unlinked-btn" data-action="edit-member" data-id="${esc(m.id)}" title="Click to link authorized Google email">● Link Email</button>`;
    }
    return '<span class="hq-auth-pill hq-auth-unlinked">● Link Email</span>';
  };

  const isProtectedMember = (m) => (m.email || '').toLowerCase() === PROTECTED_COMMANDER_EMAIL || m.id === 'member_briandcox';

  const rosterRowsHtml = roster.map(m => {
    const initial = (m.gamertag || '?')[0].toUpperCase();
    const tzInfo = getTzInfo(m.timezone);
    const tenure = calcTenure(m.joinDate);
    return `
      <tr>
        <td>
          <div class="hq-member-cell">
            <span class="hq-member-avatar" aria-hidden="true">${esc(initial)}</span>
            <div>
              <div class="hq-gta-name">${esc(m.gamertag)}</div>
              ${isAdmin && m.email ? `<div style="font-size:11px; color:#64748b;">${esc(m.email)}</div>` : ''}
            </div>
          </div>
        </td>
        <td>${renderRolePillHtml(m.role)}</td>
        <td style="white-space:nowrap; color:#cbd5e1;">${esc(formatDateShort(m.joinDate))}</td>
        <td><span class="hq-tenure-mono">${esc(tenure)}</span></td>
        <td style="white-space:nowrap; color:#cbd5e1;">${esc(m.tzLabel || tzInfo.label)}</td>
        <td>${renderAuthStatusHtml(m)}</td>
        ${isAdmin ? `
          <td>
            <div class="hq-row-actions">
              <button type="button" class="hq-btn hq-btn-secondary hq-btn-xs" data-action="edit-member" data-id="${esc(m.id)}">✏️ Edit</button>
              ${!isProtectedMember(m) ? `<button type="button" class="hq-btn hq-btn-danger hq-btn-xs" data-action="delete-member" data-id="${esc(m.id)}">🗑 Del</button>` : ''}
            </div>
          </td>` : ''}
      </tr>
    `;
  }).join('');

  const rosterMobileHtml = roster.map(m => {
    const initial = (m.gamertag || '?')[0].toUpperCase();
    const tzInfo = getTzInfo(m.timezone);
    const tenure = calcTenure(m.joinDate);
    return `
      <article class="hq-mobile-card">
        <div class="hq-mobile-card-head">
          <div class="hq-member-cell">
            <span class="hq-member-avatar" aria-hidden="true">${esc(initial)}</span>
            <div>
              <div class="hq-gta-name">${esc(m.gamertag)}</div>
              <div style="font-size:11px; color:#94a3b8;">${esc(m.tzLabel || tzInfo.label)}</div>
            </div>
          </div>
          ${renderRolePillHtml(m.role)}
        </div>
        <div class="hq-mobile-card-meta">
          <span>📅 ${esc(formatDateShort(m.joinDate))}</span>
          <span class="hq-tenure-mono">⏱ ${esc(tenure)}</span>
        </div>
        <div class="hq-mobile-card-meta">
          ${renderAuthStatusHtml(m)}
          ${isAdmin ? `
            <div class="hq-row-actions">
              <button type="button" class="hq-btn hq-btn-secondary hq-btn-xs" data-action="edit-member" data-id="${esc(m.id)}">✏️ Edit</button>
              ${!isProtectedMember(m) ? `<button type="button" class="hq-btn hq-btn-danger hq-btn-xs" data-action="delete-member" data-id="${esc(m.id)}">🗑 Del</button>` : ''}
            </div>` : ''}
        </div>
      </article>
    `;
  }).join('');

  return `
    <div id="hqPaneRoster" class="hq-dashboard">
      <div class="hq-clock-grid" aria-label="Live Crew Time Zones">
        ${clocksHtml}
      </div>

      ${milestonesHtml}

      ${roster.length ? `
        <div class="hq-table-card">
          <div class="hq-table-scroll">
            <table class="hq-table" aria-label="BDCF Crew Roster">
              <thead>
                <tr>
                  <th>Gamertag</th>
                  <th>Role</th>
                  <th>Start Date</th>
                  <th>Tenure</th>
                  <th>Time Zone</th>
                  <th>Crew Auth</th>
                  ${isAdmin ? '<th>Actions</th>' : ''}
                </tr>
              </thead>
              <tbody>${rosterRowsHtml}</tbody>
            </table>
          </div>
        </div>
        <div class="hq-mobile-cards">${rosterMobileHtml}</div>
      ` : `
        <div class="hq-empty-state">
          <div class="hq-empty-icon">👥</div>
          <div class="hq-empty-title">No Crew Roster Members Yet</div>
          <p>Officers and Commanders can add members using "+ Add Member".</p>
        </div>
      `}
    </div>
  `;
}

// ── Modals Shell Renderer ──
function renderModalsHtml() {
  const isCommander = state.auth.role === 'commander';
  return `
    <!-- Modal 1: Add / Edit Battle Log (#hqLogModal) -->
    <div id="hqLogModal" class="hq-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="hqLogModalTitle" hidden>
      <div class="hq-modal-dialog">
        <div class="hq-modal-header">
          <h3 id="hqLogModalTitle" class="hq-modal-title">⚔️ Log Player</h3>
          <button type="button" class="hq-modal-close" data-action="close-modal" data-modal="hqLogModal" aria-label="Close">&times;</button>
        </div>
        <form id="hqLogForm" class="hq-modal-body">
          <div class="hq-field">
            <label for="hqLogGtaName">GTA Gamertag / Social Club Name *</label>
            <input type="text" id="hqLogGtaName" class="hq-input" maxlength="80" required placeholder="e.g. PlayerTag123" />
          </div>
          <div class="hq-field">
            <label>Player Flags</label>
            <div class="hq-flag-toggles" id="hqLogFlagToggles">
              <label class="hq-flag-toggle" data-flag-wrap="hitList"><input type="checkbox" id="hqFlagHitList" /> 🎯 Hit List</label>
              <label class="hq-flag-toggle" data-flag-wrap="reported"><input type="checkbox" id="hqFlagReported" /> ⚠️ Reported</label>
              <label class="hq-flag-toggle" data-flag-wrap="requestKick"><input type="checkbox" id="hqFlagRequestKick" /> 🥾 Request Kick</label>
              <label class="hq-flag-toggle" data-flag-wrap="friendly"><input type="checkbox" id="hqFlagFriendly" /> 🤝 Friendly</label>
              <label class="hq-flag-toggle" data-flag-wrap="helper"><input type="checkbox" id="hqFlagHelper" /> 🛡️ Helper</label>
            </div>
          </div>
          <div class="hq-field">
            <label for="hqLogNotes">Incident / Player Notes</label>
            <textarea id="hqLogNotes" class="hq-textarea" rows="3" maxlength="500" placeholder="What happened in the session? (Don't forget like Dwarf!)"></textarea>
          </div>
          <div class="hq-field">
            <label for="hqLogMember">Logged By</label>
            <input type="text" id="hqLogMember" class="hq-input" maxlength="60" required placeholder="Your crew gamertag" />
            <span id="hqLogModeHint" class="hq-field-hint"></span>
          </div>
          <div class="hq-modal-footer" style="padding:12px 0 0; border-top:1px solid rgba(255,255,255,0.08);">
            <button type="button" class="hq-btn hq-btn-secondary" data-action="close-modal" data-modal="hqLogModal">Cancel</button>
            <button type="submit" id="hqLogSubmitBtn" class="hq-btn hq-btn-primary">💾 Save Battle Log</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal 2: Add / Edit Crew Member (#hqMemberModal) -->
    <div id="hqMemberModal" class="hq-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="hqMemberModalTitle" hidden>
      <div class="hq-modal-dialog">
        <div class="hq-modal-header">
          <h3 id="hqMemberModalTitle" class="hq-modal-title">👥 Add Crew Member</h3>
          <button type="button" class="hq-modal-close" data-action="close-modal" data-modal="hqMemberModal" aria-label="Close">&times;</button>
        </div>
        <form id="hqMemberForm" class="hq-modal-body">
          <div class="hq-field-grid-2">
            <div class="hq-field">
              <label for="hqMemberGamertag">Gamertag *</label>
              <input type="text" id="hqMemberGamertag" class="hq-input" maxlength="60" required placeholder="e.g. CrewMate99" />
            </div>
            <div class="hq-field">
              <label for="hqMemberRole">Crew Role *</label>
              <select id="hqMemberRole" class="hq-select" style="width:100%;" required>
                <option value="Crew">🎮 Crew</option>
                <option value="Officer"${!isCommander ? ' disabled' : ''}>⭐ Officer${!isCommander ? ' (Commander only)' : ''}</option>
                <option value="Commander"${!isCommander ? ' disabled' : ''}>👑 Commander${!isCommander ? ' (Commander only)' : ''}</option>
              </select>
            </div>
          </div>
          <div class="hq-field-grid-2">
            <div class="hq-field">
              <label for="hqMemberJoinDate">Start Date *</label>
              <input type="date" id="hqMemberJoinDate" class="hq-input" required />
            </div>
            <div class="hq-field">
              <label for="hqMemberTimezone">Time Zone *</label>
              <select id="hqMemberTimezone" class="hq-select" style="width:100%;" required>
                ${TIMEZONES.map(tz => `<option value="${esc(tz.id)}">${esc(tz.label)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="hq-field">
            <label for="hqMemberEmail">Authorized Google Email (for Crew HQ Sign-In)</label>
            <input type="email" id="hqMemberEmail" class="hq-input" maxlength="120" placeholder="member@gmail.com (leave blank if unlinked)" />
            <span class="hq-field-hint">Linking a Google email automatically syncs <code>crew_access</code>${isCommander ? ' (and <code>admins</code> for Officers)' : ''}. Changing or clearing an email removes the old access doc.</span>
          </div>
          <div class="hq-modal-footer" style="padding:12px 0 0; border-top:1px solid rgba(255,255,255,0.08);">
            <button type="button" class="hq-btn hq-btn-secondary" data-action="close-modal" data-modal="hqMemberModal">Cancel</button>
            <button type="submit" id="hqMemberSubmitBtn" class="hq-btn hq-btn-primary">💾 Save Member</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal 3: Edit Holiday Crew Pic (#hqHolidayModal) -->
    <div id="hqHolidayModal" class="hq-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="hqHolidayModalTitle" hidden>
      <div class="hq-modal-dialog" style="max-width:440px;">
        <div class="hq-modal-header">
          <h3 id="hqHolidayModalTitle" class="hq-modal-title">🎉 Edit Holiday Crew Pic</h3>
          <button type="button" class="hq-modal-close" data-action="close-modal" data-modal="hqHolidayModal" aria-label="Close">&times;</button>
        </div>
        <form id="hqHolidayForm" class="hq-modal-body">
          <div class="hq-field">
            <label for="hqHolidayInput">Active Holiday Theme *</label>
            <input type="text" id="hqHolidayInput" class="hq-input" maxlength="60" required placeholder="e.g. Easter" />
          </div>
          <div class="hq-field">
            <label>Quick Presets</label>
            <div class="hq-preset-chips">
              ${HOLIDAY_PRESETS.map(p => `<button type="button" class="hq-preset-chip" data-action="holiday-preset" data-value="${esc(p)}">${esc(p)}</button>`).join('')}
            </div>
          </div>
          <div class="hq-modal-footer" style="padding:12px 0 0; border-top:1px solid rgba(255,255,255,0.08);">
            <button type="button" class="hq-btn hq-btn-secondary" data-action="close-modal" data-modal="hqHolidayModal">Cancel</button>
            <button type="submit" class="hq-btn hq-btn-primary">💾 Save Theme</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal 4: Syndicate Confirmation Dialog (#hqConfirmModal) -->
    <div id="hqConfirmModal" class="hq-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="hqConfirmTitle" hidden>
      <div class="hq-modal-dialog" style="max-width:420px;">
        <div class="hq-modal-header">
          <h3 id="hqConfirmTitle" class="hq-modal-title">⚠️ Confirm Action</h3>
          <button type="button" class="hq-modal-close" data-action="close-modal" data-modal="hqConfirmModal" aria-label="Close">&times;</button>
        </div>
        <div class="hq-modal-body">
          <p id="hqConfirmMessage" style="font-size:13.5px; line-height:1.55; color:#cbd5e1;"></p>
        </div>
        <div class="hq-modal-footer">
          <button type="button" class="hq-btn hq-btn-secondary" data-action="close-modal" data-modal="hqConfirmModal">Cancel</button>
          <button type="button" id="hqConfirmProceedBtn" class="hq-btn hq-btn-danger">Confirm</button>
        </div>
      </div>
    </div>
  `;
}

// ── Authorized Dashboard Shell Renderer (View Slot only; Modals live in #crewHqModalsSlot) ──
function renderDashboardViewHtml() {
  const userLabel = state.auth.user?.displayName || state.auth.user?.email || 'BDCF Crew';
  const isAdmin = state.auth.isAdmin;
  const sub = state.activeSubTab;

  let rightActionsHtml = '';
  if (sub === 'logs' || sub === 'pending') {
    rightActionsHtml = `<button type="button" id="hqOpenLogModalBtn" class="hq-btn hq-btn-primary" data-action="open-log-modal">+ Log Player</button>`;
  } else if (sub === 'roster' && isAdmin) {
    rightActionsHtml = `
      <button type="button" id="hqOpenHolidayModalBtn" class="hq-btn hq-btn-secondary" data-action="open-holiday-modal">🎉 Edit Holiday Pic</button>
      <button type="button" id="hqOpenMemberModalBtn" class="hq-btn hq-btn-primary" data-action="open-member-modal">+ Add Member</button>
    `;
  }

  let activePaneHtml = '';
  if (sub === 'logs') activePaneHtml = renderBattleLogsPane();
  else if (sub === 'pending') activePaneHtml = renderPendingPane();
  else activePaneHtml = renderRosterPane();

  const totalPendingCount = state.pendingLogs.length + (isAdmin ? state.crewApplications.length : 0);

  return `
    <!-- Top Identity Bar -->
    <div class="hq-topbar">
      <div class="hq-topbar-left">
        <div class="hq-topbar-emblem" aria-hidden="true">🛡️</div>
        <div class="hq-topbar-title-wrap">
          <div class="hq-topbar-title">
            <span>BDCF CREW HQ</span>
            ${renderRolePillHtml(state.auth.role)}
            ${state.demoMode ? '<span class="hq-demo-pill">LOCAL DEMO</span>' : ''}
          </div>
          <div class="hq-topbar-sub">Signed in as ${esc(userLabel)}${state.auth.user?.email && state.auth.user?.displayName ? ` (${esc(state.auth.user.email)})` : ''}</div>
        </div>
      </div>
      <div class="hq-topbar-right">
        <button type="button" id="crewHqSignOutBtn" class="hq-btn hq-btn-secondary hq-btn-xs" data-action="sign-out">🚪 Sign Out</button>
      </div>
    </div>

    <!-- Sub-Tabs Bar + Contextual Actions -->
    <div class="hq-subtabs-bar">
      <div class="hq-subtabs-group" role="tablist" aria-label="Crew HQ Sections">
        <button type="button" id="hqSubTabLogs" class="hq-subtab-btn${sub === 'logs' ? ' active' : ''}" data-action="switch-subtab" data-subtab="logs" role="tab" aria-selected="${sub === 'logs'}">
          <span>⚔️ Battle Logs</span>
          <span class="hq-count-chip">${state.battleLogs.length}</span>
        </button>
        <button type="button" id="hqSubTabPending" class="hq-subtab-btn${sub === 'pending' ? ' active' : ''}" data-action="switch-subtab" data-subtab="pending" role="tab" aria-selected="${sub === 'pending'}">
          <span>⏳ Pending Queue</span>
          <span class="hq-count-chip${totalPendingCount ? ' has-pending' : ''}">${totalPendingCount}</span>
        </button>
        <button type="button" id="hqSubTabRoster" class="hq-subtab-btn${sub === 'roster' ? ' active' : ''}" data-action="switch-subtab" data-subtab="roster" role="tab" aria-selected="${sub === 'roster'}">
          <span>👥 Crew Roster &amp; Time Zones</span>
          <span class="hq-count-chip">${state.crewRoster.length}</span>
        </button>
      </div>
      ${rightActionsHtml ? `<div class="hq-subtabs-actions">${rightActionsHtml}</div>` : ''}
    </div>

    <!-- Active Sub-Tab Pane -->
    ${activePaneHtml}
  `;
}

// ── Main Render Entry (Preserves Open Modals & Search Caret Across Live Snapshot Updates) ──
function renderCurrentView(rebuildModals = false) {
  const root = document.getElementById('crewHqRoot');
  if (!root) return;

  if (!state.auth.isCrew) {
    root.innerHTML = renderAuthGate();
    return;
  }

  // Preserve search focus & caret position across live re-renders
  const activeEl = document.activeElement;
  const wasSearchFocused = activeEl && activeEl.id === 'hqLogSearch';
  const selStart = wasSearchFocused ? activeEl.selectionStart : null;
  const selEnd = wasSearchFocused ? activeEl.selectionEnd : null;

  let dash = document.getElementById('crewHqDashboard');
  let viewSlot = document.getElementById('crewHqViewSlot');
  let modalsSlot = document.getElementById('crewHqModalsSlot');

  if (!dash || !viewSlot || !modalsSlot) {
    root.innerHTML = `
      <section id="crewHqDashboard" class="hq-dashboard" aria-label="BDCF Crew HQ Dashboard">
        <div id="crewHqViewSlot" class="hq-dashboard"></div>
        <div id="crewHqModalsSlot"></div>
      </section>
    `;
    viewSlot = document.getElementById('crewHqViewSlot');
    modalsSlot = document.getElementById('crewHqModalsSlot');
    rebuildModals = true;
  }

  if (rebuildModals && modalsSlot) {
    modalsSlot.innerHTML = renderModalsHtml();
  }

  if (viewSlot) {
    viewSlot.innerHTML = renderDashboardViewHtml();
  }

  if (state.activeSubTab === 'roster') {
    updateClockNodes();
  }

  if (wasSearchFocused) {
    const nextSearch = document.getElementById('hqLogSearch');
    if (nextSearch) {
      nextSearch.focus();
      if (selStart !== null && selEnd !== null) {
        try { nextSearch.setSelectionRange(selStart, selEnd); } catch (_) {}
      }
    }
  }
}

// ── Modal Helpers ──
function syncFlagToggleClasses() {
  const map = [
    ['hqFlagHitList', 'hitList'],
    ['hqFlagReported', 'reported'],
    ['hqFlagRequestKick', 'requestKick'],
    ['hqFlagFriendly', 'friendly'],
    ['hqFlagHelper', 'helper']
  ];
  map.forEach(([id, key]) => {
    const cb = document.getElementById(id);
    const wrap = cb ? cb.closest('.hq-flag-toggle') : null;
    if (cb && wrap) {
      wrap.classList.toggle(`checked-${key}`, cb.checked);
    }
  });
}

function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.hidden = false;
}

function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.hidden = true;
}

function openLogModal(editId = null) {
  state.editingLogId = editId;
  const isAdmin = state.auth.isAdmin;
  const existing = editId ? state.battleLogs.find(l => l.id === editId) : null;

  const titleEl = document.getElementById('hqLogModalTitle');
  const submitBtn = document.getElementById('hqLogSubmitBtn');
  const hintEl = document.getElementById('hqLogModeHint');
  const nameEl = document.getElementById('hqLogGtaName');
  const notesEl = document.getElementById('hqLogNotes');
  const memberEl = document.getElementById('hqLogMember');

  if (!nameEl) return;

  if (existing) {
    titleEl.textContent = '✏️ Edit Battle Log';
    submitBtn.textContent = '💾 Update Battle Log';
    hintEl.textContent = 'Changes publish immediately to Battle Logs.';
    nameEl.value = existing.gtaName || '';
    notesEl.value = existing.notes || '';
    memberEl.value = existing.member || getDefaultLoggerName();
    document.getElementById('hqFlagHitList').checked = Boolean(existing.hitList);
    document.getElementById('hqFlagReported').checked = Boolean(existing.reported);
    document.getElementById('hqFlagRequestKick').checked = Boolean(existing.requestKick);
    document.getElementById('hqFlagFriendly').checked = Boolean(existing.friendly);
    document.getElementById('hqFlagHelper').checked = Boolean(existing.helper);
  } else {
    titleEl.textContent = isAdmin ? '⚔️ Log Player (Direct Publish)' : '⏳ Submit Player to Pending Queue';
    submitBtn.textContent = isAdmin ? '⚔️ Publish to Battle Logs' : '⏳ Submit for Officer Review';
    hintEl.textContent = isAdmin
      ? 'Officer/Commander access: publishes straight to live Battle Logs.'
      : 'Crew access: submits to the Pending Queue for Officer/Commander approval.';
    nameEl.value = '';
    notesEl.value = '';
    memberEl.value = getDefaultLoggerName();
    document.getElementById('hqFlagHitList').checked = false;
    document.getElementById('hqFlagReported').checked = false;
    document.getElementById('hqFlagRequestKick').checked = false;
    document.getElementById('hqFlagFriendly').checked = false;
    document.getElementById('hqFlagHelper').checked = false;
  }

  syncFlagToggleClasses();
  openModal('hqLogModal');
  nameEl.focus();
}

function openMemberModal(editId = null) {
  if (!state.auth.isAdmin) return;
  state.editingMemberId = editId;
  const existing = editId ? state.crewRoster.find(m => m.id === editId) : null;

  const titleEl = document.getElementById('hqMemberModalTitle');
  const submitBtn = document.getElementById('hqMemberSubmitBtn');
  const tagEl = document.getElementById('hqMemberGamertag');
  const roleEl = document.getElementById('hqMemberRole');
  const dateEl = document.getElementById('hqMemberJoinDate');
  const tzEl = document.getElementById('hqMemberTimezone');
  const emailEl = document.getElementById('hqMemberEmail');

  if (!tagEl) return;

  if (existing) {
    titleEl.textContent = `✏️ Edit Member — ${existing.gamertag}`;
    submitBtn.textContent = '💾 Save Member Changes';
    tagEl.value = existing.gamertag || '';
    roleEl.value = existing.role || 'Crew';
    dateEl.value = existing.joinDate || new Date().toISOString().slice(0, 10);
    tzEl.value = getTzInfo(existing.timezone).id;
    emailEl.value = existing.email || '';
    // Prevent non-commander from mutating Commander/Officer role field
    if (state.auth.role !== 'commander' && (existing.role === 'Commander' || existing.role === 'Officer')) {
      roleEl.disabled = true;
    } else {
      roleEl.disabled = false;
    }
  } else {
    titleEl.textContent = '👥 Add Crew Member';
    submitBtn.textContent = '➕ Add to Crew Roster';
    tagEl.value = '';
    roleEl.value = 'Crew';
    roleEl.disabled = false;
    dateEl.value = new Date().toISOString().slice(0, 10);
    tzEl.value = 'America/Los_Angeles';
    emailEl.value = '';
  }

  openModal('hqMemberModal');
  tagEl.focus();
}

function openHolidayModal() {
  if (!state.auth.isAdmin) return;
  const input = document.getElementById('hqHolidayInput');
  if (!input) return;
  input.value = state.crewMeta.holidayPic || 'Easter';
  openModal('hqHolidayModal');
  input.focus();
}

function openConfirmModal(title, message, proceedLabel, onConfirm) {
  const titleEl = document.getElementById('hqConfirmTitle');
  const msgEl = document.getElementById('hqConfirmMessage');
  const btn = document.getElementById('hqConfirmProceedBtn');
  if (!titleEl || !msgEl || !btn) return;
  titleEl.textContent = title;
  msgEl.textContent = message;
  btn.textContent = proceedLabel;
  state.pendingConfirmAction = onConfirm;
  openModal('hqConfirmModal');
}

// ── CRUD Operations (Live Firestore + Localhost Demo Mode) ──
async function handleLogFormSubmit() {
  const gtaName = (document.getElementById('hqLogGtaName')?.value || '').trim();
  const notes = (document.getElementById('hqLogNotes')?.value || '').trim();
  const member = (document.getElementById('hqLogMember')?.value || '').trim() || getDefaultLoggerName();
  const hitList = Boolean(document.getElementById('hqFlagHitList')?.checked);
  const reported = Boolean(document.getElementById('hqFlagReported')?.checked);
  const requestKick = Boolean(document.getElementById('hqFlagRequestKick')?.checked);
  const friendly = Boolean(document.getElementById('hqFlagFriendly')?.checked);
  const helper = Boolean(document.getElementById('hqFlagHelper')?.checked);

  if (!gtaName || gtaName.length > 80) {
    toast('⚠️ Please enter a valid GTA Name (1–80 characters).', 'error');
    return;
  }

  const nowIso = new Date().toISOString();
  const isAdmin = state.auth.isAdmin;
  const editId = state.editingLogId;

  try {
    if (state.demoMode) {
      if (editId && isAdmin) {
        const idx = state.battleLogs.findIndex(l => l.id === editId);
        if (idx >= 0) {
          state.battleLogs[idx] = { ...state.battleLogs[idx], gtaName, hitList, reported, requestKick, friendly, helper, notes, member };
        }
        toast(`✅ Updated "${gtaName}" in Battle Logs.`, 'success');
      } else if (isAdmin) {
        state.battleLogs.unshift({
          id: `bl_demo_${Date.now()}`,
          gtaName, hitList, reported, requestKick, friendly, helper, notes, member,
          timestamp: nowIso,
          sourceRow: state.battleLogs.length + 100
        });
        toast(`⚔️ "${gtaName}" published to Battle Logs!`, 'success');
      } else {
        state.pendingLogs.unshift({
          id: `pend_demo_${Date.now()}`,
          gtaName, hitList, reported, requestKick, friendly, helper, notes, member,
          submittedBy: member,
          submittedAt: nowIso
        });
        toast(`⏳ "${gtaName}" submitted to Pending Queue for Officer approval!`, 'success');
      }
      closeModal('hqLogModal');
      renderCurrentView();
      return;
    }

    const db = window._bdcfFirebase?.db;
    if (!db) throw new Error('Firestore not initialized');

    if (editId && isAdmin) {
      await updateDoc(doc(db, 'battle_logs', editId), {
        gtaName, hitList, reported, requestKick, friendly, helper, notes, member,
        updatedAt: nowIso,
        updatedBy: state.auth.user?.email || member
      });
      toast(`✅ Updated "${gtaName}" in Battle Logs.`, 'success');
    } else if (isAdmin) {
      await addDoc(collection(db, 'battle_logs'), {
        gtaName, hitList, reported, requestKick, friendly, helper, notes, member,
        timestamp: nowIso,
        createdBy: state.auth.user?.email || member
      });
      toast(`⚔️ "${gtaName}" published to Battle Logs!`, 'success');
    } else {
      await addDoc(collection(db, 'pending_battle_logs'), {
        gtaName, hitList, reported, requestKick, friendly, helper, notes, member,
        submittedBy: member,
        submittedByEmail: (state.auth.user?.email || '').toLowerCase(),
        submittedAt: nowIso,
        timestamp: nowIso
      });
      toast(`⏳ "${gtaName}" submitted to Pending Queue for Officer approval!`, 'success');
    }
    closeModal('hqLogModal');
  } catch (err) {
    console.error('[Crew HQ] Save log failed:', err);
    toast(`❌ Failed to save entry: ${err?.message || 'Permission error'}`, 'error', 5000);
  }
}

async function deleteBattleLog(logId) {
  if (!state.auth.isAdmin) return;
  const target = state.battleLogs.find(l => l.id === logId);
  const label = target ? target.gtaName : logId;

  openConfirmModal(
    '🗑 Delete Battle Log',
    `Permanently remove "${label}" from Battle Logs? This cannot be undone.`,
    'Delete Log',
    async () => {
      try {
        if (state.demoMode) {
          state.battleLogs = state.battleLogs.filter(l => l.id !== logId);
          renderCurrentView();
          toast(`🗑 Deleted "${label}" from Battle Logs.`, 'info');
          return;
        }
        const db = window._bdcfFirebase?.db;
        await deleteDoc(doc(db, 'battle_logs', logId));
        toast(`🗑 Deleted "${label}" from Battle Logs.`, 'info');
      } catch (err) {
        toast(`❌ Delete failed: ${err?.message || 'Error'}`, 'error');
      }
    }
  );
}

const _approvingPendingIds = new Set();

async function approvePendingLog(subId) {
  if (!state.auth.isAdmin || _approvingPendingIds.has(subId)) return;
  const pending = state.pendingLogs.find(p => p.id === subId);
  if (!pending) return;
  _approvingPendingIds.add(subId);

  const nowIso = new Date().toISOString();
  const payload = {
    gtaName: pending.gtaName,
    reported: Boolean(pending.reported),
    requestKick: Boolean(pending.requestKick),
    friendly: Boolean(pending.friendly),
    helper: Boolean(pending.helper),
    hitList: Boolean(pending.hitList),
    notes: pending.notes || '',
    member: pending.member || pending.submittedBy || 'Crew',
    timestamp: pending.submittedAt || nowIso,
    approvedBy: state.auth.user?.email || getDefaultLoggerName(),
    approvedAt: nowIso
  };

  try {
    if (state.demoMode) {
      state.battleLogs.unshift({ id: `bl_appr_${Date.now()}`, ...payload, sourceRow: state.battleLogs.length + 100 });
      state.pendingLogs = state.pendingLogs.filter(p => p.id !== subId);
      renderCurrentView();
      toast(`✅ Approved & published "${pending.gtaName}" to Battle Logs!`, 'success');
      return;
    }
    const db = window._bdcfFirebase?.db;
    await addDoc(collection(db, 'battle_logs'), payload);
    await deleteDoc(doc(db, 'pending_battle_logs', subId));
    toast(`✅ Approved & published "${pending.gtaName}" to Battle Logs!`, 'success');
  } catch (err) {
    toast(`❌ Approval failed: ${err?.message || 'Error'}`, 'error');
  } finally {
    _approvingPendingIds.delete(subId);
  }
}

async function rejectPendingLog(subId) {
  if (!state.auth.isAdmin) return;
  const pending = state.pendingLogs.find(p => p.id === subId);
  const label = pending ? pending.gtaName : subId;

  openConfirmModal(
    '✕ Reject Submission',
    `Reject and remove "${label}" from the Pending Queue?`,
    'Reject',
    async () => {
      try {
        if (state.demoMode) {
          state.pendingLogs = state.pendingLogs.filter(p => p.id !== subId);
          renderCurrentView();
          toast(`✕ Rejected pending submission "${label}".`, 'info');
          return;
        }
        const db = window._bdcfFirebase?.db;
        await deleteDoc(doc(db, 'pending_battle_logs', subId));
        toast(`✕ Rejected pending submission "${label}".`, 'info');
      } catch (err) {
        toast(`❌ Reject failed: ${err?.message || 'Error'}`, 'error');
      }
    }
  );
}

async function markApplicationReviewed(appId) {
  if (!state.auth.isAdmin) return;
  try {
    if (state.demoMode) {
      const item = state.crewApplications.find(a => a.id === appId);
      if (item) item.status = 'Reviewed';
      renderCurrentView();
      toast('✅ Application marked as Reviewed.', 'success');
      return;
    }
    const db = window._bdcfFirebase?.db;
    await updateDoc(doc(db, 'crew_applications', appId), {
      status: 'Reviewed',
      reviewedBy: state.auth.user?.email || getDefaultLoggerName(),
      reviewedAt: new Date().toISOString()
    });
    toast('✅ Application marked as Reviewed.', 'success');
  } catch (err) {
    toast(`❌ Update failed: ${err?.message || 'Error'}`, 'error');
  }
}

async function deleteApplication(appId) {
  if (!state.auth.isAdmin) return;
  const app = state.crewApplications.find(a => a.id === appId);
  const label = app ? (app.gamertag || app.name || appId) : appId;

  openConfirmModal(
    '🗑 Remove Application',
    `Remove join application for "${label}"?`,
    'Remove',
    async () => {
      try {
        if (state.demoMode) {
          state.crewApplications = state.crewApplications.filter(a => a.id !== appId);
          renderCurrentView();
          toast(`🗑 Removed application for "${label}".`, 'info');
          return;
        }
        const db = window._bdcfFirebase?.db;
        await deleteDoc(doc(db, 'crew_applications', appId));
        toast(`🗑 Removed application for "${label}".`, 'info');
      } catch (err) {
        toast(`❌ Remove failed: ${err?.message || 'Error'}`, 'error');
      }
    }
  );
}

async function handleMemberFormSubmit() {
  if (!state.auth.isAdmin) return;
  const gamertag = (document.getElementById('hqMemberGamertag')?.value || '').trim();
  const roleSelect = document.getElementById('hqMemberRole');
  const joinDate = (document.getElementById('hqMemberJoinDate')?.value || '').trim();
  const timezone = document.getElementById('hqMemberTimezone')?.value || 'America/Los_Angeles';
  const emailRaw = (document.getElementById('hqMemberEmail')?.value || '').trim();
  const emailLower = emailRaw.toLowerCase();

  if (!gamertag || !joinDate) {
    toast('⚠️ Gamertag and Start Date are required.', 'error');
    return;
  }

  const editId = state.editingMemberId;
  const existing = editId ? state.crewRoster.find(m => m.id === editId) : null;
  const isCommander = state.auth.role === 'commander';
  let role = roleSelect?.value || existing?.role || 'Crew';
  if (!isCommander && !existing && (role === 'Officer' || role === 'Commander')) {
    role = 'Crew';
  }
  if (!isCommander && existing) {
    role = existing.role;
  }

  const tzInfo = getTzInfo(timezone);
  const slug = gamertag.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `m_${Date.now()}`;
  const docId = editId || (state.crewRoster.some(m => m.id === `member_${slug}`) ? `member_${slug}_${Date.now()}` : `member_${slug}`);
  const oldEmailLower = (existing?.email || '').trim().toLowerCase();
  const nowIso = new Date().toISOString();

  const rosterPayload = {
    gamertag,
    role,
    joinDate,
    timezone: tzInfo.id,
    tzLabel: tzInfo.label,
    email: emailLower,
    active: true,
    updatedAt: nowIso
  };

  try {
    if (state.demoMode) {
      if (editId) {
        const idx = state.crewRoster.findIndex(m => m.id === editId);
        if (idx >= 0) state.crewRoster[idx] = { id: docId, ...rosterPayload };
      } else {
        state.crewRoster.push({ id: docId, ...rosterPayload });
      }
      state.crewRoster.sort((a, b) => {
        const ro = getRoleOrder(a.role) - getRoleOrder(b.role);
        return ro !== 0 ? ro : String(a.joinDate || '9999').localeCompare(String(b.joinDate || '9999'));
      });
      closeModal('hqMemberModal');
      renderCurrentView();
      toast(`✅ Saved ${gamertag} to Crew Roster${emailLower ? ' & synced Crew Access' : ''}.`, 'success');
      return;
    }

    const db = window._bdcfFirebase?.db;
    if (!db) throw new Error('Firestore not initialized');

    // 1. Write crew_roster/{docId}
    await setDoc(doc(db, 'crew_roster', docId), rosterPayload, { merge: true });

    // 2. Clean up old email access docs if email changed or was cleared
    if (oldEmailLower && oldEmailLower !== emailLower && oldEmailLower !== PROTECTED_COMMANDER_EMAIL) {
      await deleteDoc(doc(db, 'crew_access', oldEmailLower)).catch(() => {});
      if (isCommander) {
        await deleteDoc(doc(db, 'admins', oldEmailLower)).catch(() => {});
      }
    }

    // 3. Sync crew_access/{emailLower} when email is linked
    if (emailLower) {
      await setDoc(doc(db, 'crew_access', emailLower), {
        gamertag,
        role,
        email: emailLower,
        active: true,
        updatedAt: nowIso
      }, { merge: true });

      // 4. If Commander manages Officer/Commander role, sync admins/{emailLower}
      if (isCommander) {
        if (role === 'Officer' || role === 'Commander') {
          await setDoc(doc(db, 'admins', emailLower), {
            name: gamertag,
            gamertag,
            email: emailLower,
            role,
            active: true,
            updatedAt: nowIso
          }, { merge: true });
        } else if (emailLower !== PROTECTED_COMMANDER_EMAIL) {
          await deleteDoc(doc(db, 'admins', emailLower)).catch(() => {});
        }
      }
    }

    closeModal('hqMemberModal');
    toast(`✅ Saved ${gamertag} to Crew Roster${emailLower ? ' & synced Crew Access' : ''}.`, 'success');
  } catch (err) {
    console.error('[Crew HQ] Save member failed:', err);
    toast(`❌ Failed to save member: ${err?.message || 'Permission error'}`, 'error', 5000);
  }
}

async function deleteCrewMember(memberId) {
  if (!state.auth.isAdmin) return;
  const member = state.crewRoster.find(m => m.id === memberId);
  if (!member) return;
  const emailLower = (member.email || '').trim().toLowerCase();
  if (emailLower === PROTECTED_COMMANDER_EMAIL || memberId === 'member_briandcox') {
    toast('🛡️ Primary Commander record cannot be deleted.', 'error');
    return;
  }

  openConfirmModal(
    '🗑 Remove Crew Member',
    `Remove "${member.gamertag}" from Crew Roster${emailLower ? ` and revoke access for ${emailLower}` : ''}?`,
    'Remove Member',
    async () => {
      try {
        if (state.demoMode) {
          state.crewRoster = state.crewRoster.filter(m => m.id !== memberId);
          renderCurrentView();
          toast(`🗑 Removed "${member.gamertag}" from Crew Roster.`, 'info');
          return;
        }
        const db = window._bdcfFirebase?.db;
        await deleteDoc(doc(db, 'crew_roster', memberId));
        if (emailLower && emailLower !== PROTECTED_COMMANDER_EMAIL) {
          await deleteDoc(doc(db, 'crew_access', emailLower)).catch(() => {});
          if (state.auth.role === 'commander') {
            await deleteDoc(doc(db, 'admins', emailLower)).catch(() => {});
          }
        }
        toast(`🗑 Removed "${member.gamertag}" from Crew Roster.`, 'info');
      } catch (err) {
        toast(`❌ Failed to delete member: ${err?.message || 'Error'}`, 'error');
      }
    }
  );
}

async function handleHolidayFormSubmit() {
  if (!state.auth.isAdmin) return;
  const val = (document.getElementById('hqHolidayInput')?.value || '').trim();
  if (!val) {
    toast('⚠️ Please enter a Holiday Crew Pic theme.', 'error');
    return;
  }
  try {
    if (state.demoMode) {
      state.crewMeta.holidayPic = val;
      closeModal('hqHolidayModal');
      renderCurrentView();
      toast(`🎉 Holiday Crew Pic updated to "${val}"!`, 'success');
      return;
    }
    const db = window._bdcfFirebase?.db;
    await setDoc(doc(db, 'crew_meta', 'config'), {
      holidayPic: val,
      updatedAt: new Date().toISOString(),
      updatedBy: state.auth.user?.email || getDefaultLoggerName()
    }, { merge: true });
    closeModal('hqHolidayModal');
    toast(`🎉 Holiday Crew Pic updated to "${val}"!`, 'success');
  } catch (err) {
    toast(`❌ Failed to update holiday theme: ${err?.message || 'Error'}`, 'error');
  }
}

// ── Event Delegation (Zero Inline Handlers!) ──
function bindDelegatedEvents() {
  if (delegatedBound) return;
  const root = document.getElementById('crewHqRoot');
  if (!root) return;
  delegatedBound = true;

  root.addEventListener('click', (e) => {
    // Backdrop click closes modal
    if (e.target.classList.contains('hq-modal-backdrop') && e.target.id) {
      closeModal(e.target.id);
      return;
    }

    const signInBtn = e.target.closest('#crewHqSignInBtn');
    if (signInBtn) {
      if (typeof window._bdcfSignIn === 'function') window._bdcfSignIn();
      return;
    }

    const signOutGateBtn = e.target.closest('#crewHqSignOutGateBtn');
    if (signOutGateBtn) {
      if (typeof window._bdcfSignOut === 'function') window._bdcfSignOut();
      return;
    }

    const confirmProceed = e.target.closest('#hqConfirmProceedBtn');
    if (confirmProceed) {
      const fn = state.pendingConfirmAction;
      state.pendingConfirmAction = null;
      closeModal('hqConfirmModal');
      if (typeof fn === 'function') fn();
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.getAttribute('data-action');
    const id = actionEl.getAttribute('data-id');

    switch (action) {
      case 'sign-out':
        if (typeof window._bdcfSignOut === 'function') window._bdcfSignOut();
        break;
      case 'switch-subtab': {
        const nextTab = actionEl.getAttribute('data-subtab');
        if (nextTab && nextTab !== state.activeSubTab) {
          state.activeSubTab = nextTab;
          renderCurrentView();
        }
        break;
      }
      case 'switch-queue': {
        const q = actionEl.getAttribute('data-queue');
        if (q && q !== state.activeQueueTab) {
          state.activeQueueTab = q;
          renderCurrentView();
        }
        break;
      }
      case 'filter-flag': {
        const flag = actionEl.getAttribute('data-flag') || 'all';
        state.flagFilter = flag;
        state.page = 1;
        renderCurrentView();
        break;
      }
      case 'logs-prev':
        if (state.page > 1) {
          state.page -= 1;
          renderCurrentView();
        }
        break;
      case 'logs-next':
        state.page += 1;
        renderCurrentView();
        break;
      case 'open-log-modal':
        openLogModal(null);
        break;
      case 'edit-log':
        if (id) openLogModal(id);
        break;
      case 'delete-log':
        if (id) deleteBattleLog(id);
        break;
      case 'approve-pending':
        if (id) approvePendingLog(id);
        break;
      case 'reject-pending':
        if (id) rejectPendingLog(id);
        break;
      case 'review-app':
        if (id) markApplicationReviewed(id);
        break;
      case 'delete-app':
        if (id) deleteApplication(id);
        break;
      case 'open-member-modal':
        openMemberModal(null);
        break;
      case 'edit-member':
        if (id) openMemberModal(id);
        break;
      case 'delete-member':
        if (id) deleteCrewMember(id);
        break;
      case 'open-holiday-modal':
        openHolidayModal();
        break;
      case 'holiday-preset': {
        const val = actionEl.getAttribute('data-value') || '';
        const inp = document.getElementById('hqHolidayInput');
        if (inp) inp.value = val;
        break;
      }
      case 'close-modal': {
        const mId = actionEl.getAttribute('data-modal');
        if (mId) closeModal(mId);
        break;
      }
      default:
        break;
    }
  });

  root.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'hqLogSearch') {
      state.searchQuery = e.target.value || '';
      state.page = 1;
      renderCurrentView();
    }
  });

  root.addEventListener('change', (e) => {
    if (!e.target) return;
    if (e.target.id === 'hqLogMemberFilter') {
      state.memberFilter = e.target.value || 'all';
      state.page = 1;
      renderCurrentView();
      return;
    }
    if (e.target.closest('#hqLogFlagToggles')) {
      syncFlagToggleClasses();
    }
  });

  root.addEventListener('submit', (e) => {
    if (!e.target) return;
    if (e.target.id === 'hqLogForm') {
      e.preventDefault();
      handleLogFormSubmit();
    } else if (e.target.id === 'hqMemberForm') {
      e.preventDefault();
      handleMemberFormSubmit();
    } else if (e.target.id === 'hqHolidayForm') {
      e.preventDefault();
      handleHolidayFormSubmit();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      ['hqLogModal', 'hqMemberModal', 'hqHolidayModal', 'hqConfirmModal'].forEach(closeModal);
    }
  });
}

// ── Auth State Handler ──
function handleAuthChanged(detail) {
  const next = detail && typeof detail === 'object'
    ? {
        user: detail.user || null,
        role: detail.role || 'guest',
        isCrew: Boolean(detail.isCrew),
        isAdmin: Boolean(detail.isAdmin),
        authDenied: Boolean(detail.authDenied)
      }
    : { user: null, role: 'guest', isCrew: false, isAdmin: false, authDenied: false };

  const wasCrew = state.auth.isCrew;
  const prevUid = state.auth.user?.uid || '';
  const prevRole = state.auth.role;
  const nextUid = next.user?.uid || '';

  state.auth = next;

  if (!next.isCrew) {
    teardownListenersAndClock();
    state.demoMode = false;
    state.battleLogs = [];
    state.pendingLogs = [];
    state.crewApplications = [];
    state.crewRoster = [];
    state.page = 1;
    renderCurrentView();
    return;
  }

  // Authorized crew member signed in (or role/user changed)
  if (!wasCrew || prevUid !== nextUid || prevRole !== next.role) {
    renderCurrentView(true);
    startFirestoreSubscriptions();
  } else {
    renderCurrentView();
  }
}

// ── Bootstrap ──
function initCrewHq() {
  bindDelegatedEvents();

  window.addEventListener('bdcf:auth-changed', (e) => {
    handleAuthChanged(e.detail || window._bdcfAuthState);
  });

  // Read window._bdcfAuthState immediately in case auth resolved before crew-hq.js loaded
  if (window._bdcfAuthState) {
    handleAuthChanged(window._bdcfAuthState);
  } else {
    renderCurrentView();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCrewHq);
} else {
  initCrewHq();
}
