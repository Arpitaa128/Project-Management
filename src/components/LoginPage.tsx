import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChartLine,
  faCloudArrowUp,
  faDiagramProject,
  faGear
} from '@fortawesome/free-solid-svg-icons';
import { useApp } from '../context/AppContext';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Info,
  Lock,
  LogIn,
  Mail,
  User,
  UserPlus,
  X
} from 'lucide-react';

const OUTER_LOGO_ARCS = [
  { deg: 61, r: 1.7 },
  { deg: 78, r: 2.2 },
  { deg: 95, r: 2.7 },
  { deg: 112, r: 3.1 },
  { deg: 129, r: 3.4 },
  { deg: 146, r: 3.6 },
  { deg: 163, r: 3.7 },
  { deg: 180, r: 3.8 },
  { deg: 197, r: 3.7 },
  { deg: 214, r: 3.6 },
  { deg: 231, r: 3.4 },
  { deg: 248, r: 3.1 },
  { deg: 265, r: 2.7 },
  { deg: 282, r: 2.2 },
  { deg: 299, r: 1.7 }
];

const MIDDLE_LOGO_ARCS = [
  { deg: 80, r: 1.6 },
  { deg: 100, r: 2.1 },
  { deg: 120, r: 2.6 },
  { deg: 140, r: 2.9 },
  { deg: 160, r: 3.1 },
  { deg: 180, r: 3.2 },
  { deg: 200, r: 3.1 },
  { deg: 220, r: 2.9 },
  { deg: 240, r: 2.6 },
  { deg: 260, r: 2.1 },
  { deg: 280, r: 1.6 }
];

const INNER_LOGO_ARCS = [
  { deg: 105, r: 1.5 },
  { deg: 126, r: 1.9 },
  { deg: 148, r: 2.2 },
  { deg: 169, r: 2.4 },
  { deg: 191, r: 2.4 },
  { deg: 212, r: 2.2 },
  { deg: 234, r: 1.9 },
  { deg: 255, r: 1.5 }
];

const KanDevOpsLogo: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative inline-flex items-center justify-center py-1 px-4">
        {/* Concentric round dotted C-swirl motif framing the left side of KAN */}
        <svg
          viewBox="0 0 110 110"
          className="w-[96px] h-[96px] -mr-10 shrink-0"
          aria-hidden="true"
        >
          {OUTER_LOGO_ARCS.map(({ deg, r }) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 55 + Math.cos(rad) * 47;
            const cy = 55 + Math.sin(rad) * 47;
            return <circle key={`outer-${deg}`} cx={cx} cy={cy} r={r} fill="#d90429" />;
          })}
          {MIDDLE_LOGO_ARCS.map(({ deg, r }) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 55 + Math.cos(rad) * 37;
            const cy = 55 + Math.sin(rad) * 37;
            return <circle key={`mid-${deg}`} cx={cx} cy={cy} r={r} fill="#002266" />;
          })}
          {INNER_LOGO_ARCS.map(({ deg, r }, idx) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 55 + Math.cos(rad) * 28;
            const cy = 55 + Math.sin(rad) * 28;
            return (
              <circle
                key={`inner-${deg}`}
                cx={cx}
                cy={cy}
                r={r}
                fill={idx >= 2 && idx <= 5 ? '#d90429' : '#002266'}
              />
            );
          })}
        </svg>

        <div className="flex flex-col items-center relative z-10">
          <div className="flex items-baseline gap-2 leading-none select-none">
            <span className="text-[31px] sm:text-[34px] font-extrabold tracking-tight text-[#002266]">
              KAN
            </span>
            <span className="text-[31px] sm:text-[34px] font-extrabold tracking-tight text-[#d90429]">
              DevOps
            </span>
          </div>
          <div className="mt-2.5 flex items-center w-28 h-[3px] rounded-full overflow-hidden">
            <span className="w-1/2 h-full bg-[#002266]" />
            <span className="w-1/2 h-full bg-[#d90429]" />
          </div>
        </div>
      </div>
    </div>
  );
};

const InfinityDevOpsGraphic: React.FC = () => {
  return (
    <div className="relative w-full max-w-[400px] mx-auto pt-3 pb-2">
      {/* Ambient radial halo behind infinity loop */}
      <div
        className="absolute inset-x-4 top-6 bottom-4 rounded-full bg-[radial-gradient(circle_at_35%_50%,rgba(14,165,233,0.24),transparent_55%),radial-gradient(circle_at_68%_50%,rgba(239,25,41,0.2),transparent_55%)] blur-xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Orbital ring + 4 DevOps lifecycle icon tiles */}
      <div className="relative flex items-center justify-center py-11">
        {/* Dotted orbital ellipse visible on top, bottom, and both opposite left/right sides */}
        <svg
          viewBox="0 0 400 230"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="orbitStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#60a5fa" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          <ellipse
            cx="200"
            cy="115"
            rx="184"
            ry="90"
            fill="none"
            stroke="url(#orbitStroke)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="1.5 6.5"
            opacity="0.88"
          />
          {/* Symmetric accent orbital nodes on top, bottom, and opposite left/right sides */}
          <circle cx="200" cy="25" r="3" fill="#38bdf8" />
          <circle cx="200" cy="205" r="3" fill="#60a5fa" />
          <circle cx="16" cy="115" r="3.2" fill="#38bdf8" />
          <circle cx="384" cy="115" r="3.2" fill="#a855f7" />
          <circle cx="41" cy="70" r="2.4" fill="#38bdf8" />
          <circle cx="41" cy="160" r="2.4" fill="#38bdf8" />
          <circle cx="359" cy="70" r="2.4" fill="#a855f7" />
          <circle cx="359" cy="160" r="2.4" fill="#a855f7" />
        </svg>

        {/* Top-left tile: Code </> */}
        <div className="absolute top-0 left-[22%] -translate-x-1/2 w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0ea5e9] via-[#0284c7] to-[#1d4ed8] shadow-[0_14px_28px_rgba(2,132,199,0.5),0_6px_14px_rgba(0,6,24,0.68)] flex items-center justify-center text-white">
          <Code2 className="w-6 h-6 stroke-[2.2]" />
        </div>

        {/* Top-right tile: Build / Pipeline Node Graph */}
        <div className="absolute top-0 right-[22%] translate-x-1/2 w-12 h-12 rounded-2xl bg-gradient-to-br from-[#8b5cf6] via-[#7c3aed] to-[#4f46e5] shadow-[0_14px_28px_rgba(124,58,237,0.5),0_6px_14px_rgba(0,6,24,0.68)] flex items-center justify-center text-white">
          <FontAwesomeIcon icon={faDiagramProject} className="w-6 h-6 text-[22px]" />
        </div>

        {/* Bottom-left tile: Cloud Deploy */}
        <div className="absolute bottom-0 left-[13%] -translate-x-1/2 w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0ea5e9] via-[#0284c7] to-[#2563eb] shadow-[0_14px_28px_rgba(2,132,199,0.5),0_6px_14px_rgba(0,6,24,0.68)] flex items-center justify-center text-white">
          <FontAwesomeIcon icon={faCloudArrowUp} className="w-6 h-6 text-[22px]" />
        </div>

        {/* Bottom-right tile: Monitor Analytics */}
        <div className="absolute bottom-0 right-[13%] translate-x-1/2 w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7c3aed] via-[#6d28d9] to-[#4338ca] shadow-[0_14px_28px_rgba(124,58,237,0.5),0_6px_14px_rgba(0,6,24,0.68)] flex items-center justify-center text-white">
          <FontAwesomeIcon icon={faChartLine} className="w-6 h-6 text-[22px]" />
        </div>

        {/* Center DevOps Infinity Loop SVG (Pure Blue & Pure Red with Sculpted Flow Arrows) */}
        <svg
          viewBox="0 0 340 160"
          className="w-[280px] sm:w-[310px] h-auto relative z-10 drop-shadow-[0_16px_28px_rgba(0,8,30,0.55)]"
          role="img"
          aria-label="DevOps continuous lifecycle infinity graphic"
        >
          <defs>
            <linearGradient id="devLoopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0ea5e9" />
              <stop offset="48%" stopColor="#0066ff" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
            <linearGradient id="devInnerRibbon" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
              <stop offset="55%" stopColor="#0284c7" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="devArrowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#0ea5e9" />
            </linearGradient>

            <linearGradient id="opsLoopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff2438" />
              <stop offset="52%" stopColor="#dc0f1f" />
              <stop offset="100%" stopColor="#880410" />
            </linearGradient>
            <linearGradient id="opsInnerRibbon" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff5c6a" stopOpacity="0.42" />
              <stop offset="55%" stopColor="#ef1929" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#990412" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="opsArrowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ff6b78" />
              <stop offset="100%" stopColor="#ef1929" />
            </linearGradient>
          </defs>

          {/* Left Loop (Dev - Pure Blue) */}
          <path
            d="M 170 80 C 138 28 112 18 78 18 C 40 18 16 46 16 80 C 16 114 40 142 78 142 C 112 142 138 132 170 80 Z"
            fill="none"
            stroke="url(#devLoopGrad)"
            strokeWidth="27"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Sculpted inner blue sheen on Dev loop */}
          <path
            d="M 142 36 C 120 20 98 18 78 18 C 40 18 16 46 16 80 C 16 108 32 130 58 139"
            fill="none"
            stroke="url(#devInnerRibbon)"
            strokeWidth="15"
            strokeLinecap="round"
          />

          {/* Right Loop (Ops - Pure Red) */}
          <path
            d="M 170 80 C 202 28 228 18 262 18 C 300 18 324 46 324 80 C 324 114 300 142 262 142 C 228 142 202 132 170 80 Z"
            fill="none"
            stroke="url(#opsLoopGrad)"
            strokeWidth="27"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Sculpted inner crimson sheen on Ops loop */}
          <path
            d="M 198 36 C 220 20 242 18 262 18 C 300 18 324 46 324 80 C 324 108 308 130 282 139"
            fill="none"
            stroke="url(#opsInnerRibbon)"
            strokeWidth="15"
            strokeLinecap="round"
          />

          {/* Sleek Kinetic Ribbon Chevrons & Arrows (Pure Blue & Pure Red) */}
          <g aria-hidden="true">
            {/* Dev top arc arrow (flowing left) + subtle trailing chevron */}
            <path
              d="M 101 10 L 89 18 L 101 26 L 94 26 L 82 18 L 94 10 Z"
              fill="#38bdf8"
              opacity="0.45"
            />
            <path
              d="M 86 8.5 L 62 18 L 86 27.5 L 78 18 Z"
              fill="url(#devArrowGrad)"
            />

            {/* Dev bottom arc arrow (flowing right toward center) + subtle trailing chevron */}
            <path
              d="M 55 134 L 67 142 L 55 150 L 62 150 L 74 142 L 62 134 Z"
              fill="#38bdf8"
              opacity="0.45"
            />
            <path
              d="M 70 132.5 L 94 142 L 70 151.5 L 78 142 Z"
              fill="url(#devArrowGrad)"
            />

            {/* Ops top arc arrow (flowing right) + subtle trailing chevron */}
            <path
              d="M 239 10 L 251 18 L 239 26 L 246 26 L 258 18 L 246 10 Z"
              fill="#ff4d5a"
              opacity="0.45"
            />
            <path
              d="M 254 8.5 L 278 18 L 254 27.5 L 262 18 Z"
              fill="url(#opsArrowGrad)"
            />

            {/* Ops bottom arc arrow (flowing left toward center) + subtle trailing chevron */}
            <path
              d="M 285 134 L 273 142 L 285 150 L 278 150 L 266 142 L 278 134 Z"
              fill="#ff4d5a"
              opacity="0.45"
            />
            <path
              d="M 270 132.5 L 246 142 L 270 151.5 L 262 142 Z"
              fill="url(#opsArrowGrad)"
            />
          </g>

          {/* Center crossover hub behind Font Awesome gear */}
          <g transform="translate(170, 80)">
            <circle cx="0" cy="0" r="25" fill="#00194d" opacity="0.88" />
          </g>

          {/* Labels inside loops */}
          <text
            x="78"
            y="88"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="24"
            fontWeight="700"
            letterSpacing="-0.5"
          >
            Dev
          </text>
          <text
            x="262"
            y="88"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="24"
            fontWeight="700"
            letterSpacing="-0.5"
          >
            Ops
          </text>
        </svg>

        {/* Center crossover Font Awesome gear icon */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <FontAwesomeIcon
            icon={faGear}
            className="w-11 h-11 text-[44px] text-white drop-shadow-[0_3px_8px_rgba(0,18,59,0.65)]"
          />
        </div>
      </div>
    </div>
  );
};

export const LoginPage: React.FC = () => {
  const { login, register, sessionExpiredMessage, clearSessionExpiredMessage } = useApp();
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin');

  // Sign in state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberSession, setRememberSession] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Sign up state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionExpiredMessage();
    setShowForgotHelp(false);
    setIsLoading(true);

    try {
      const result = await login(email, password, rememberSession);
      if (!result.success) {
        setError(result.error || 'Authentication failed. Please check your credentials.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionExpiredMessage();
    setShowForgotHelp(false);

    if (!regName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await register({
        name: regName,
        email: regEmail,
        password: regPassword,
        role: 'EMPLOYEE',
        title: 'Team Member',
        department: 'Engineering'
      });

      if (!result.success) {
        setError(result.error || 'Registration failed.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#e7effb] via-[#f4f8ff] to-[#dfeaf9] flex items-center justify-center px-4 py-6 sm:px-6 lg:px-10 relative overflow-hidden">
      {/* Subtle sweeping background wave ribbons matching mockup backdrop */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
        aria-hidden="true"
      >
        <path
          d="M-120,180 C280,60 640,260 1560,60 L1560,0 L-120,0 Z"
          fill="#d9e7fb"
          opacity="0.55"
        />
        <path
          d="M-100,820 C340,700 940,890 1560,690 L1560,920 L-100,920 Z"
          fill="#d7e6fb"
          opacity="0.65"
        />
      </svg>

      {/* Main Two-Column Portal Card */}
      <div className="w-full max-w-[1040px] bg-white rounded-[20px] shadow-[0_24px_65px_-14px_rgba(12,35,84,0.22)] border border-white/80 overflow-hidden relative z-10 grid grid-cols-1 lg:grid-cols-[48.5%_51.5%]">
        {/* Left Branded Visual Column */}
        <div className="relative bg-gradient-to-b from-[#00348d] via-[#00215e] to-[#00123b] text-white px-7 pt-9 pb-14 sm:px-10 sm:pt-11 sm:pb-16 flex flex-col items-center justify-between overflow-hidden min-h-[430px] lg:min-h-[580px]">
          {/* Subtle top-left & center ambient glows */}
          <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#0ea5e9]/16 blur-3xl pointer-events-none" />
          <div className="absolute top-1/3 right-0 w-64 h-64 rounded-full bg-[#ef233c]/12 blur-3xl pointer-events-none" />

          {/* Main center stack: Infinity diagram + Portal title + Lifecycle stages */}
          <div className="w-full flex flex-col items-center justify-center my-auto relative z-10">
            <InfinityDevOpsGraphic />

            <div className="mt-5 text-center space-y-3">
              <h1 className="text-[24px] sm:text-[27px] font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
                DevOps Management Portal
              </h1>

              {/* Two-tone horizontal divider */}
              <div className="mx-auto flex items-center w-20 h-[3.5px] rounded-full overflow-hidden">
                <span className="w-1/2 h-full bg-[#2563eb]" />
                <span className="w-1/2 h-full bg-[#ef233c]" />
              </div>

              {/* Lifecycle stages row */}
              <div className="pt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[13.5px] sm:text-[14.5px] font-medium text-slate-100/95">
                <span>Plan</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#ef233c]" aria-hidden="true" />
                <span>Develop</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#ef233c]" aria-hidden="true" />
                <span>Build</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#ef233c]" aria-hidden="true" />
                <span>Deploy</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#ef233c]" aria-hidden="true" />
                <span>Monitor</span>
              </div>
            </div>
          </div>

          {/* Bottom red-to-blue dotted particle wave mesh */}
          <svg
            viewBox="0 0 520 110"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 w-full h-24 sm:h-28 pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="waveRedBlue" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ff1f3d" stopOpacity="0.98" />
                <stop offset="32%" stopColor="#d90429" stopOpacity="0.78" />
                <stop offset="65%" stopColor="#3b82f6" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#0055ff" stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id="waveGlowFill" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#dc0f1f" stopOpacity="0.52" />
                <stop offset="45%" stopColor="#4f46e5" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.48" />
              </linearGradient>
            </defs>
            <path
              d="M0,58 C95,18 190,92 300,56 C390,26 455,34 520,58 L520,110 L0,110 Z"
              fill="url(#waveGlowFill)"
            />
            {[0, 2.6, 5.2, 7.8, 10.4, 13, 15.6, 18.2, 20.8].map((offset, idx) => (
              <path
                key={offset}
                d={`M0,${58 + offset * 1.35} C105,${14 + offset * 2.05} 195,${96 - offset * 0.85} 310,${54 + offset * 1.15} C400,${22 + offset * 1.75} 465,${38 + offset} 520,${58 + offset}`}
                fill="none"
                stroke="url(#waveRedBlue)"
                strokeWidth="1.4"
                strokeDasharray="1.8 3.6"
                opacity={0.96 - idx * 0.08}
              />
            ))}
          </svg>
        </div>

        {/* Right Form Column */}
        <div className="bg-white px-7 py-8 sm:px-12 sm:py-10 flex flex-col justify-center">
          <div className="w-full max-w-[420px] mx-auto space-y-6">
            {/* KAN DevOps Brand Header */}
            <KanDevOpsLogo />

            {/* Segmented Mode Tabs */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('signin');
                  setError(null);
                  setShowForgotHelp(false);
                }}
                className={`h-11 px-3 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-2 transition whitespace-nowrap ${
                  activeTab === 'signin'
                    ? 'bg-[#fff1f2] text-[#0b5ed7] border border-rose-200 border-b-2 border-b-[#d90429] shadow-[0_1px_2px_rgba(217,4,41,0.06)]'
                    : 'bg-[#f1f5f9] text-slate-900 border border-transparent hover:bg-slate-200/75'
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span>Sign In to Account</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('signup');
                  setError(null);
                  setShowForgotHelp(false);
                }}
                className={`h-11 px-3 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-2 transition whitespace-nowrap ${
                  activeTab === 'signup'
                    ? 'bg-[#fff1f2] text-[#0b5ed7] border border-rose-200 border-b-2 border-b-[#d90429] shadow-[0_1px_2px_rgba(217,4,41,0.06)]'
                    : 'bg-[#f1f5f9] text-slate-900 border border-transparent hover:bg-slate-200/75'
                }`}
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>Create New Account</span>
              </button>
            </div>

            {/* Session Expired Notice Banner */}
            {sessionExpiredMessage && !error && (
              <div
                role="alert"
                className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg flex items-start justify-between gap-2.5"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <span className="leading-snug font-medium">{sessionExpiredMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={clearSessionExpiredMessage}
                  aria-label="Dismiss session expired notice"
                  className="text-amber-600 hover:text-amber-800 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Error Alert Banner */}
            {error && (
              <div
                role="alert"
                className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span className="leading-snug">{error}</span>
              </div>
            )}

            {/* Password Recovery Guidance Banner */}
            {showForgotHelp && (
              <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 text-xs rounded-lg flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 text-blue-600 mt-0.5" />
                  <span className="leading-snug">
                    Please contact your KAN DevOps Administrator to reset your workspace password.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowForgotHelp(false)}
                  aria-label="Dismiss password help"
                  className="text-blue-500 hover:text-blue-700 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Sign In Form */}
            {activeTab === 'signin' && (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-[13px] font-semibold text-slate-900 mb-1.5"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-[17px] h-[17px] text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email address"
                      className="w-full h-11 pl-10 pr-3.5 bg-[#f8fafc] border border-slate-200 rounded-lg text-[14px] text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:border-[#0b5ed7] focus:ring-2 focus:ring-[#0b5ed7]/15 transition"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-[13px] font-semibold text-slate-900"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowForgotHelp((prev) => !prev)}
                      className="text-[12.5px] font-semibold text-[#0b5ed7] hover:text-blue-800 hover:underline transition"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-[17px] h-[17px] text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-11 pl-10 pr-10 bg-[#f8fafc] border border-slate-200 rounded-lg text-[14px] text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:border-[#0b5ed7] focus:ring-2 focus:ring-[#0b5ed7]/15 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-slate-900 transition"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[17px] h-[17px]" />
                      ) : (
                        <Eye className="w-[17px] h-[17px]" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-0.5">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <span className="relative inline-flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={rememberSession}
                        onChange={(e) => setRememberSession(e.target.checked)}
                        className="peer sr-only"
                      />
                      <span className="w-[18px] h-[18px] rounded-[4px] border border-slate-300 bg-white peer-checked:bg-[#1155cc] peer-checked:border-[#1155cc] peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500/40 flex items-center justify-center transition">
                        {rememberSession && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                      </span>
                    </span>
                    <span className="text-[13px] font-medium text-slate-900">Remember Me</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 px-5 bg-gradient-to-b from-[#d90f1f] to-[#b50414] hover:from-[#e31424] hover:to-[#9f0311] active:scale-[0.995] text-white font-bold rounded-lg text-[15px] shadow-[0_6px_18px_rgba(201,10,27,0.28)] transition disabled:opacity-60 flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <LogIn className="w-[18px] h-[18px] shrink-0" />
                  <span>{isLoading ? 'Verifying Credentials...' : 'Sign In to KAN DevOps'}</span>
                </button>
              </form>
            )}

            {/* Create New Account Form */}
            {activeTab === 'signup' && (
              <form onSubmit={handleSignUp} className="space-y-4">
                <div>
                  <label
                    htmlFor="register-name"
                    className="block text-[13px] font-semibold text-slate-900 mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-[17px] h-[17px] text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="register-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g. Vikram Sharma"
                      className="w-full h-11 pl-10 pr-3.5 bg-[#f8fafc] border border-slate-200 rounded-lg text-[14px] text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:border-[#0b5ed7] focus:ring-2 focus:ring-[#0b5ed7]/15 transition"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="register-email"
                    className="block text-[13px] font-semibold text-slate-900 mb-1.5"
                  >
                    Corporate Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-[17px] h-[17px] text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="register-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="name@kaninfos.com"
                      className="w-full h-11 pl-10 pr-3.5 bg-[#f8fafc] border border-slate-200 rounded-lg text-[14px] text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:border-[#0b5ed7] focus:ring-2 focus:ring-[#0b5ed7]/15 transition"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="register-password"
                    className="block text-[13px] font-semibold text-slate-900 mb-1.5"
                  >
                    Password (minimum 6 characters)
                  </label>
                  <div className="relative">
                    <Lock className="w-[17px] h-[17px] text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="register-password"
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Create a secure password"
                      className="w-full h-11 pl-10 pr-10 bg-[#f8fafc] border border-slate-200 rounded-lg text-[14px] text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:border-[#0b5ed7] focus:ring-2 focus:ring-[#0b5ed7]/15 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-slate-900 transition"
                    >
                      {showRegPassword ? (
                        <EyeOff className="w-[17px] h-[17px]" />
                      ) : (
                        <Eye className="w-[17px] h-[17px]" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 px-5 bg-gradient-to-b from-[#d90f1f] to-[#b50414] hover:from-[#e31424] hover:to-[#9f0311] active:scale-[0.995] text-white font-bold rounded-lg text-[15px] shadow-[0_6px_18px_rgba(201,10,27,0.28)] transition disabled:opacity-60 flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-[18px] h-[18px] shrink-0" />
                  <span>{isLoading ? 'Creating Account...' : 'Create Account & Sign In'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
