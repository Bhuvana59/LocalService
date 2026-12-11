import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, getRedirectPathByRole } from '../context/AuthContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Login & Register Page
 * Reference: stitch_localfix_design_system_ui/login_register/code.html
 */
export default function LoginRegisterPage() {
  const navigate = useNavigate();
  const { login, register } = useAuth();

  // Active tab: 'login' or 'register'
  const [activeTab, setActiveTab] = useState('login');

  // Login form state
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginErrors, setLoginErrors] = useState({});
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state
  const [selectedRole, setSelectedRole] = useState('customer');
  const [regForm, setRegForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    skills: '',
    service_area: '',
    password: '',
    confirm_password: '',
  });
  const [regErrors, setRegErrors] = useState({});
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Shared submission state
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  function switchTab(nextTab) {
    setActiveTab(nextTab);
    setApiError('');
    setSuccessMsg('');
    setLoginErrors({});
    setRegErrors({});
  }

  function validateLogin() {
    const errors = {};
    if (!EMAIL_REGEX.test(loginForm.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (loginForm.password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    setLoginErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function validateRegister() {
    const errors = {};
    if (regForm.full_name.trim().length < 2) {
      errors.full_name = 'Please enter your full name.';
    }
    if (regForm.phone.replace(/\D/g, '').length < 10) {
      errors.phone = 'Enter a valid 10-digit phone number.';
    }
    if (!EMAIL_REGEX.test(regForm.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (selectedRole === 'provider') {
      if (regForm.skills.trim().length < 2) {
        errors.skills = 'List at least one trade skill.';
      }
      if (regForm.service_area.trim().length < 2) {
        errors.service_area = 'Enter your city or neighborhood.';
      }
    }
    if (regForm.password.length < 8) {
      errors.password = 'Use at least 8 characters.';
    }
    if (!regForm.confirm_password || regForm.confirm_password !== regForm.password) {
      errors.confirm_password = 'Passwords do not match.';
    }
    setRegErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setApiError('');
    setSuccessMsg('');

    if (!validateLogin()) return;

    setSubmitting(true);
    try {
      const user = await login(loginForm.email.trim(), loginForm.password);
      setSuccessMsg('Signed in successfully. Redirecting...');
      navigate(getRedirectPathByRole(user.role), { replace: true });
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors) setLoginErrors(data.errors);
      setApiError(
        data?.message ||
          (!err.response
            ? 'Cannot reach the LocalFix API. Start the server and check its configured URL.'
            : 'Unable to log in. Please check your credentials.')
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setApiError('');
    setSuccessMsg('');

    if (!validateRegister()) return;

    setSubmitting(true);
    try {
      const payload = {
        full_name: regForm.full_name.trim(),
        phone: regForm.phone.trim(),
        email: regForm.email.trim(),
        password: regForm.password,
        role: selectedRole,
      };

      if (selectedRole === 'provider') {
        payload.skills = regForm.skills.trim();
        payload.service_area = regForm.service_area.trim();
      }

      const user = await register(payload);
      setSuccessMsg('Account created! Taking you to your dashboard...');
      navigate(getRedirectPathByRole(user.role), { replace: true });
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors) setRegErrors(data.errors);
      setApiError(data?.message || 'Could not create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function inputClass(hasError, extra = '') {
    return `w-full min-h-[44px] py-gutter-sm rounded bg-light-surface-card text-body-md text-light-on-surface placeholder:text-light-outline focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none transition-colors duration-150 ${
      hasError
        ? 'border-2 border-error'
        : 'border border-light-outline-variant'
    } ${extra}`;
  }

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 items-stretch bg-light-surface">
      {/* Left Panel: Brand, Service Illustration & Tagline */}
      <aside className="lg:col-span-5 bg-deep-blue-tint px-gutter-lg py-gutter-xl lg:px-gutter-xl lg:py-section flex flex-col justify-between gap-gutter-xl">
        <div className="flex flex-col gap-gutter-xl max-w-md mx-auto w-full">
          {/* Brand Mark */}
          <Link
            to="/"
            className="inline-flex items-center gap-gutter-sm self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-blue rounded"
          >
            <span className="w-10 h-10 rounded-md bg-deep-blue text-on-deep-blue flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                home_repair_service
              </span>
            </span>
            <span className="font-headline text-headline-md text-deep-blue">
              LocalFix
            </span>
          </Link>

          {/* Service Illustration */}
          <div className="rounded-md overflow-hidden border border-light-outline-variant bg-light-surface-card shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)]">
            <img
              src="/images/auth-illustration.png"
              alt="LocalFix vetted service pros illustration"
              className="w-full h-56 sm:h-64 object-cover"
            />
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-deep-blue">
              Trusted local help, one click away
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant">
              Book vetted plumbers, electricians, carpenters, and cleaners near you with upfront pricing and live status updates.
            </p>
          </div>
        </div>

        {/* Trust Strip */}
        <div className="max-w-md mx-auto w-full pt-gutter-md border-t border-light-outline-variant flex flex-wrap items-center gap-gutter-lg">
          <div className="flex items-center gap-gutter-xs text-on-deep-blue-tint">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              verified_user
            </span>
            <span className="font-label text-label-md">Background-checked pros</span>
          </div>
          <div className="flex items-center gap-gutter-xs text-on-deep-blue-tint">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              schedule
            </span>
            <span className="font-label text-label-md">Same-day availability</span>
          </div>
        </div>
      </aside>

      {/* Right Panel: Auth Card */}
      <main className="lg:col-span-7 px-gutter-md py-gutter-xl sm:px-gutter-lg lg:px-gutter-xl flex items-center justify-center">
        <div className="w-full max-w-lg bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg sm:p-gutter-xl shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-lg">
          {/* Tab Switcher: Login / Register */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 p-gutter-xs rounded bg-light-surface-subtle gap-gutter-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'login'}
              onClick={() => switchTab('login')}
              className={`min-h-[44px] rounded px-gutter-md py-gutter-sm font-label text-label-lg transition-colors duration-150 ${
                activeTab === 'login'
                  ? 'bg-light-surface-card text-deep-blue shadow-sm'
                  : 'text-light-on-surface-variant hover:text-deep-blue'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'register'}
              onClick={() => switchTab('register')}
              className={`min-h-[44px] rounded px-gutter-md py-gutter-sm font-label text-label-lg transition-colors duration-150 ${
                activeTab === 'register'
                  ? 'bg-light-surface-card text-deep-blue shadow-sm'
                  : 'text-light-on-surface-variant hover:text-deep-blue'
              }`}
            >
              Register
            </button>
          </div>

          {/* Shared API Error or Success Banner */}
          {apiError && (
            <div
              role="alert"
              className="rounded p-gutter-md bg-status-cancelled text-on-status-cancelled flex items-center gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                error
              </span>
              <span className="font-label text-label-md">{apiError}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="rounded p-gutter-md bg-status-completed text-on-status-completed flex items-center gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                check_circle
              </span>
              <span className="font-label text-label-md">{successMsg}</span>
            </div>
          )}

          {/* LOGIN PANEL */}
          {activeTab === 'login' && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Welcome back
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Sign in to manage your bookings or check pro arrival updates.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} noValidate className="flex flex-col gap-gutter-md">
                {/* Email */}
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Email address
                  </span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined text-[20px] text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                      aria-hidden="true"
                    >
                      mail
                    </span>
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="Enter your email"
                      value={loginForm.email}
                      onChange={(e) =>
                        setLoginForm({ ...loginForm, email: e.target.value })
                      }
                      className={inputClass(loginErrors.email, 'pl-11 pr-gutter-md')}
                    />
                  </div>
                  {loginErrors.email && (
                    <span role="alert" className="font-label text-label-sm text-error">
                      {loginErrors.email}
                    </span>
                  )}
                </label>

                {/* Password */}
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="login-password"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined text-[20px] text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                      aria-hidden="true"
                    >
                      lock
                    </span>
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={loginForm.password}
                      onChange={(e) =>
                        setLoginForm({ ...loginForm, password: e.target.value })
                      }
                      className={inputClass(loginErrors.password, 'pl-11 pr-12')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-gutter-xs w-[36px] h-[36px] rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-deep-blue hover:bg-light-surface-subtle"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {showLoginPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {loginErrors.password && (
                    <span role="alert" className="font-label text-label-sm text-error">
                      {loginErrors.password}
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center min-h-[48px] px-gutter-lg py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover disabled:opacity-60 transition-all duration-150 shadow-sm font-label text-label-lg"
                >
                  {submitting ? 'Signing in...' : 'Login'}
                </button>
              </form>
            </section>
          )}

          {/* REGISTER PANEL */}
          {activeTab === 'register' && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Create your account
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Choose how you plan to use LocalFix, then fill in your details.
                </p>
              </div>

              <form onSubmit={handleRegisterSubmit} noValidate className="flex flex-col gap-gutter-md">
                {/* Role Selector Cards */}
                <fieldset className="flex flex-col gap-gutter-xs">
                  <legend className="font-label text-label-md text-light-on-surface mb-gutter-xs">
                    I am joining as a
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <button
                      type="button"
                      aria-pressed={selectedRole === 'customer'}
                      onClick={() => setSelectedRole('customer')}
                      className={`text-left p-gutter-md rounded-md flex flex-col gap-gutter-xs transition-colors duration-150 ${
                        selectedRole === 'customer'
                          ? 'border-2 border-deep-blue bg-deep-blue-tint'
                          : 'border border-light-outline-variant bg-light-surface-card hover:border-deep-blue'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="w-10 h-10 rounded bg-light-surface-card text-deep-blue flex items-center justify-center border border-light-outline-variant">
                          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                            person
                          </span>
                        </span>
                        {selectedRole === 'customer' && (
                          <span className="material-symbols-outlined text-[20px] text-deep-blue" aria-hidden="true">
                            check_circle
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-title text-title-md ${
                          selectedRole === 'customer' ? 'text-deep-blue' : 'text-light-on-surface'
                        }`}
                      >
                        Customer
                      </span>
                      <span
                        className={`font-body text-body-md ${
                          selectedRole === 'customer'
                            ? 'text-on-deep-blue-tint'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        Book trusted local pros
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={selectedRole === 'provider'}
                      onClick={() => setSelectedRole('provider')}
                      className={`text-left p-gutter-md rounded-md flex flex-col gap-gutter-xs transition-colors duration-150 ${
                        selectedRole === 'provider'
                          ? 'border-2 border-deep-blue bg-deep-blue-tint'
                          : 'border border-light-outline-variant bg-light-surface-card hover:border-deep-blue'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="w-10 h-10 rounded bg-light-surface-subtle text-light-on-surface-variant flex items-center justify-center">
                          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                            handyman
                          </span>
                        </span>
                        {selectedRole === 'provider' && (
                          <span className="material-symbols-outlined text-[20px] text-deep-blue" aria-hidden="true">
                            check_circle
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-title text-title-md ${
                          selectedRole === 'provider' ? 'text-deep-blue' : 'text-light-on-surface'
                        }`}
                      >
                        Service Provider
                      </span>
                      <span
                        className={`font-body text-body-md ${
                          selectedRole === 'provider'
                            ? 'text-on-deep-blue-tint'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        Offer your trade skills
                      </span>
                    </button>
                  </div>
                </fieldset>

                {/* Name & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      Full name
                    </span>
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder="Enter your full name"
                      value={regForm.full_name}
                      onChange={(e) =>
                        setRegForm({ ...regForm, full_name: e.target.value })
                      }
                      className={inputClass(regErrors.full_name, 'px-gutter-md')}
                    />
                    {regErrors.full_name && (
                      <span role="alert" className="font-label text-label-sm text-error">
                        {regErrors.full_name}
                      </span>
                    )}
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      Phone number
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      placeholder="Enter your phone number"
                      value={regForm.phone}
                      onChange={(e) =>
                        setRegForm({ ...regForm, phone: e.target.value })
                      }
                      className={inputClass(regErrors.phone, 'px-gutter-md')}
                    />
                    {regErrors.phone && (
                      <span role="alert" className="font-label text-label-sm text-error">
                        {regErrors.phone}
                      </span>
                    )}
                  </label>
                </div>

                {/* Email */}
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Email address
                  </span>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="Enter your email"
                    value={regForm.email}
                    onChange={(e) =>
                      setRegForm({ ...regForm, email: e.target.value })
                    }
                    className={inputClass(regErrors.email, 'px-gutter-md')}
                  />
                  {regErrors.email && (
                    <span role="alert" className="font-label text-label-sm text-error">
                      {regErrors.email}
                    </span>
                  )}
                </label>

                {/* Provider-Only Fields */}
                {selectedRole === 'provider' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md p-gutter-md rounded-md bg-light-surface border border-light-outline-variant">
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        Skills
                      </span>
                      <input
                        type="text"
                        placeholder="List your skills"
                        value={regForm.skills}
                        onChange={(e) =>
                          setRegForm({ ...regForm, skills: e.target.value })
                        }
                        className={inputClass(regErrors.skills, 'px-gutter-md')}
                      />
                      {regErrors.skills && (
                        <span role="alert" className="font-label text-label-sm text-error">
                          {regErrors.skills}
                        </span>
                      )}
                    </label>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        Service area
                      </span>
                      <input
                        type="text"
                        placeholder="Enter your service area"
                        value={regForm.service_area}
                        onChange={(e) =>
                          setRegForm({ ...regForm, service_area: e.target.value })
                        }
                        className={inputClass(regErrors.service_area, 'px-gutter-md')}
                      />
                      {regErrors.service_area && (
                        <span role="alert" className="font-label text-label-sm text-error">
                          {regErrors.service_area}
                        </span>
                      )}
                    </label>
                  </div>
                )}

                {/* Password & Confirm Password */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      Password
                    </span>
                    <div className="relative flex items-center">
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        value={regForm.password}
                        onChange={(e) =>
                          setRegForm({ ...regForm, password: e.target.value })
                        }
                        className={inputClass(regErrors.password, 'pl-gutter-md pr-10')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((prev) => !prev)}
                        aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1 w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-deep-blue"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {showRegPassword ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                    {regErrors.password && (
                      <span role="alert" className="font-label text-label-sm text-error">
                        {regErrors.password}
                      </span>
                    )}
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      Confirm password
                    </span>
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter password"
                      value={regForm.confirm_password}
                      onChange={(e) =>
                        setRegForm({ ...regForm, confirm_password: e.target.value })
                      }
                      className={inputClass(regErrors.confirm_password, 'px-gutter-md')}
                    />
                    {regErrors.confirm_password && (
                      <span role="alert" className="font-label text-label-sm text-error">
                        {regErrors.confirm_password}
                      </span>
                    )}
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center min-h-[48px] px-gutter-lg py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover disabled:opacity-60 transition-all duration-150 shadow-sm font-label text-label-lg"
                >
                  {submitting ? 'Creating account...' : 'Register'}
                </button>
              </form>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
