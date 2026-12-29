import React, { useEffect, useState } from 'react';
import { ROLE_MANUALS, tr } from '../i18n';
import { Language, PlanTier, ThemeMode, User, UserRole } from '../types';
import { SafeLogLogo } from './SafeLogLogo';

interface LoginPageProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  users: User[];
  onLoginSuccess: (user: User, remember: boolean) => void;
  onFailedAttempt: (email: string) => { lockedNow: boolean };
  onGoogleLogin: () => Promise<{
    ok: boolean;
    needsOnboarding?: boolean;
    email?: string;
    name?: string;
    error?: string;
  }>;
  onGoogleRedirectLogin?: () => void;
  onGoogleRedirectSignup?: (payload: {
    name: string;
    factoryName: string;
    email: string;
    phone?: string;
    role: UserRole;
    selectedPlan: PlanTier;
    certifications?: string[];
    referralSource?: string;
    quoteNotes?: string;
  }) => void;
  canUseRedirect?: boolean;
  onFirebaseEmailLogin?: (
    email: string,
    password: string
  ) => Promise<{
    ok: boolean;
    needsOnboarding?: boolean;
    email?: string;
    name?: string;
    error?: string;
  }>;
  onCreateCloudPilot: (payload: {
    name: string;
    factoryName: string;
    email: string;
    phone?: string;
    role: UserRole;
    selectedPlan: PlanTier;
    certifications?: string[];
    referralSource?: string;
    quoteNotes?: string;
  }) => Promise<{ ok: boolean; error?: string; createdUser?: User }>;
  onEnterConfirmedWorkspace: (user: User) => void;
  onExploreDemoFromConfirm: (user: User) => void;
  rememberedEmail: string;
  authBusy: boolean;
  redirectOnboarding?: { email: string; name: string } | null;
  redirectConfirmedUser?: User | null;
  redirectError?: string;
}

const CERTIFICATION_OPTIONS = [
  'Halal (JAKIM/JHEAINS)',
  'MeSTI (KKM)',
  'HACCP',
  'GMP',
  'ISO 22000',
  'FSSC 22000',
  'SQF',
  'BRC',
  'BeSS',
  'Planning Soon',
  'Other',
] as const;

const REFERRAL_SOURCES = [
  'Threads',
  'WhatsApp',
  'Facebook',
  'Instagram',
  'TikTok',
] as const;

export const LoginPage: React.FC<LoginPageProps> = ({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  users,
  onLoginSuccess,
  onFailedAttempt,
  onGoogleLogin,
  onGoogleRedirectLogin,
  onGoogleRedirectSignup,
  canUseRedirect = false,
  onFirebaseEmailLogin,
  onCreateCloudPilot,
  onEnterConfirmedWorkspace,
  onExploreDemoFromConfirm,
  rememberedEmail,
  authBusy,
  redirectOnboarding,
  redirectConfirmedUser,
  redirectError,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [confirmedUser, setConfirmedUser] = useState<User | null>(null);

  // Sign In state (Sample / Demo workspace)
  const [username, setUsername] = useState(rememberedEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));
  const [errorMsg, setErrorMsg] = useState('');
  const [errorSource, setErrorSource] = useState<'google' | 'password' | null>(null);
  const [showMobileDemo, setShowMobileDemo] = useState(false);

  // Create Free Trial Account state (Cloud blank workspace)
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>('Starter RM150');
  const [selectedCerts, setSelectedCerts] = useState<string[]>([]);
  const [otherCertText, setOtherCertText] = useState('');
  const [referralSource, setReferralSource] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [fullName, setFullName] = useState('');
  const [nameManuallyEdited, setNameManuallyEdited] = useState(false);
  const [factoryName, setFactoryName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [signupRole, setSignupRole] = useState<UserRole>('Admin');
  const [pilotConsent, setPilotConsent] = useState(true);
  const [signupError, setSignupError] = useState('');
  const [signupErrorSource, setSignupErrorSource] = useState<'google' | 'form' | null>(null);

  const [manualRole, setManualRole] = useState<
    'admin' | 'qa' | 'prod' | 'audit' | null
  >(null);

  useEffect(() => {
    if (redirectConfirmedUser) {
      setConfirmedUser(redirectConfirmedUser);
    }
  }, [redirectConfirmedUser]);

  useEffect(() => {
    if (redirectOnboarding) {
      setAuthMode('signup');
      if (redirectOnboarding.email) {
        setSignupEmail(redirectOnboarding.email);
      }
      if (redirectOnboarding.name) {
        setFullName(redirectOnboarding.name);
        setNameManuallyEdited(true);
      }
    }
  }, [redirectOnboarding]);

  useEffect(() => {
    if (redirectError) {
      setErrorMsg(redirectError);
      setErrorSource('google');
      setSignupError(redirectError);
      setSignupErrorSource('google');
    }
  }, [redirectError]);

  const handleUseDemo = (email: string, pass: string) => {
    setConfirmedUser(null);
    setAuthMode('login');
    setUsername(email);
    setPassword(pass);
    setErrorMsg('');
    setErrorSource(null);
  };

  // Auto-fill Full Name from email prefix unless user manually edited name
  const handleSignupEmailChange = (emailVal: string) => {
    setSignupEmail(emailVal);
    if (nameManuallyEdited) return;
    const prefix = emailVal.split('@')[0] || '';
    const derived = prefix
      .replace(/[._-]+/g, ' ')
      .replace(/\d+/g, '')
      .trim()
      .replace(/\b\w/g, (char) => char.toUpperCase());
    setFullName(derived);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorSource(null);
    const trimmed = username.trim().toLowerCase();
    if (!trimmed || !password) {
      setErrorMsg(tr(lang, 'invalidCredentials'));
      setErrorSource('password');
      return;
    }

    const found = users.find(
      (u) =>
        u.email.toLowerCase() === trimmed ||
        u.name.toLowerCase() === trimmed
    );

    if (!found) {
      if (trimmed.includes('@') && onFirebaseEmailLogin) {
        const res = await onFirebaseEmailLogin(username.trim(), password);
        if (!res.ok) {
          setErrorMsg(res.error || tr(lang, 'invalidCredentials'));
          setErrorSource('password');
          return;
        }
        if (res.needsOnboarding) {
          setAuthMode('signup');
          if (res.email) setSignupEmail(res.email);
          if (res.name) {
            setFullName(res.name);
            setNameManuallyEdited(true);
          }
        }
        return;
      }
      setErrorMsg(tr(lang, 'invalidCredentials'));
      setErrorSource('password');
      return;
    }

    if (found.status === 'Locked') {
      setErrorMsg(tr(lang, 'accountLockedError'));
      setErrorSource('password');
      return;
    }

    if (found.status === 'Inactive') {
      setErrorMsg(tr(lang, 'accountInactiveError'));
      setErrorSource('password');
      return;
    }

    if (found.password !== password) {
      const res = onFailedAttempt(found.email);
      if (res.lockedNow) {
        setErrorMsg(tr(lang, 'accountLockedError'));
      } else {
        setErrorMsg(tr(lang, 'invalidCredentials'));
      }
      setErrorSource('password');
      return;
    }

    onLoginSuccess(found, rememberMe);
  };

  const handleGoogleClick = async () => {
    setErrorMsg('');
    setErrorSource(null);
    const res = await onGoogleLogin();
    if (!res.ok) {
      setErrorMsg(res.error || tr(lang, 'googleActivationFailed'));
      setErrorSource('google');
      return;
    }
    if (res.needsOnboarding) {
      setAuthMode('signup');
      if (res.email) {
        setSignupEmail(res.email);
      }
      if (res.name) {
        setFullName(res.name);
        setNameManuallyEdited(true);
      }
    }
  };

  const toggleCertification = (cert: string) => {
    setSelectedCerts((prev) =>
      prev.includes(cert) ? prev.filter((c) => c !== cert) : [...prev, cert]
    );
  };

  const getResolvedCertifications = () =>
    selectedCerts.map((c) =>
      c === 'Other' && otherCertText.trim()
        ? `Other: ${otherCertText.trim()}`
        : c
    );

  const buildQuoteWhatsappHref = () => {
    const resolvedCerts = getResolvedCertifications();
    const parts = [
      `Hi SafeLog team, I would like to request a Custom Plan quote for ${
        factoryName.trim() || 'my factory'
      }.`,
    ];
    if (fullName.trim()) parts.push(`Name: ${fullName.trim()}`);
    if (signupEmail.trim()) parts.push(`Email: ${signupEmail.trim()}`);
    if (resolvedCerts.length > 0) {
      parts.push(`Certifications: ${resolvedCerts.join(', ')}`);
    }
    if (quoteNotes.trim()) {
      parts.push(`Requirements: ${quoteNotes.trim()}`);
    }
    return `https://wa.me/601128885031?text=${encodeURIComponent(
      parts.join('\n')
    )}`;
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError('');
    setSignupErrorSource(null);
    if (!fullName.trim() || !factoryName.trim() || !signupEmail.trim()) {
      setSignupError(tr(lang, 'requiredField'));
      setSignupErrorSource('form');
      return;
    }
    if (!pilotConsent) {
      setSignupError(tr(lang, 'errPilotConsent'));
      setSignupErrorSource('form');
      return;
    }
    const res = await onCreateCloudPilot({
      name: fullName.trim(),
      factoryName: factoryName.trim(),
      email: signupEmail.trim(),
      phone: phone.trim() || undefined,
      role: signupRole,
      selectedPlan,
      certifications: getResolvedCertifications(),
      referralSource: referralSource || undefined,
      quoteNotes: selectedPlan === 'Custom' ? quoteNotes.trim() || undefined : undefined,
    });
    if (!res.ok) {
      setSignupError(res.error || tr(lang, 'googleActivationFailed'));
      setSignupErrorSource('google');
      return;
    }
    if (res.createdUser) {
      setConfirmedUser(res.createdUser);
    }
  };

  const planCards: {
    tier: PlanTier;
    title: string;
    price: string;
    desc: string;
    hasTrialBadge: boolean;
    recommended?: boolean;
    flexibleTag?: boolean;
    isQuoteAction?: boolean;
  }[] = [
    {
      tier: 'Starter RM150',
      title: 'Starter',
      price: 'RM150/mo',
      desc: tr(lang, 'planStarterDesc'),
      hasTrialBadge: true,
      recommended: true,
    },
    {
      tier: 'Standard RM300',
      title: 'Standard',
      price: 'RM300/mo',
      desc: tr(lang, 'planStandardDesc'),
      hasTrialBadge: true,
    },
    {
      tier: 'Pro RM450',
      title: 'Pro',
      price: 'RM450/mo',
      desc: tr(lang, 'planProDesc'),
      hasTrialBadge: true,
    },
    {
      tier: 'Custom',
      title: tr(lang, 'planCustomTitle'),
      price: tr(lang, 'requestQuoteLabel'),
      desc: tr(lang, 'planCustomDesc'),
      hasTrialBadge: false,
      flexibleTag: true,
      isQuoteAction: true,
    },
  ];

  const demoRows: {
    key: 'admin' | 'qa' | 'prod' | 'audit';
    label: string;
    workspace: string;
    email: string;
    pass: string;
    icon: string;
  }[] = [
    {
      key: 'admin',
      label: 'Admin',
      workspace: tr(lang, 'wsAdmin'),
      email: 'admin@safelog.test',
      pass: 'Password@123',
      icon: 'bi-shield-check',
    },
    {
      key: 'qa',
      label: 'QA/QC Manager',
      workspace: tr(lang, 'wsQa'),
      email: 'qa.demo@safelog.test',
      pass: 'Demo@1234',
      icon: 'bi-clipboard2-check',
    },
    {
      key: 'prod',
      label: 'Production Staff',
      workspace: tr(lang, 'wsProduction'),
      email: 'prod.demo@safelog.test',
      pass: 'Demo@1234',
      icon: 'bi-gear-wide-connected',
    },
    {
      key: 'audit',
      label: 'Auditor',
      workspace: tr(lang, 'wsAuditor'),
      email: 'audit.demo@safelog.test',
      pass: 'Demo@1234',
      icon: 'bi-search',
    },
  ];

  const activeManual = manualRole ? ROLE_MANUALS[lang][manualRole] : null;

  const renderDemoList = () => (
    <>
      <div className="d-flex flex-column gap-2">
        {demoRows.map((row) => (
          <div
            key={row.key}
            className="d-flex align-items-center justify-content-between p-2"
            style={{
              backgroundColor: 'var(--panel)',
              border: '1px solid var(--line)',
              borderRadius: '8px',
            }}
          >
            <div className="d-flex align-items-center gap-2 min-w-0">
              <i
                className={`bi ${row.icon}`}
                style={{ color: 'var(--blue)', fontSize: '16px' }}
              />
              <div className="min-w-0">
                <div className="d-flex align-items-center gap-1 flex-wrap">
                  <span className="fw-semibold" style={{ fontSize: '13px' }}>
                    {row.label}
                  </span>
                  <span style={{ color: 'var(--muted)', fontSize: '12px' }}>
                    · {row.workspace}
                  </span>
                </div>
                <div
                  className="mono text-truncate"
                  style={{ fontSize: '11.5px', color: 'var(--muted)' }}
                >
                  {row.email}
                </div>
              </div>
            </div>
            <div className="d-flex align-items-center gap-2 flex-shrink-0">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                style={{ padding: '4px 10px', fontSize: '12.5px' }}
                onClick={() => handleUseDemo(row.email, row.pass)}
              >
                {tr(lang, 'useBtn')}
              </button>
              <button
                type="button"
                className="btn btn-sm d-inline-flex align-items-center justify-content-center"
                style={{
                  width: '28px',
                  height: '28px',
                  padding: 0,
                  borderRadius: '50%',
                  border: '1px solid var(--input-border)',
                  color: 'var(--muted)',
                }}
                aria-label={`${row.label} ${tr(lang, 'roleManual')}`}
                onClick={() => setManualRole(row.key)}
              >
                i
              </button>
            </div>
          </div>
        ))}
      </div>
      <div
        className="mt-2 mono"
        style={{ fontSize: '11.5px', color: 'var(--muted)' }}
      >
        {tr(lang, 'demoPasswordHint')}
      </div>
    </>
  );

  return (
    <div className="sl-login-wrap">
      {/* Left 44% Branded Factory Panel (Desktop only) */}
      <div className="sl-login-left d-none d-lg-flex">
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(11, 22, 38, 0.25) 0%, rgba(11, 22, 38, 0.45) 60%, rgba(11, 22, 38, 0.22) 100%)',
            pointerEvents: 'none',
          }}
        />

        <div
          className="text-center position-relative"
          style={{ maxWidth: '410px', zIndex: 1 }}
        >
          <div className="d-flex justify-content-center mb-4">
            <SafeLogLogo size={124} />
          </div>
          <h1
            className="h2 mb-2"
            style={{ color: '#FFFFFF', letterSpacing: '0.02em' }}
          >
            {tr(lang, 'appName')}
          </h1>
          <p
            className="fw-medium mb-3"
            style={{ color: '#E2E8F0', fontSize: '15.5px' }}
          >
            {tr(lang, 'appSubtitle')}
          </p>
          <p
            className="mb-4"
            style={{ color: '#94A3B8', fontSize: '14px', lineHeight: 1.65 }}
          >
            {tr(lang, 'loginIntro')}
          </p>

          <div
            className="text-start p-3"
            style={{
              backgroundColor: 'rgba(30, 41, 59, 0.72)',
              border: '1px solid #334155',
              borderRadius: '10px',
            }}
          >
            <div
              className="fw-semibold mb-1"
              style={{ color: '#4ADE80', fontSize: '13.5px' }}
            >
              {tr(lang, 'pilotBadge')}
            </div>
            <div
              className="mb-0"
              style={{ color: '#CBD5E1', fontSize: '13px', lineHeight: 1.5 }}
            >
              {tr(lang, 'plansBanner')}
            </div>
          </div>
        </div>
      </div>

      {/* Right 56% Clean Surface */}
      <div className="sl-login-right justify-content-start pt-3 pt-lg-4">
        {/* Top-Right Header Row: Compact Brand (mobile/tablet) + Theme + Language (single tidy row) */}
        <div
          className="d-flex align-items-center justify-content-between gap-2 w-100 mb-3"
          style={{ maxWidth: '520px' }}
        >
          <div className="d-flex d-lg-none align-items-center gap-2 min-w-0">
            <SafeLogLogo size={34} />
            <div className="min-w-0">
              <div className="fw-bold" style={{ fontSize: '15px', lineHeight: 1.15 }}>
                {tr(lang, 'appName')}
              </div>
              <div
                className="d-none d-sm-block text-truncate"
                style={{ fontSize: '11.5px', color: 'var(--muted)' }}
              >
                {tr(lang, 'pilotBadge')}
              </div>
            </div>
          </div>

          {/* Desktop-only inline segmented tabs in top bar */}
          <div
            className="d-none d-lg-inline-flex p-1"
            role="tablist"
            aria-label="Login or Create Free Trial Account"
            style={{
              backgroundColor: 'var(--tab-bg)',
              borderRadius: '8px',
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login' && !confirmedUser}
              className="btn btn-sm border-0 text-nowrap"
              style={{
                padding: '5px 11px',
                fontSize: '12.5px',
                fontWeight: 600,
                borderRadius: '6px',
                backgroundColor:
                  authMode === 'login' && !confirmedUser
                    ? 'var(--panel)'
                    : 'transparent',
                color:
                  authMode === 'login' && !confirmedUser
                    ? 'var(--ink)'
                    : 'var(--muted)',
              }}
              onClick={() => {
                setConfirmedUser(null);
                setAuthMode('login');
                setSignupError('');
              }}
            >
              {tr(lang, 'authSignInTab')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'signup' || Boolean(confirmedUser)}
              className="btn btn-sm border-0 text-nowrap"
              style={{
                padding: '5px 11px',
                fontSize: '12.5px',
                fontWeight: 600,
                borderRadius: '6px',
                backgroundColor:
                  authMode === 'signup' || confirmedUser
                    ? 'var(--blue)'
                    : 'transparent',
                color:
                  authMode === 'signup' || confirmedUser
                    ? '#FFFFFF'
                    : 'var(--ink)',
              }}
              onClick={() => {
                setConfirmedUser(null);
                setAuthMode('signup');
                setErrorMsg('');
              }}
            >
              {tr(lang, 'authCreateAccountTab')}
            </button>
          </div>

          <div className="d-flex align-items-center gap-2 ms-auto flex-shrink-0">
            <button
              type="button"
              className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
              style={{ minHeight: '34px' }}
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark' ? tr(lang, 'switchToLight') : tr(lang, 'switchToDark')
              }
              title={
                theme === 'dark' ? tr(lang, 'switchToLight') : tr(lang, 'switchToDark')
              }
            >
              <i
                className={`bi ${
                  theme === 'dark' ? 'bi-sun' : 'bi-moon-stars'
                }`}
              />
              <span className="d-none d-sm-inline">
                {theme === 'dark' ? tr(lang, 'lightMode') : tr(lang, 'darkMode')}
              </span>
            </button>

            <select
              aria-label={tr(lang, 'language')}
              className="form-select form-select-sm"
              style={{ width: '118px' }}
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as Language)}
            >
              <option value="en">English</option>
              <option value="ms">Bahasa Melayu</option>
              <option value="zh">中文</option>
            </select>
          </div>
        </div>

        {/* Mobile & Tablet Full-Width Segmented Switcher (no wrapping overlap) */}
        <div
          className="sl-auth-tabs d-grid d-lg-none w-100 mb-3"
          style={{ maxWidth: '520px' }}
          role="tablist"
          aria-label="Login or Create Free Trial Account"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'login' && !confirmedUser}
            className={`sl-auth-tab text-truncate ${
              authMode === 'login' && !confirmedUser ? 'active' : ''
            }`}
            onClick={() => {
              setConfirmedUser(null);
              setAuthMode('login');
              setSignupError('');
            }}
          >
            {tr(lang, 'authSignInTab')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'signup' || Boolean(confirmedUser)}
            className={`sl-auth-tab text-truncate ${
              authMode === 'signup' || confirmedUser ? 'active' : ''
            }`}
            style={
              authMode === 'signup' || confirmedUser
                ? { backgroundColor: 'var(--blue)', color: '#FFFFFF' }
                : undefined
            }
            onClick={() => {
              setConfirmedUser(null);
              setAuthMode('signup');
              setErrorMsg('');
            }}
          >
            {tr(lang, 'authCreateAccountTab')}
          </button>
        </div>

        <div style={{ width: '100%', maxWidth: '520px' }} className="my-auto">
          <div className="dashboard-card">
            {confirmedUser ? (
              /* Thank-You Confirmation Screen (SafeLog email & WhatsApp link ONLY here) */
              <div className="py-1">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <i
                    className="bi bi-check-circle-fill"
                    style={{ color: 'var(--pass)', fontSize: '26px' }}
                  />
                  <h2 className="h4 mb-0">{tr(lang, 'thankYouTitle')}</h2>
                </div>
                <p
                  className="mb-3"
                  style={{ color: 'var(--muted)', fontSize: '13.5px' }}
                >
                  {tr(lang, 'thankYouSubtitle')}
                </p>

                <div
                  className="p-3 mb-3"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    border: '1px solid var(--line)',
                    borderRadius: '8px',
                    fontSize: '13.5px',
                  }}
                >
                  <div className="d-flex justify-content-between py-1">
                    <span style={{ color: 'var(--muted)' }}>
                      {tr(lang, 'fullNameLabel')}
                    </span>
                    <span className="fw-semibold">{confirmedUser.name}</span>
                  </div>
                  <div className="d-flex justify-content-between py-1">
                    <span style={{ color: 'var(--muted)' }}>
                      {tr(lang, 'factoryNameLabel')}
                    </span>
                    <span className="fw-semibold">
                      {confirmedUser.factoryName}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1 gap-2">
                    <span style={{ color: 'var(--muted)' }}>
                      {tr(lang, 'selectedPlanLabel')}
                    </span>
                    <span className="fw-semibold mono text-end">
                      {confirmedUser.selectedPlan === 'Custom'
                        ? `${tr(lang, 'planCustomTitle')} · ${tr(lang, 'requestQuoteLabel')}`
                        : `${confirmedUser.selectedPlan} · 14d Free`}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1 gap-2">
                    <span style={{ color: 'var(--muted)' }}>
                      {tr(lang, 'accountRoleLabel')}
                    </span>
                    <span className="fw-medium">{confirmedUser.role}</span>
                  </div>
                  {confirmedUser.certifications &&
                    confirmedUser.certifications.length > 0 && (
                      <div className="d-flex justify-content-between py-1 gap-2">
                        <span style={{ color: 'var(--muted)' }}>
                          {tr(lang, 'certificationsCol')}
                        </span>
                        <span className="fw-medium text-end">
                          {confirmedUser.certifications.join(', ')}
                        </span>
                      </div>
                    )}
                  {confirmedUser.referralSource && (
                    <div className="d-flex justify-content-between py-1 gap-2">
                      <span style={{ color: 'var(--muted)' }}>
                        {tr(lang, 'heardFromCol')}
                      </span>
                      <span className="fw-medium">
                        {confirmedUser.referralSource}
                      </span>
                    </div>
                  )}
                  {confirmedUser.quoteNotes && (
                    <div
                      className="pt-2 mt-1"
                      style={{ borderTop: '1px solid var(--line)' }}
                    >
                      <div style={{ color: 'var(--muted)', fontSize: '12px' }}>
                        {tr(lang, 'quoteNotesCol')}
                      </div>
                      <div className="fw-medium">{confirmedUser.quoteNotes}</div>
                    </div>
                  )}
                </div>

                <div
                  className="p-3 mb-3"
                  style={{
                    backgroundColor: 'var(--pass-bg)',
                    border: '1px solid var(--badge-success-bd)',
                    borderRadius: '8px',
                    fontSize: '13px',
                  }}
                >
                  <div className="mb-2" style={{ color: 'var(--alert-success-fg)' }}>
                    {tr(lang, 'pilotSupportNote')}
                  </div>
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <a
                      href={`mailto:safelogservices@gmail.com?subject=${encodeURIComponent(
                        confirmedUser.selectedPlan === 'Custom'
                          ? `SafeLog Custom Quote Request - ${
                              confirmedUser.factoryName || 'Factory'
                            }`
                          : 'SafeLog 14-Day Pilot Support'
                      )}`}
                      className="btn btn-outline-primary btn-sm"
                    >
                      <i className="bi bi-envelope me-1" />
                      safelogservices@gmail.com
                    </a>
                    <a
                      href={`https://wa.me/601128885031?text=${encodeURIComponent(
                        confirmedUser.selectedPlan === 'Custom'
                          ? `Hi SafeLog team, I submitted a Custom Plan quote request for ${
                              confirmedUser.factoryName || 'my factory'
                            }.${
                              confirmedUser.certifications?.length
                                ? `\nCertifications: ${confirmedUser.certifications.join(', ')}`
                                : ''
                            }${
                              confirmedUser.quoteNotes
                                ? `\nRequirements: ${confirmedUser.quoteNotes}`
                                : ''
                            }`
                          : `Hi SafeLog team, I just started a 14-Day Free Trial for ${
                              confirmedUser.factoryName || 'my factory'
                            } (${confirmedUser.selectedPlan}).`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline-primary btn-sm"
                    >
                      <i
                        className="bi bi-whatsapp me-1"
                        style={{ color: 'var(--pass)' }}
                      />
                      {confirmedUser.selectedPlan === 'Custom'
                        ? tr(lang, 'requestQuoteWhatsappBtn')
                        : tr(lang, 'whatsappGuideLink')}{' '}
                      · 011-2888 5031
                    </a>
                  </div>
                </div>

                <div className="d-flex flex-column gap-2">
                  <button
                    type="button"
                    className="btn btn-primary w-100"
                    onClick={() => onEnterConfirmedWorkspace(confirmedUser)}
                  >
                    {tr(lang, 'enterBlankWorkspaceBtn')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary w-100"
                    onClick={() => onExploreDemoFromConfirm(confirmedUser)}
                  >
                    <i className="bi bi-play-circle me-2" />
                    {tr(lang, 'exploreLiveDemoBtn')}
                  </button>
                </div>
              </div>
            ) : authMode === 'login' ? (
              <>
                <h2 className="h4 mb-1">{tr(lang, 'welcomeBack')}</h2>
                <p
                  className="mb-3"
                  style={{ color: 'var(--muted)', fontSize: '13.5px' }}
                >
                  {tr(lang, 'signInSubtitle')}
                </p>

                {errorMsg && (
                  <div className="sl-alert sl-alert-danger mb-3" role="alert">
                    <div>
                      <i className="bi bi-exclamation-circle me-2" />
                      {errorMsg}
                    </div>
                    {errorSource === 'google' &&
                      canUseRedirect &&
                      onGoogleRedirectLogin && (
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm mt-2"
                          disabled={authBusy}
                          onClick={onGoogleRedirectLogin}
                        >
                          <i className="bi bi-google me-1" />
                          Continue with Google in this tab (no popup)
                        </button>
                      )}
                  </div>
                )}

                {/* Google Sign-In for Cloud Pilot Subscribers & Owner Admin */}
                <button
                  type="button"
                  className="btn btn-outline-primary w-100 d-flex align-items-center justify-content-center gap-2 mb-1"
                  onClick={handleGoogleClick}
                  disabled={authBusy}
                >
                  <i className="bi bi-google" />
                  <span>
                    {authBusy
                      ? tr(lang, 'signingIn')
                      : tr(lang, 'googleSignInBtn')}
                  </span>
                </button>
                {canUseRedirect && onGoogleRedirectLogin ? (
                  <div className="text-center mb-3">
                    <button
                      type="button"
                      className="btn btn-link p-0 text-decoration-none"
                      style={{ fontSize: '12px', color: 'var(--muted)' }}
                      disabled={authBusy}
                      onClick={onGoogleRedirectLogin}
                    >
                      Popup blocked or cancelled? Sign in using this tab instead
                    </button>
                  </div>
                ) : (
                  <div className="mb-3" />
                )}

                <div className="d-flex align-items-center gap-2 mb-3">
                  <hr className="flex-grow-1 m-0" style={{ borderColor: 'var(--line)' }} />
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                    {tr(lang, 'sampleWorkspaceTag')}
                  </span>
                  <hr className="flex-grow-1 m-0" style={{ borderColor: 'var(--line)' }} />
                </div>

                <form onSubmit={handleLoginSubmit} noValidate>
                  <div className="mb-3">
                    <label
                      className="form-label fw-medium mb-1"
                      htmlFor="login-username"
                    >
                      {tr(lang, 'usernameLabel')}
                    </label>
                    <div className="input-group">
                      <span className="input-group-text">
                        <i
                          className="bi bi-person"
                          style={{ color: 'var(--muted)' }}
                        />
                      </span>
                      <input
                        id="login-username"
                        type="text"
                        className="form-control"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="qa.demo@safelog.test"
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  <div className="mb-2">
                    <label
                      className="form-label fw-medium mb-1"
                      htmlFor="login-password"
                    >
                      {tr(lang, 'passwordLabel')}
                    </label>
                    <div className="input-group">
                      <span className="input-group-text">
                        <i
                          className="bi bi-shield-lock"
                          style={{ color: 'var(--muted)' }}
                        />
                      </span>
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        className="form-control"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        className="btn btn-outline-primary"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                      >
                        <i
                          className={`bi ${
                            showPassword ? 'bi-eye-slash' : 'bi-eye'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
                    <div className="form-check m-0">
                      <input
                        id="remember-me"
                        type="checkbox"
                        className="form-check-input"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                      />
                      <label
                        className="form-check-label"
                        htmlFor="remember-me"
                        style={{ fontSize: '13.5px' }}
                      >
                        {tr(lang, 'rememberMe')}
                      </label>
                    </div>
                    <button
                      type="button"
                      className="btn btn-link p-0 text-decoration-none"
                      style={{ fontSize: '13px', fontWeight: 500 }}
                      onClick={() => setAuthMode('signup')}
                    >
                      {tr(lang, 'startFreePilotLink')}
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary w-100"
                    disabled={authBusy}
                  >
                    {tr(lang, 'loginButton')}
                  </button>
                </form>

                {/* Demo access right underneath (collapsible on mobile) */}
                <div
                  className="mt-3 pt-3"
                  style={{ borderTop: '1px solid var(--line)' }}
                >
                  <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <div className="fw-semibold" style={{ fontSize: '13.5px' }}>
                        {tr(lang, 'tryDemoTitle')}{' '}
                        <span
                          style={{
                            color: 'var(--muted)',
                            fontWeight: 400,
                            fontSize: '12px',
                          }}
                        >
                          · {tr(lang, 'demoFrozenBadge')}
                        </span>
                      </div>
                      <div
                        className="d-none d-md-block"
                        style={{ color: 'var(--muted)', fontSize: '12.5px' }}
                      >
                        {tr(lang, 'tryDemoDesc')}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm d-md-none"
                      onClick={() => setShowMobileDemo((v) => !v)}
                    >
                      {showMobileDemo
                        ? tr(lang, 'hideDemoAccounts')
                        : tr(lang, 'showDemoAccounts')}
                    </button>
                  </div>

                  <div className="d-none d-md-block">{renderDemoList()}</div>
                  {showMobileDemo && (
                    <div className="d-md-none mt-2">{renderDemoList()}</div>
                  )}
                </div>
              </>
            ) : (
              <>
                <h2 className="h5 mb-1">{tr(lang, 'authCreateAccountTab')}</h2>
                <p
                  className="mb-2"
                  style={{ color: 'var(--muted)', fontSize: '13px' }}
                >
                  {tr(lang, 'createAccountSubtitle')}
                </p>

                {/* 1. Small banner above the 4 plan cards */}
                <div
                  className="px-3 py-2 mb-2"
                  style={{
                    backgroundColor: 'var(--pass-bg)',
                    border: '1px solid var(--badge-success-bd)',
                    borderRadius: '8px',
                    color: 'var(--alert-success-fg)',
                    fontSize: '12.5px',
                    fontWeight: 500,
                  }}
                >
                  <i className="bi bi-check-circle me-1" />
                  {tr(lang, 'plansBanner')}
                </div>

                {/* 1b. Food Safety Standards / Certifications */}
                <div className="mb-3">
                  <div
                    className="fw-semibold mb-1"
                    style={{ fontSize: '13px', color: 'var(--ink)' }}
                  >
                    {tr(lang, 'certificationsLabel')}
                  </div>
                  <div
                    className="mb-2"
                    style={{ fontSize: '12px', color: 'var(--muted)' }}
                  >
                    {tr(lang, 'certificationsHint')}
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {CERTIFICATION_OPTIONS.map((cert) => {
                      const active = selectedCerts.includes(cert);
                      return (
                        <button
                          key={cert}
                          type="button"
                          onClick={() => toggleCertification(cert)}
                          aria-pressed={active}
                          className="d-inline-flex align-items-center gap-1"
                          style={{
                            borderRadius: '8px',
                            padding: '6px 11px',
                            minHeight: '34px',
                            fontSize: '12.5px',
                            fontWeight: active ? 600 : 500,
                            border: active
                              ? '1.5px solid var(--blue)'
                              : '1px solid var(--input-border)',
                            backgroundColor: active
                              ? 'var(--plan-active-bg)'
                              : 'var(--panel)',
                            color: active ? 'var(--info)' : 'var(--ink)',
                            cursor: 'pointer',
                            transition:
                              'border-color 140ms ease, background-color 140ms ease',
                          }}
                        >
                          {active && (
                            <i
                              className="bi bi-check2"
                              style={{ fontSize: '13px' }}
                            />
                          )}
                          <span>{cert}</span>
                        </button>
                      );
                    })}
                  </div>
                  {selectedCerts.includes('Other') && (
                    <input
                      type="text"
                      className="form-control mt-2"
                      value={otherCertText}
                      onChange={(e) => setOtherCertText(e.target.value)}
                      placeholder={tr(lang, 'otherCertPlaceholder')}
                      maxLength={60}
                      style={{ fontSize: '13px' }}
                    />
                  )}
                </div>

                {/* 2. 4 Monthly Plan Cards (2x2 grid) */}
                <div className="mb-3">
                  <div
                    className="fw-semibold mb-2"
                    style={{ fontSize: '13px', color: 'var(--ink)' }}
                  >
                    {tr(lang, 'planSelectLabel')}
                  </div>
                  <div className="row g-2">
                    {planCards.map((plan) => {
                      const active = selectedPlan === plan.tier;
                      return (
                        <div className="col-12 col-sm-6" key={plan.tier}>
                          <button
                            type="button"
                            onClick={() => setSelectedPlan(plan.tier)}
                            aria-pressed={active}
                            className="w-100 h-100 text-start p-2 p-sm-3"
                            style={{
                              borderRadius: '10px',
                              border: active
                                ? '1.5px solid var(--blue)'
                                : '1px solid var(--line)',
                              backgroundColor: active
                                ? 'var(--plan-active-bg)'
                                : 'var(--panel)',
                              cursor: 'pointer',
                            }}
                          >
                            <div className="d-flex align-items-center gap-1 flex-wrap mb-2">
                              {plan.recommended && (
                                <span
                                  className="sl-badge sl-badge-info"
                                  style={{
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  {tr(lang, 'planRecommended')}
                                </span>
                              )}
                              {plan.hasTrialBadge && (
                                <span
                                  className="sl-badge sl-badge-success"
                                  style={{
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                  }}
                                >
                                  {tr(lang, 'planFreeTrialTag')}
                                </span>
                              )}
                              {plan.flexibleTag && (
                                <span
                                  className="sl-badge sl-badge-secondary"
                                  style={{
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                  }}
                                >
                                  {tr(lang, 'planFlexibleTag')}
                                </span>
                              )}
                            </div>
                            <div className="d-flex align-items-baseline justify-content-between gap-2 mb-1">
                              <span
                                className="fw-semibold"
                                style={{ fontSize: '14px', color: 'var(--ink)' }}
                              >
                                {plan.title}
                              </span>
                              <span
                                className={
                                  plan.isQuoteAction
                                    ? 'fw-semibold'
                                    : 'mono fw-semibold'
                                }
                                style={{
                                  fontSize: plan.isQuoteAction ? '12.5px' : '13.5px',
                                  color: plan.isQuoteAction
                                    ? 'var(--blue)'
                                    : 'var(--ink)',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {plan.price}
                              </span>
                            </div>
                            <div
                              style={{
                                fontSize: '11.5px',
                                color: 'var(--muted)',
                                lineHeight: 1.35,
                              }}
                            >
                              {plan.desc}
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Custom Plan Request Quote Panel */}
                  {selectedPlan === 'Custom' && (
                    <div
                      className="mt-2 p-3"
                      style={{
                        backgroundColor: 'var(--plan-active-bg)',
                        border: '1px solid var(--badge-info-bd)',
                        borderRadius: '8px',
                      }}
                    >
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                        <span
                          className="fw-semibold"
                          style={{ fontSize: '13px', color: 'var(--ink)' }}
                        >
                          <i
                            className="bi bi-chat-square-text me-2"
                            style={{ color: 'var(--blue)' }}
                          />
                          {tr(lang, 'customQuoteTitle')}
                        </span>
                        <a
                          href={buildQuoteWhatsappHref()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline-primary btn-sm"
                          style={{ fontSize: '12px' }}
                        >
                          <i
                            className="bi bi-whatsapp me-1"
                            style={{ color: 'var(--pass)' }}
                          />
                          {tr(lang, 'requestQuoteWhatsappBtn')}
                        </a>
                      </div>
                      <label
                        className="form-label fw-medium mb-1"
                        htmlFor="signup-quote-notes"
                        style={{ fontSize: '12px', color: 'var(--muted)' }}
                      >
                        {tr(lang, 'customQuoteLabel')}
                      </label>
                      <textarea
                        id="signup-quote-notes"
                        className="form-control"
                        rows={2}
                        maxLength={500}
                        value={quoteNotes}
                        onChange={(e) => setQuoteNotes(e.target.value)}
                        placeholder={tr(lang, 'customQuotePlaceholder')}
                        style={{ fontSize: '13px' }}
                      />
                    </div>
                  )}
                </div>

                {signupError && (
                  <div className="sl-alert sl-alert-danger mb-2" role="alert">
                    <div>
                      <i className="bi bi-exclamation-circle me-2" />
                      {signupError}
                    </div>
                    {signupErrorSource === 'google' &&
                      canUseRedirect &&
                      onGoogleRedirectSignup &&
                      fullName.trim() &&
                      factoryName.trim() &&
                      signupEmail.trim() &&
                      pilotConsent && (
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm mt-2"
                          disabled={authBusy}
                          onClick={() =>
                            onGoogleRedirectSignup({
                              name: fullName.trim(),
                              factoryName: factoryName.trim(),
                              email: signupEmail.trim(),
                              phone: phone.trim() || undefined,
                              role: signupRole,
                              selectedPlan,
                              certifications: getResolvedCertifications(),
                              referralSource: referralSource || undefined,
                              quoteNotes:
                                selectedPlan === 'Custom'
                                  ? quoteNotes.trim() || undefined
                                  : undefined,
                            })
                          }
                        >
                          <i className="bi bi-google me-1" />
                          Continue with Google in this tab (no popup)
                        </button>
                      )}
                  </div>
                )}

                <form onSubmit={handleSignupSubmit} noValidate>
                  <div className="row g-2 mb-2">
                    <div className="col-12 col-sm-6">
                      <label
                        className="form-label fw-medium mb-1"
                        htmlFor="signup-email"
                        style={{ fontSize: '13px' }}
                      >
                        {tr(lang, 'workEmailLabel')}
                      </label>
                      <input
                        id="signup-email"
                        type="email"
                        className="form-control"
                        value={signupEmail}
                        onChange={(e) => handleSignupEmailChange(e.target.value)}
                        placeholder="ahmad.farid@srimaju.my"
                      />
                    </div>
                    <div className="col-12 col-sm-6">
                      <label
                        className="form-label fw-medium mb-1"
                        htmlFor="signup-name"
                        style={{ fontSize: '13px' }}
                      >
                        {tr(lang, 'fullNameLabel')}
                      </label>
                      <input
                        id="signup-name"
                        type="text"
                        className="form-control"
                        value={fullName}
                        onChange={(e) => {
                          setNameManuallyEdited(true);
                          setFullName(e.target.value);
                        }}
                        placeholder="Ahmad Farid"
                      />
                    </div>
                  </div>

                  <div className="row g-2 mb-2">
                    <div className="col-12 col-sm-6">
                      <label
                        className="form-label fw-medium mb-1"
                        htmlFor="signup-factory"
                        style={{ fontSize: '13px' }}
                      >
                        {tr(lang, 'factoryNameLabel')}
                      </label>
                      <input
                        id="signup-factory"
                        type="text"
                        className="form-control"
                        value={factoryName}
                        onChange={(e) => setFactoryName(e.target.value)}
                        placeholder="Sri Maju Foods Sdn Bhd"
                      />
                    </div>
                    <div className="col-12 col-sm-6">
                      <label
                        className="form-label fw-medium mb-1"
                        htmlFor="signup-role"
                        style={{ fontSize: '13px' }}
                      >
                        {tr(lang, 'accountRoleLabel')}
                      </label>
                      <select
                        id="signup-role"
                        className="form-select"
                        value={signupRole}
                        onChange={(e) =>
                          setSignupRole(e.target.value as UserRole)
                        }
                      >
                        <option value="Admin">
                          Admin · {tr(lang, 'wsAdmin')}
                        </option>
                        <option value="QA/QC Manager">
                          QA/QC Manager · {tr(lang, 'wsQa')}
                        </option>
                        <option value="Production Staff">
                          Production Staff · {tr(lang, 'wsProduction')}
                        </option>
                        <option value="Auditor">
                          Auditor · {tr(lang, 'wsAuditor')}
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="row g-2 mb-2">
                    <div className="col-12 col-sm-6">
                      <label
                        className="form-label fw-medium mb-1"
                        htmlFor="signup-phone"
                        style={{ fontSize: '12.5px' }}
                      >
                        {tr(lang, 'phoneLabel')}
                      </label>
                      <input
                        id="signup-phone"
                        type="tel"
                        className="form-control mono"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="012-345 6789"
                      />
                    </div>
                    <div className="col-12 col-sm-6">
                      <label
                        className="form-label fw-medium mb-1"
                        htmlFor="signup-referral"
                        style={{ fontSize: '12.5px' }}
                      >
                        {tr(lang, 'hearAboutLabel')}
                      </label>
                      <select
                        id="signup-referral"
                        className="form-select"
                        value={referralSource}
                        onChange={(e) => setReferralSource(e.target.value)}
                      >
                        <option value="">
                          {tr(lang, 'selectOptionPlaceholder')}
                        </option>
                        {REFERRAL_SOURCES.map((src) => (
                          <option key={src} value={src}>
                            {src}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-check my-2">
                    <input
                      id="pilot-consent"
                      type="checkbox"
                      className="form-check-input"
                      checked={pilotConsent}
                      onChange={(e) => setPilotConsent(e.target.checked)}
                    />
                    <label
                      className="form-check-label"
                      htmlFor="pilot-consent"
                      style={{ fontSize: '12px', color: 'var(--ink)' }}
                    >
                      {tr(lang, 'confirmTrialLabel')}
                    </label>
                  </div>

                  {/* 3. Submit button + small text underneath */}
                  <button
                    type="submit"
                    className="btn btn-primary w-100 mt-1"
                    disabled={authBusy}
                  >
                    {authBusy
                      ? tr(lang, 'creatingWorkspace')
                      : selectedPlan === 'Custom'
                      ? tr(lang, 'submitCustomQuoteBtn')
                      : tr(lang, 'startPilotButton')}
                  </button>
                  <div
                    className="text-center mt-1"
                    style={{ fontSize: '12px', color: 'var(--muted)' }}
                  >
                    {tr(lang, 'noPaymentToday')} · {tr(lang, 'googleTrialNote')}
                  </div>
                </form>

                <div
                  className="text-center mt-2"
                  style={{ fontSize: '12.5px', color: 'var(--muted)' }}
                >
                  {tr(lang, 'alreadyHaveAccount')}{' '}
                  <button
                    type="button"
                    className="btn btn-link p-0 text-decoration-none align-baseline"
                    style={{ fontSize: '12.5px', fontWeight: 600 }}
                    onClick={() => setAuthMode('login')}
                  >
                    {tr(lang, 'authSignInTab')}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Role Manual Modal */}
      {activeManual && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => setManualRole(null)}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content" style={{ borderRadius: '10px' }}>
              <div className="modal-header">
                <h5 className="modal-title">{activeManual.title}</h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label={tr(lang, 'close')}
                  onClick={() => setManualRole(null)}
                />
              </div>
              <div className="modal-body">
                <p style={{ color: 'var(--muted)', fontSize: '14.5px' }}>
                  {activeManual.summary}
                </p>
                <ul className="mb-0 ps-3" style={{ fontSize: '14px' }}>
                  {activeManual.permissions.map((p, idx) => (
                    <li key={idx} className="mb-1">
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setManualRole(null)}
                >
                  {tr(lang, 'close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
