import { useEffect, useState } from 'react';
import { Bar, Pie } from 'react-chartjs-2';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  Tooltip,
} from 'chart.js';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip);

const DATASET_STORAGE_KEY = 'campus-pulse-placement-data';
const ACCOUNTS_STORAGE_KEY = 'campus-pulse-demo-accounts';
const SESSION_STORAGE_KEY = 'campus-pulse-demo-session';
const BRANCHES = ['CSE', 'AIML', 'EEE', 'ECE', 'CIVIL', 'AEROSPACE', 'MECH'];
const BRANCH_COLORS = ['#1976d2', '#7c4dff', '#00a884', '#ef6c00', '#d84343', '#00838f', '#546e7a', '#8d6e63', '#607d8b'];
const REQUIRED_COLUMNS = [
  'CGPA',
  'Internships',
  'Projects',
  'Workshops/Certifications',
  'AptitudeTestScore',
  'SoftSkillsRating',
  'ExtracurricularActivities',
  'PlacementTraining',
  'SSC_Marks',
  'HSC_Marks',
  'PlacementStatus',
];

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === ',' && !quoted) {
      row.push(value);
      value = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(value);
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      value = '';
    } else {
      value += character;
    }
  }

  if (quoted) throw new Error('The CSV contains an unclosed quoted value.');

  row.push(value);
  if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  if (!rows.length) throw new Error('The CSV file is empty.');

  const headers = rows.shift().map((header) => header.trim().replace(/^\uFEFF/, ''));
  const missing = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length) throw new Error(`Missing dataset columns: ${missing.join(', ')}`);

  const data = rows.map((cells, index) => {
    const record = Object.fromEntries(headers.map((header, columnIndex) => [header, cells[columnIndex]?.trim() ?? '']));
    if (REQUIRED_COLUMNS.some((column) => record[column] === '')) {
      throw new Error(`Row ${index + 2} contains an empty value.`);
    }

    const rawBranch = record.Branch || record.Department || '';
    const offerLettersValue = record.OfferLetters ?? record.OfferLettersCount ?? record.Offer_Letters ?? '';

    return {
      id: index + 1,
      student_name: record.StudentName || record.Name || '',
      register_no: record.RegisterNo || record.RegistrationNo || record.RegisterNumber || record.RegNo || '',
      cgpa: Number(record.CGPA),
      internships: record.Internships,
      branch: rawBranch ? normalizeBranch(rawBranch) : 'Unspecified',
      offer_letters: offerLettersValue === ''
        ? null
        : Math.max(0, Number.parseInt(offerLettersValue, 10) || 0),
      placement_status: record.PlacementStatus,
      salary: record.Salary ? Number(record.Salary) : null,
    };
  });

  return data;
}

function normalizeBranch(value) {
  const branch = String(value).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (branch.includes('AIML') || branch.includes('ARTIFICIALINTELLIGENCE')) return 'AIML';
  if (['CSE', 'CS', 'COMPUTERSCIENCE', 'COMPUTERSCIENCEENGINEERING'].includes(branch)) return 'CSE';
  if (['AIML', 'AIMACHINELEARNING', 'ARTIFICIALINTELLIGENCE', 'ARTIFICIALINTELLIGENCEANDMACHINELEARNING'].includes(branch)) return 'AIML';
  if (['EEE', 'ELECTRICAL', 'ELECTRICALANDELECTRONICS', 'ELECTRICALANDELECTRONICSENGINEERING'].includes(branch)) return 'EEE';
  if (['ECE', 'ELECTRONICS', 'ELECTRONICSANDCOMMUNICATION', 'ELECTRONICSANDCOMMUNICATIONENGINEERING'].includes(branch)) return 'ECE';
  if (['CIVIL', 'CIVILENGINEERING'].includes(branch)) return 'CIVIL';
  if (['AEROSPACE', 'AEROSPACEENGINEERING', 'AERO'].includes(branch)) return 'AEROSPACE';
  if (['MECH', 'MECHANICAL', 'MECHANICALENGINEERING'].includes(branch)) return 'MECH';
  return 'Other';
}

function displayStudentName(row) {
  const name = String(row.student_name || '').trim();
  return /^Student \d+$/i.test(name) ? '' : name;
}

function readAccounts() {
  const saved = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
  if (!saved) return [];
  const accounts = JSON.parse(saved);
  if (!Array.isArray(accounts)) throw new Error('Saved demo accounts are invalid. Clear this browser’s demo account data and try again.');
  return accounts;
}

function readSession() {
  const saved = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!saved) return null;
  try {
    const account = JSON.parse(saved);
    if (account && ['student', 'faculty'].includes(account.role) && account.email) return account;
    localStorage.removeItem(SESSION_STORAGE_KEY);
    return null;
  } catch {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    return null;
  }
}

async function hashPassword(password) {
  if (!globalThis.crypto?.subtle) throw new Error('Password hashing is unavailable in this browser context.');
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function buildStats(rows) {
  const total = rows.length;
  const placed = rows.filter((row) => String(row.placement_status).toLowerCase() === 'placed').length;
  const cgpaValues = rows.map((row) => row.cgpa).filter((value) => Number.isFinite(value));
  const averageCgpA = cgpaValues.length
    ? cgpaValues.reduce((sum, value) => sum + value, 0) / cgpaValues.length
    : 0;

  return {
    total_students: total,
    placed_students: placed,
    placement_rate: total ? Math.round((placed * 10000) / total) / 100 : 0,
    average_cgpa: averageCgpA,
  };
}

function loadLocalDataset() {
  const stored = localStorage.getItem(DATASET_STORAGE_KEY);
  if (!stored) return { stats: null, rows: [] };

  try {
    const dataset = JSON.parse(stored);
    const rows = Array.isArray(dataset.rows) ? dataset.rows.map((row) => {
      const generatedIdentity = row.branch === 'General'
        && /^Student \d+$/i.test(String(row.student_name || ''))
        && !row.register_no;
      return {
        ...row,
        student_name: generatedIdentity ? '' : row.student_name,
        offer_letters: generatedIdentity ? null : row.offer_letters,
        branch: !row.branch || row.branch === 'General'
          ? 'Unspecified'
          : (BRANCHES.includes(row.branch) ? row.branch : normalizeBranch(row.branch)),
      };
    }) : [];
    return { stats: buildStats(rows), rows };
  } catch {
    localStorage.removeItem(DATASET_STORAGE_KEY);
    return { stats: null, rows: [] };
  }
}

function Metric({ title, value, note, icon, tone }) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`} aria-hidden="true">{icon}</div>
      <div className="metric-copy">
        <p>{title}</p>
        <strong>{value}</strong>
        <span>{note}</span>
      </div>
    </article>
  );
}

function formatNumber(value, digits = 0) {
  if (value == null || value === '') return '—';
  const number = Number(value);
  return Number.isFinite(number)
    ? new Intl.NumberFormat('en-IN', {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits,
      }).format(number)
    : '—';
}

export default function App() {
  const [stats, setStats] = useState(null);
  const [rows, setRows] = useState([]);
  const [authUser, setAuthUser] = useState(readSession);
  const [authMode, setAuthMode] = useState('login');
  const [authRole, setAuthRole] = useState('student');
  const [projectionSize, setProjectionSize] = useState(100);
  const [notice, setNotice] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);

  function signOut() {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setAuthUser(null);
    setNotice(null);
  }

  async function submitAuth(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') || '').trim().toLowerCase();
    const password = String(formData.get('password') || '');

    try {
      const accounts = readAccounts();
      const passwordHash = await hashPassword(password);
      if (authMode === 'register') {
        const name = String(formData.get('name') || '').trim();
        const registerNo = String(formData.get('registerNo') || '').trim();
        const branch = String(formData.get('branch') || '');
        if (accounts.some((account) => account.email === email)) {
          throw new Error('An account already uses this email address.');
        }
        if (authRole === 'student' && accounts.some((account) => account.role === 'student'
          && account.registerNo?.toUpperCase() === registerNo.toUpperCase())) {
          throw new Error('A student account already uses this registration number.');
        }

        const account = { name, email, passwordHash, role: authRole, registerNo, branch };
        localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify([...accounts, account]));
        const session = { name, email, role: authRole, registerNo, branch };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
        setAuthUser(session);
        setNotice({ type: 'success', text: `Welcome, ${name}. Your local demo account is ready.` });
        return;
      }

      const account = accounts.find((item) => item.email === email
        && item.role === authRole
        && item.passwordHash === passwordHash);
      if (!account) throw new Error('Email, password, or account type does not match.');
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
        name: account.name,
        email: account.email,
        role: account.role,
        registerNo: account.registerNo,
        branch: account.branch,
      }));
      setAuthUser(account);
      setNotice(null);
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to save or verify this local demo account.',
      });
    }
  }

  function refresh() {
    setIsRefreshing(true);
    try {
      const dataset = loadLocalDataset();
      setStats(dataset.stats);
      setRows(dataset.rows);
      setNotice(null);
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Unable to load placement data.' });
    } finally {
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function upload(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = selectedFile || form.elements.namedItem('dataset')?.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setNotice({ type: 'error', text: 'Please choose a CSV file smaller than 20 MB.' });
      return;
    }

    setIsUploading(true);
    try {
      const text = await file.text();
      const rows = parseCSV(text);
      const stats = buildStats(rows);
      localStorage.setItem(DATASET_STORAGE_KEY, JSON.stringify({
        rows,
        stats,
        uploadedAt: new Date().toISOString(),
      }));
      setStats(stats);
      setRows(rows);
      setNotice({
        type: 'success',
        text: `Dataset saved in local storage. ${formatNumber(rows.length)} rows · ${REQUIRED_COLUMNS.length} required columns detected.`,
      });
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Cannot save the dataset in local storage.',
      });
    } finally {
      setIsUploading(false);
    }
  }

  function selectDroppedFile(event) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setNotice({ type: 'error', text: 'Please choose a CSV file.' });
      return;
    }
    setSelectedFile(file);
    setFileName(file.name);
  }

  if (!authUser) {
    return (
      <main className="auth-page">
        <section className="auth-showcase">
          <a className="brand auth-brand" href="#login" aria-label="Campus Placement Analytics System home">
            <span className="brand-mark" aria-hidden="true">✦</span>
            <span className="brand-name">Campus Placement<span>Analytics System</span></span>
          </a>
          <div className="auth-showcase-copy">
            <span className="auth-eyebrow">CAMPUS PLACEMENT ANALYTICS</span>
            <h1>Every achievement deserves to be seen.</h1>
            <p>One clear space for placement insights, student milestones, and the next opportunity.</p>
            <div className="auth-branch-pills" aria-label="Supported engineering branches">
              {BRANCHES.map((branch) => <span key={branch}>{branch}</span>)}
            </div>
          </div>
          <p className="auth-showcase-footer">A smarter view of student outcomes.</p>
        </section>
        <section className="auth-main">
          <div className="auth-card">
            <div className="auth-card-heading">
              <span className="auth-lock" aria-hidden="true">↗</span>
              <p className="section-kicker">CAMPUS PLACEMENT ANALYTICS SYSTEM</p>
              <h2>{authMode === 'login' ? 'Sign in to your workspace' : 'Create your account'}</h2>
              <p>{authMode === 'login' ? 'Choose your role, then continue.' : 'Set up a local demo profile to get started.'}</p>
            </div>
            <div className="auth-role-toggle" role="group" aria-label="Account type">
              <button type="button" className={authRole === 'student' ? 'selected' : ''} onClick={() => { setAuthRole('student'); setNotice(null); }}>
                <span aria-hidden="true">◉</span> Student
              </button>
              <button type="button" className={authRole === 'faculty' ? 'selected' : ''} onClick={() => { setAuthRole('faculty'); setNotice(null); }}>
                <span aria-hidden="true">▤</span> Faculty
              </button>
            </div>
            {notice && (
              <div className={`notice auth-notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
                <span className="notice-icon" aria-hidden="true">{notice.type === 'error' ? '!' : '✓'}</span>
                <p>{notice.text}</p>
              </div>
            )}
            <form className="auth-form" onSubmit={submitAuth}>
              {authMode === 'register' && (
                <label>
                  Full name
                  <input name="name" autoComplete="name" placeholder="Your name" required />
                </label>
              )}
              {authMode === 'register' && authRole === 'student' && (
                <>
                  <label>
                    Registration number
                    <input name="registerNo" autoComplete="off" placeholder="e.g. 24CSE001" required />
                  </label>
                  <label>
                    Branch
                    <select name="branch" defaultValue="">
                      <option value="">Select your branch (optional)</option>
                      {BRANCHES.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
                    </select>
                  </label>
                </>
              )}
              <label>
                Email address
                <input name="email" type="email" autoComplete="email" placeholder="you@college.edu" required />
              </label>
              <label>
                Password
                <input name="password" type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength="8" placeholder="At least 8 characters" required />
              </label>
              <button className="auth-submit" type="submit">
                {authMode === 'login' ? 'Sign in' : 'Create demo account'} <span aria-hidden="true">→</span>
              </button>
            </form>
            <p className="auth-switch">
              {authMode === 'login' ? 'New to Campus Placement Analytics System?' : 'Already have a demo account?'}
              {' '}
              <button type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setNotice(null); }}>
                {authMode === 'login' ? 'Create account' : 'Sign in'}
              </button>
            </p>
            <p className="demo-disclaimer">Demo only: accounts and data are saved in this browser and are not protected by a secure server.</p>
          </div>
        </section>
      </main>
    );
  }

  const placed = Number(stats?.placed_students) || 0;
  const total = Number(stats?.total_students) || 0;
  const notPlaced = Math.max(total - placed, 0);
  const placedRows = rows.filter((row) => String(row.placement_status || '').toLowerCase() === 'placed');
  const studentRecord = authUser.role === 'student' && authUser.registerNo
    ? rows.find((row) => String(row.register_no || '').trim().toUpperCase() === authUser.registerNo.trim().toUpperCase())
    : null;
  const branchGroups = rows.reduce((groups, row) => {
    const branch = BRANCHES.includes(row.branch) ? row.branch : (row.branch || 'Unspecified');
    if (!groups[branch]) groups[branch] = { total: 0, placed: 0 };
    groups[branch].total += 1;
    if (String(row.placement_status).toLowerCase() === 'placed') groups[branch].placed += 1;
    return groups;
  }, {});
  const knownBranchTotal = BRANCHES.reduce((sum, branch) => sum + (branchGroups[branch]?.total || 0), 0);
  const branchRows = [
    ...BRANCHES.map((branch) => ({ branch, ...(branchGroups[branch] || { total: 0, placed: 0 }) })),
    ...['Other', 'Unspecified']
      .filter((branch) => branchGroups[branch])
      .map((branch) => ({ branch, ...branchGroups[branch] })),
  ].map((item) => {
    const placementRate = item.total ? item.placed / item.total : null;
    const expectedBranchSize = knownBranchTotal ? projectionSize * item.total / knownBranchTotal : 0;
    return {
      ...item,
      placement_rate: placementRate == null ? null : placementRate * 100,
      predicted_placed: placementRate == null || !BRANCHES.includes(item.branch)
        ? null
        : Math.round(expectedBranchSize * placementRate),
    };
  });
  const chartData = {
    labels: ['Placed', 'Not placed'],
    datasets: [{
      data: [placed, notPlaced],
      backgroundColor: ['#0b9a74', '#e58a2b'],
      hoverBackgroundColor: ['#087a5c', '#c76d16'],
      borderRadius: 8,
      borderSkipped: false,
      barThickness: 40,
    }],
  };
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        displayColors: false,
        padding: 10,
        callbacks: { label: (context) => ` ${formatNumber(context.raw)} students` },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: '#75849a', font: { family: 'Inter, sans-serif', size: 12 } },
      },
      y: {
        beginAtZero: true,
        border: { display: false, dash: [4, 4] },
        grid: { color: '#edf1f5', drawTicks: false },
        ticks: {
          color: '#91a0b3',
          padding: 10,
          precision: 0,
          font: { family: 'Inter, sans-serif', size: 11 },
        },
      },
    },
  };
  const overallPieData = {
    labels: ['Placed', 'Not placed'],
    datasets: [{
      data: [placed, notPlaced],
      backgroundColor: ['#0b9a74', '#e58a2b'],
      borderColor: '#ffffff',
      borderWidth: 5,
      hoverOffset: 6,
    }],
  };
  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '62%',
    plugins: {
      legend: { display: false },
      tooltip: {
        displayColors: false,
        callbacks: { label: (context) => ` ${context.label}: ${formatNumber(context.raw)} students` },
      },
    },
  };
  const branchPieData = {
    labels: branchRows.map((item) => item.branch),
    datasets: [{
      data: branchRows.map((item) => item.placed),
      backgroundColor: BRANCH_COLORS,
      borderColor: '#ffffff',
      borderWidth: 4,
      hoverOffset: 7,
    }],
  };
  const totalOfferLetters = rows.reduce((sum, row) => sum + (Number(row.offer_letters) || 0), 0);
  const hasOfferLetterData = rows.some((row) => row.offer_letters != null);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#dashboard" aria-label="Campus Placement Analytics System home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M4 13.2 16 6l12 7.2L16 20 4 13.2Z" />
              <path d="M9 16.2v6.2c4.2 3.4 9.8 3.4 14 0v-6.2M27.5 14v8" />
            </svg>
          </span>
          <span className="brand-name">Campus Placement<span>Analytics System</span></span>
        </a>

        <p className="nav-label">{authUser.role === 'faculty' ? 'FACULTY WORKSPACE' : 'STUDENT SPACE'}</p>
        <nav className="primary-nav" aria-label="Main navigation">
          <a className="nav-link active" href={authUser.role === 'faculty' ? '#dashboard' : '#personal'}><span aria-hidden="true">▦</span> {authUser.role === 'faculty' ? 'Overview' : 'My placement'}</a>
          {authUser.role === 'faculty' && (
            <>
              <a className="nav-link" href="#analysis"><span aria-hidden="true">◫</span> Placement insights</a>
              <a className="nav-link" href="#upload"><span aria-hidden="true">↥</span> Upload dataset</a>
              <a className="nav-link" href="#students"><span aria-hidden="true">▤</span> Student records</a>
            </>
          )}
        </nav>

        <div className="sidebar-note">
          <span className="note-spark" aria-hidden="true">✦</span>
          <p>Make every student outcome count.</p>
          <span>Placement intelligence, in one place.</span>
        </div>
        <div className="sidebar-footer">
          <span className="connection-dot" />
          <span>{authUser.role === 'faculty' ? 'Faculty demo account' : 'Student demo account'}</span>
        </div>
      </aside>

      <main className="main-content" id="dashboard">
        <header className="topbar">
          <div className="breadcrumb"><span>{authUser.role === 'faculty' ? 'Faculty workspace' : 'Student space'}</span><span className="breadcrumb-slash">/</span><strong>{authUser.role === 'faculty' ? 'Overview' : 'My placement'}</strong></div>
          <div className="topbar-actions">
            <span className="account-name">{authUser.name} <i>{authUser.role}</i></span>
            <button type="button" className="signout-button" onClick={signOut}>Sign out</button>
            <button className="refresh-button" type="button" onClick={refresh} disabled={isRefreshing}>
              <svg className={isRefreshing ? 'spin' : ''} viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M16.5 8A6.7 6.7 0 0 0 4.7 5.2L3.5 6.5M3.5 6.5V3.7M3.5 6.5h2.8M3.5 12a6.7 6.7 0 0 0 11.8 2.8l1.2-1.3m0 0v2.8m0-2.8h-2.8" />
              </svg>
              {isRefreshing ? 'Updating…' : 'Refresh'}
            </button>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <p className="eyebrow">CAMPUS PLACEMENT ANALYTICS</p>
              <h1>{authUser.role === 'faculty' ? 'Placement overview' : `Welcome, ${authUser.name}`}</h1>
              <p className="welcome-copy">{authUser.role === 'faculty'
                ? 'A clear picture of student outcomes and placement progress.'
                : 'Your placement update and student success milestones.'}</p>
            </div>
            <div className="welcome-accent" aria-hidden="true">
              <span className="accent-orbit orbit-one" />
              <span className="accent-orbit orbit-two" />
              <span className="accent-star">✦</span>
            </div>
          </section>

          {notice && (
            <div className={`notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
              <span className="notice-icon" aria-hidden="true">{notice.type === 'error' ? '!' : '✓'}</span>
              <p>{notice.text}</p>
              <button type="button" className="dismiss-notice" onClick={() => setNotice(null)} aria-label="Dismiss message">×</button>
            </div>
          )}

          {authUser.role === 'student' && (
            <section className="student-home" id="personal">
              <article className={`student-result ${studentRecord && String(studentRecord.placement_status).toLowerCase() === 'placed' ? 'student-result-placed' : ''}`}>
                <span className="student-result-icon" aria-hidden="true">
                  {studentRecord && String(studentRecord.placement_status).toLowerCase() === 'placed' ? '🎉' : '✦'}
                </span>
                <p className="section-kicker">YOUR PLACEMENT UPDATE</p>
                <h2>{studentRecord && String(studentRecord.placement_status).toLowerCase() === 'placed'
                  ? `Congratulations, ${displayStudentName(studentRecord) || authUser.name}!`
                  : `Keep going, ${displayStudentName(studentRecord || {}) || authUser.name}!`}</h2>
                <p>{studentRecord
                  ? (String(studentRecord.placement_status).toLowerCase() === 'placed'
                    ? 'Your placement is recorded. Wishing you great success in your next chapter!'
                    : `Current status: ${studentRecord.placement_status || 'Not available'}. Keep building your skills and exploring opportunities.`)
                  : 'We could not match your registration number to a row in the uploaded dataset. Ask your placement office to include RegisterNo, StudentName, and Branch in the CSV.'}</p>
                <div className="student-result-details">
                  <span><small>Registration no.</small><strong>{studentRecord?.register_no || authUser.registerNo || '—'}</strong></span>
                  <span><small>Branch</small><strong>{studentRecord?.branch || authUser.branch || '—'}</strong></span>
                  <span><small>Offer letters</small><strong>{studentRecord?.offer_letters == null ? 'Not provided' : formatNumber(studentRecord.offer_letters)}</strong></span>
                  <span><small>Status</small><strong>{studentRecord?.placement_status || 'Awaiting record'}</strong></span>
                </div>
              </article>
              <aside className="student-side-note">
                <span aria-hidden="true">✦</span>
                <p>Every step forward counts.</p>
                <small>Your placement team keeps this update in sync with the latest uploaded dataset.</small>
              </aside>
            </section>
          )}

          {authUser.role === 'faculty' && <section className="metrics-grid" aria-label="Placement summary">
            <Metric
              title="Total students"
              value={formatNumber(stats?.total_students)}
              note="Students in the dataset"
              icon="◎"
              tone="teal"
            />
            <Metric
              title="Successfully placed"
              value={formatNumber(stats?.placed_students)}
              note="Offers recorded"
              icon="✓"
              tone="blue"
            />
            <Metric
              title="Placement rate"
              value={stats?.placement_rate == null ? '—' : `${formatNumber(stats.placement_rate, 1)}%`}
              note="Of all students"
              icon="↗"
              tone="violet"
            />
            <Metric
              title="Average CGPA"
              value={formatNumber(stats?.average_cgpa, 2)}
              note="Across all students"
              icon="✳"
              tone="amber"
            />
            <Metric
              title="Offer letters"
              value={hasOfferLetterData ? formatNumber(totalOfferLetters) : '—'}
              note={hasOfferLetterData ? 'Total offers reported' : 'Add OfferLetters to CSV'}
              icon="✉"
              tone="teal"
            />
          </section>}

          {authUser.role === 'faculty' && <section className="analytics-grid" aria-label="Placement distribution">
            <article className="panel pie-panel">
              <div className="panel-heading">
                <div>
                  <p className="section-kicker">OVERALL OUTCOME</p>
                  <h2>Placement distribution</h2>
                </div>
                <span className="panel-menu" aria-hidden="true">•••</span>
              </div>
              <div className="pie-layout">
                <div className="pie-wrap">
                  {total > 0
                    ? <Pie data={overallPieData} options={pieOptions} />
                    : <div className="chart-empty"><p>No placement data available.</p></div>}
                  {total > 0 && (
                    <div className="pie-center">
                      <strong>{formatNumber(stats?.placement_rate, 1)}%</strong>
                      <span>placed</span>
                    </div>
                  )}
                </div>
                <div className="pie-summary">
                  <div><i className="summary-dot placed-dot" /><span>Placed</span><strong>{formatNumber(placed)}</strong></div>
                  <div><i className="summary-dot not-placed-dot" /><span>Not placed</span><strong>{formatNumber(notPlaced)}</strong></div>
                </div>
              </div>
            </article>

            <article className="panel branch-panel">
              <div className="panel-heading">
                <div>
                  <p className="section-kicker">BRANCH-WISE PERFORMANCE</p>
                  <h2>Placed students by branch</h2>
                </div>
                <span className="record-count">{branchRows.length} branches</span>
              </div>
              {branchRows.length > 0 ? (
                <div className="branch-layout">
                  {knownBranchTotal > 0
                    ? <div className="branch-pie-wrap"><Pie data={branchPieData} options={pieOptions} /></div>
                    : <div className="branch-pie-empty"><span>?</span><p>Add a Branch column to see the branch distribution.</p></div>}
                  <div className="branch-list">
                    <div className="branch-list-header"><span>Branch</span><span>Placed</span><span>Rate</span><span>Est.</span></div>
                    {branchRows.map((item, index) => (
                      <div className="branch-list-row" key={item.branch}>
                        <i style={{ backgroundColor: branchPieData.datasets[0].backgroundColor[index % branchPieData.datasets[0].backgroundColor.length] }} />
                        <span>{item.branch}</span>
                        <strong>{item.placed}</strong>
                        <small>{item.placement_rate == null ? '—' : `${formatNumber(item.placement_rate, 1)}%`}</small>
                        <b>{item.predicted_placed == null ? '—' : item.predicted_placed}</b>
                      </div>
                    ))}
                  </div>
                  <div className="projection-control">
                    <label htmlFor="projection-size">Expected next cohort size</label>
                    <input
                      id="projection-size"
                      type="number"
                      min="1"
                      max="100000"
                      value={projectionSize}
                      onChange={(event) => setProjectionSize(Math.min(100000, Math.max(0, Number(event.target.value) || 0)))}
                    />
                    <span>Estimate = branch historical placement rate × estimated branch share.</span>
                  </div>
                </div>
              ) : (
                <div className="chart-empty"><p>Upload a dataset to view branch-wise placement.</p></div>
              )}
            </article>
          </section>}

          {authUser.role === 'faculty' && <section className="content-grid">
            <article className="panel chart-panel" id="analysis">
              <div className="panel-heading">
                <div>
                  <p className="section-kicker">OUTCOMES</p>
                  <h2>Placement breakdown</h2>
                  <p className="panel-subtitle">Students placed versus seeking placement</p>
                </div>
                <span className="panel-menu" aria-hidden="true">•••</span>
              </div>
              <div className="chart-legend">
                <span><i className="legend-dot placed-dot" /> Placed</span>
                <span><i className="legend-dot not-placed-dot" /> Not placed</span>
              </div>
              <div className="chart-wrap">
                {total > 0
                  ? <Bar data={chartData} options={chartOptions} />
                  : <div className="chart-empty"><span aria-hidden="true">▥</span><p>Placement insights will appear when data is available.</p></div>}
              </div>
              <div className="chart-footnote">
                <span className="footnote-mark">i</span>
                <span>Based on the latest student records</span>
              </div>
            </article>

            <article className="panel upload-panel" id="upload">
              <div className="panel-heading">
                <div>
                  <p className="section-kicker">DATA MANAGEMENT</p>
                  <h2>Bring your data in</h2>
                </div>
                <span className="upload-icon" aria-hidden="true">↥</span>
              </div>
              <p className="upload-description">Upload a placement dataset. Add StudentName, RegisterNo, Branch, and OfferLetters columns for named student records and branch predictions.</p>
              <form className="upload-form" onSubmit={upload}>
                <label
                  className="file-drop"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={selectDroppedFile}
                >
                  <input
                    name="dataset"
                    type="file"
                    accept=".csv,text/csv"
                    required
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null;
                      setSelectedFile(file);
                      setFileName(file?.name || '');
                    }}
                  />
                  <span className="file-icon" aria-hidden="true">↑</span>
                  <span className="file-prompt">{fileName || 'Choose a CSV file'}</span>
                  <span className="file-hint">{fileName ? 'Ready to upload' : 'or drag and drop it here'}</span>
                </label>
                <button className="upload-button" type="submit" disabled={isUploading}>
                  {isUploading ? 'Inspecting…' : 'Inspect dataset'}
                  {!isUploading && <span aria-hidden="true">→</span>}
                </button>
              </form>
              <p className="upload-footnote"><span aria-hidden="true">⌑</span> CSV files only · Maximum size 20 MB · Browser demo storage</p>
            </article>
          </section>}

          {authUser.role === 'faculty' && <section className="panel celebrations-panel" aria-label="Placement congratulations">
            <div className="celebrations-heading">
              <div>
                <p className="section-kicker">STUDENT MILESTONES</p>
                <h2>Congratulations to our placed students!</h2>
                <p>{formatNumber(placedRows.length)} students placed · celebrating every achievement</p>
              </div>
              <span className="celebrations-mark" aria-hidden="true">✦</span>
            </div>
            {placedRows.length ? (
              <div className="celebration-list">
                {placedRows.map((row) => (
                  <article className="celebration-card" key={`placed-${row.id}`}>
                    <span className="celebration-avatar">{(displayStudentName(row) || '?').trim().charAt(0).toUpperCase()}</span>
                    <div>
                      <strong>{displayStudentName(row) || 'Name unavailable'}</strong>
                      <span>{row.register_no || 'Registration no. unavailable'} · {row.branch || 'Branch unavailable'}</span>
                    </div>
                    <b>Congratulations!</b>
                  </article>
                ))}
              </div>
            ) : (
              <p className="celebration-empty">No placed students in the current dataset yet.</p>
            )}
          </section>}

          {authUser.role === 'faculty' && <section className="panel records-panel" id="students">
            <div className="panel-heading records-heading">
              <div>
                <p className="section-kicker">STUDENT DIRECTORY</p>
                <h2>Student placement records</h2>
                <p className="panel-subtitle">Name and registration number appear when included in the CSV</p>
              </div>
              <span className="record-count">{formatNumber(rows.length)} records</span>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Student</th><th>Registration no.</th><th>Branch</th><th>CGPA</th><th>Internships</th><th>Offer letters</th><th>Placement status</th><th>Salary</th></tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const isPlaced = String(row.placement_status || '').toLowerCase() === 'placed';
                    return (
                      <tr key={row.id}>
                        <td><span className="student-avatar" aria-hidden="true">{(displayStudentName(row) || 'S').trim().charAt(0).toUpperCase()}</span><span className="student-name">{displayStudentName(row) || 'Name unavailable'}</span></td>
                        <td>{row.register_no || '—'}</td>
                        <td>{row.branch || 'Unspecified'}</td>
                        <td>{row.cgpa ?? '—'}</td>
                        <td>{row.internships ?? '—'}</td>
                        <td><span className="offer-count">{row.offer_letters == null ? 'Not provided' : `${formatNumber(row.offer_letters)} offer${Number(row.offer_letters) === 1 ? '' : 's'}`}</span></td>
                        <td><span className={`placement-badge ${isPlaced ? 'is-placed' : 'is-unplaced'}`}><i />{row.placement_status || '—'}</span></td>
                        <td>{row.salary == null ? '—' : formatNumber(row.salary)}</td>
                      </tr>
                    );
                  })}
                  {!rows.length && (
                    <tr className="empty-row"><td className="empty-table" colSpan="8">
                      {isRefreshing ? 'Loading student records…' : 'No student records available yet.'}
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>}
          <footer className="page-footer"><span>Campus Placement Analytics System · Local demo only</span><span>{authUser.role === 'faculty' ? 'Placement insights for better outcomes' : 'Your placement journey matters'}</span></footer>
        </div>
      </main>
    </div>
  );
}
