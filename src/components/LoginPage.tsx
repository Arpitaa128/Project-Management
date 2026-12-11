import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  AlertCircle,
  Check,
  CheckCircle2,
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

const GEAR_TEETH_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

const InfinityDevOpsGraphic: React.FC = () => {
  const devLoopPath =
    'M 200 128 C 176 86, 152 74, 124 74 C 89 74, 66 98, 66 128 C 66 158, 89 182, 124 182 C 152 182, 176 170, 200 128 Z';
  const opsLoopPath =
    'M 200 128 C 224 86, 248 74, 276 74 C 311 74, 334 98, 334 128 C 334 158, 311 182, 276 182 C 248 182, 224 170, 200 128 Z';

  return (
    <div className="relative w-full max-w-[400px] mx-auto pt-1 pb-1">
      {/* Ambient radial halo behind infinity loop */}
      <div
        className="absolute inset-x-4 top-6 bottom-4 rounded-full bg-[radial-gradient(circle_at_33%_50%,rgba(14,165,233,0.28),transparent_55%),radial-gradient(circle_at_67%_50%,rgba(239,25,41,0.22),transparent_55%)] blur-xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Orbital ring + 4 DevOps lifecycle icon tiles + Infinity Loop */}
      <div className="relative w-full aspect-[400/245] flex items-center justify-center">
        <svg
          viewBox="0 0 400 245"
          className="w-full h-full relative z-10 drop-shadow-[0_14px_26px_rgba(0,8,30,0.5)]"
          role="img"
          aria-label="DevOps continuous lifecycle infinity graphic"
        >
          <defs>
            <linearGradient id="orbitStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0ea5e9" />
              <stop offset="50%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>

            <linearGradient id="devLoopGrad" x1="0%" y1="45%" x2="100%" y2="55%">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="38%" stopColor="#00a6ff" />
              <stop offset="78%" stopColor="#0066ff" />
              <stop offset="100%" stopColor="#0038d1" />
            </linearGradient>

            <linearGradient id="opsLoopGrad" x1="0%" y1="35%" x2="100%" y2="75%">
              <stop offset="0%" stopColor="#ff3b47" />
              <stop offset="48%" stopColor="#ef1923" />
              <stop offset="100%" stopColor="#b8000e" />
            </linearGradient>

            <mask id="devRibbonMask">
              <path
                d={devLoopPath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="29"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </mask>

            <mask id="opsRibbonMask">
              <path
                d={opsLoopPath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="29"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </mask>
          </defs>

          {/* Subtle vertical stem connectors from top tiles to infinity loop */}
          <line x1="104" y1="62" x2="104" y2="78" stroke="#1d4ed8" strokeWidth="1.5" opacity="0.65" />
          <line x1="296" y1="62" x2="296" y2="78" stroke="#6d28d9" strokeWidth="1.5" opacity="0.65" />

          {/* Dotted orbital ellipse passing behind the 4 corner icon tiles */}
          <ellipse
            cx="200"
            cy="128"
            rx="170"
            ry="96"
            fill="none"
            stroke="url(#orbitStroke)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="2 7.5"
            opacity="0.9"
          />

          {/* Orbital milestone nodes matching mockup */}
          <circle cx="155" cy="36" r="3" fill="#0ea5e9" />
          <circle cx="245" cy="36" r="3" fill="#0284c7" />
          <circle cx="30" cy="128" r="3.2" fill="#0ea5e9" />
          <circle cx="370" cy="128" r="3.2" fill="#7c3aed" />
          <circle cx="112" cy="210" r="3" fill="#0284c7" />
          <circle cx="200" cy="224" r="3.2" fill="#2563eb" />
          <circle cx="288" cy="210" r="3" fill="#7c3aed" />

          {/* Left Loop (Dev - Cyan to Royal Blue) with sculpted ribbon facets */}
          <g mask="url(#devRibbonMask)">
            <path
              d={devLoopPath}
              fill="none"
              stroke="url(#devLoopGrad)"
              strokeWidth="29"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Top-left bright cyan glossy crescent */}
            <path
              d="M 52 128 C 52 84, 88 60, 134 62 L 154 78 L 136 96 C 110 92, 84 106, 84 128 Z"
              fill="#5be5ff"
              opacity="0.38"
            />
            {/* Top-right chevron facet inside Dev ribbon */}
            <polygon points="132,58 158,76 138,94 124,90 140,76 122,62" fill="#7cebff" opacity="0.55" />
            {/* Bottom-left glossy cyan sweep */}
            <path
              d="M 54 126 C 54 166, 90 194, 138 190 L 124 166 C 98 168, 80 150, 80 126 Z"
              fill="#38bdf8"
              opacity="0.34"
            />
            {/* Bottom-center blue chevron facet flowing toward crossover */}
            <polygon points="104,164 128,179 108,196 122,197 144,180 118,162" fill="#38d4ff" opacity="0.52" />
            {/* Deep blue shading near crossover */}
            <path
              d="M 164 90 L 204 128 L 166 168 L 182 174 L 218 128 L 180 82 Z"
              fill="#002699"
              opacity="0.32"
            />
          </g>

          {/* Right Loop (Ops - Vibrant Red to Deep Crimson) with sculpted ribbon facets */}
          <g mask="url(#opsRibbonMask)">
            <path
              d={opsLoopPath}
              fill="none"
              stroke="url(#opsLoopGrad)"
              strokeWidth="29"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Top-right bright red glossy sweep */}
            <path
              d="M 244 64 C 296 60, 348 86, 348 128 L 316 128 C 316 102, 292 88, 258 92 Z"
              fill="#ff5c66"
              opacity="0.38"
            />
            {/* Top-right chevron facet inside Ops ribbon */}
            <polygon points="278,58 304,76 282,94 270,90 288,76 266,62" fill="#ff7079" opacity="0.45" />
            {/* Bottom-right crimson fold & chevron flowing into center */}
            <polygon points="296,162 272,179 294,196 280,197 258,180 284,162" fill="#ff4d58" opacity="0.32" />
            {/* Deep crimson shadow at outer-bottom */}
            <path
              d="M 346 126 C 346 168, 304 196, 256 188 L 268 164 C 296 168, 318 150, 318 126 Z"
              fill="#8f000b"
              opacity="0.34"
            />
          </g>

          {/* Dark navy circular recess behind the central 8-tooth gear */}
          <circle cx="200" cy="128" r="24" fill="#071223" />

          {/* Center White 8-Tooth Gear */}
          <g transform="translate(200, 128)">
            {GEAR_TEETH_ANGLES.map((deg) => (
              <rect
                key={deg}
                x="-4.4"
                y="-22.5"
                width="8.8"
                height="9"
                rx="1.6"
                fill="#ffffff"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="16.5" fill="#ffffff" />
            <circle cx="0" cy="0" r="10.2" fill="#071223" />
            <circle cx="0" cy="0" r="7.5" fill="none" stroke="#ffffff" strokeWidth="2.4" />
          </g>

          {/* Crisp Bold Labels inside Loops */}
          <text
            x="122"
            y="137"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="27"
            fontWeight="700"
            letterSpacing="-0.5"
          >
            Dev
          </text>
          <text
            x="278"
            y="137"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="27"
            fontWeight="700"
            letterSpacing="-0.5"
          >
            Ops
          </text>
        </svg>

        {/* Top-left tile: Code </> */}
        <div
          className="absolute left-[26%] top-[17%] -translate-x-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-[14px] bg-gradient-to-b from-[#1e88ff] to-[#0052d4] border border-white/15 shadow-[0_12px_24px_rgba(0,82,212,0.52),0_4px_10px_rgba(0,6,24,0.65)] flex items-center justify-center text-white"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="8 7 3 12 8 17" />
            <polyline points="16 7 21 12 16 17" />
            <line x1="14" y1="5" x2="10" y2="19" />
          </svg>
        </div>

        {/* Top-right tile: 4-Node Connected Architecture Frame */}
        <div
          className="absolute left-[74%] top-[17%] -translate-x-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-[14px] bg-gradient-to-b from-[#8c5eff] to-[#5a24e6] border border-white/15 shadow-[0_12px_24px_rgba(90,36,230,0.52),0_4px_10px_rgba(0,6,24,0.65)] flex items-center justify-center text-white"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="8.2" y1="6.5" x2="15.8" y2="6.5" />
            <line x1="8.2" y1="17.5" x2="15.8" y2="17.5" />
            <line x1="6.5" y1="8.2" x2="6.5" y2="15.8" />
            <line x1="17.5" y1="8.2" x2="17.5" y2="15.8" />
            <circle cx="6.5" cy="6.5" r="2.2" />
            <circle cx="17.5" cy="6.5" r="2.2" />
            <circle cx="6.5" cy="17.5" r="2.2" />
            <circle cx="17.5" cy="17.5" r="2.2" />
          </svg>
        </div>

        {/* Bottom-left tile: Outlined Cloud Upload */}
        <div
          className="absolute left-[12%] top-[72%] -translate-x-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-[14px] bg-gradient-to-b from-[#17b2ff] to-[#0066e6] border border-white/15 shadow-[0_12px_24px_rgba(0,102,230,0.52),0_4px_10px_rgba(0,6,24,0.65)] flex items-center justify-center text-white"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 18a4.5 4.5 0 0 1-.5-8.97A5.5 5.5 0 0 1 17.2 8.2 4 4 0 0 1 18 16.1" />
            <path d="M12 19V11.5" strokeWidth="2.4" />
            <path d="M9.2 14.2L12 11.2l2.8 3" strokeWidth="2.4" />
          </svg>
        </div>

        {/* Bottom-right tile: Ascending Bar Chart with Trend Arrow */}
        <div
          className="absolute left-[88%] top-[72%] -translate-x-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-[14px] bg-gradient-to-b from-[#743cf8] to-[#4a12c7] border border-white/15 shadow-[0_12px_24px_rgba(74,18,199,0.52),0_4px_10px_rgba(0,6,24,0.65)] flex items-center justify-center text-white"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="w-6 h-6">
            <rect x="4.5" y="15.5" width="3.6" height="4.5" rx="0.6" fill="currentColor" />
            <rect x="10.2" y="12.5" width="3.6" height="7.5" rx="0.6" fill="currentColor" />
            <rect x="15.9" y="9" width="3.6" height="11" rx="0.6" fill="currentColor" />
            <path
              d="M4.5 11.5L10 7.5L13.2 9.5L19 4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points="15.5 4.5 19 4.5 19 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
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
    <div className="min-h-screen w-full bg-[#071223] flex items-center justify-center px-4 py-6 sm:px-6 lg:px-10 relative overflow-hidden">
      {/* Subtle deep-navy wave ribbons and ambient accents on #071223 backdrop */}
      <div
        className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full bg-[#0ea5e9]/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-36 -right-28 w-[520px] h-[520px] rounded-full bg-[#d90429]/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M-120,180 C280,60 640,260 1560,60 L1560,0 L-120,0 Z"
          fill="#0d1d38"
          opacity="0.65"
        />
        <path
          d="M-100,820 C340,700 940,890 1560,690 L1560,920 L-100,920 Z"
          fill="#0b1a33"
          opacity="0.7"
        />
      </svg>

      {/* Main Two-Column Portal Card */}
      <div className="w-full max-w-[1040px] bg-white rounded-[20px] shadow-[0_28px_75px_-12px_rgba(0,0,0,0.75)] border border-white/15 overflow-hidden relative z-10 grid grid-cols-1 lg:grid-cols-[48.5%_51.5%]">
        {/* Left Branded Visual Column */}
        <div className="relative bg-[#071223] text-white px-7 pt-9 pb-14 sm:px-10 sm:pt-11 sm:pb-16 flex flex-col items-center justify-between overflow-hidden min-h-[430px] lg:min-h-[580px]">
          {/* Subtle top-left & center ambient glows */}
          <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#0ea5e9]/10 blur-3xl pointer-events-none" />
          <div className="absolute top-1/3 right-0 w-64 h-64 rounded-full bg-[#ef233c]/8 blur-3xl pointer-events-none" />

          {/* Main center stack: Infinity diagram + Portal title + Lifecycle stages */}
          <div className="w-full flex flex-col items-center justify-center my-auto relative z-10">
            <InfinityDevOpsGraphic />

            <div className="mt-4 text-center space-y-3">
              <h1 className="text-[24px] sm:text-[27px] font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
                DevOps Management Portal
              </h1>

              {/* Two-tone horizontal divider */}
              <div className="mx-auto flex items-center w-24 h-[4px] rounded-full overflow-hidden">
                <span className="w-1/2 h-full bg-[#3b82f6]" />
                <span className="w-1/2 h-full bg-[#ff1e2d]" />
              </div>

              {/* Lifecycle stages row */}
              <div className="pt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[13.5px] sm:text-[14.5px] font-medium text-slate-100/95">
                <span>Plan</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff1e2d]" aria-hidden="true" />
                <span>Develop</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff1e2d]" aria-hidden="true" />
                <span>Build</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff1e2d]" aria-hidden="true" />
                <span>Deploy</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff1e2d]" aria-hidden="true" />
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
