import { Pill, ArrowLeft, Mail, Lock, Eye, EyeOff, ShieldCheck, CheckCircle2, FileCheck } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import { inputClass, labelClass, primaryButtonClass, ghostButtonClass, microLabel } from '../utils/uiStyles.js';
import { FafLogo, GlobalStyles } from './Shared.jsx';


export default function AuthView({ app }) {
  const { authView, authStep, pendingAuthUser, currentUser, showPassword, setShowPassword, showConfirmPassword, setShowConfirmPassword, notification, formData, otp, setOtp, handleAuthViewSwitch, handleChange, handleSubmitAuth, handleGoogleLogin, handleVerifyMfa, handleResendMfa } = app;
  if (!currentUser) {
    return (
      <>
        <GlobalStyles />
        <div className="relative min-h-screen fc-canvas antialiased">
          <div className="fc-auth-field" aria-hidden="true">
            <div className="fc-orb absolute -left-24 top-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
            <div className="fc-orb-slow absolute right-[-4rem] top-1/3 h-80 w-80 rounded-full bg-teal-500/20 blur-3xl" />
            <div className="fc-orb absolute bottom-[-6rem] left-1/3 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />
          </div>

          <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl items-center justify-center px-4 py-10">
            <div className="grid w-full items-center gap-10 lg:grid-cols-[1.05fr_minmax(0,460px)] lg:gap-16">
              <section className="hidden lg:block">
                <div className="inline-flex items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/70 px-3.5 py-1.5 fc-e1 backdrop-blur-md">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                  </span>
                  <span className="text-xs font-semibold text-slate-600">Republic of Moldova health network</span>
                </div>
                <h1 className="font-display mt-7 text-[2.9rem] font-bold leading-[1.06] text-slate-900">
                  Your medical record,<br />in one secure place.
                </h1>
                <p className="mt-5 max-w-md text-[15px] leading-relaxed text-slate-600">
                  Book consultations, read verified diagnoses, and carry your electronic health passport wherever you receive care.
                </p>
                <dl className="mt-10 grid max-w-md grid-cols-3 gap-px overflow-hidden rounded-2xl border border-slate-200/70 bg-slate-200/70 fc-e1">
                  {[
                    { k: 'Consultations', v: 'Verified by doctors', icon: FileCheck },
                    { k: 'Prescriptions', v: 'Always current', icon: Pill },
                    { k: 'Access', v: 'Two-step secured', icon: ShieldCheck },
                  ].map(({ k, v, icon: Icon }) => (
                    <div key={k} className="bg-white/80 p-4 backdrop-blur-sm">
                      <Icon className="h-4 w-4 text-emerald-600" />
                      <dt className="mt-3 text-[13px] font-semibold text-slate-900">{k}</dt>
                      <dd className="mt-0.5 text-xs leading-snug text-slate-500">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <div className="fc-rise w-full overflow-hidden rounded-3xl border border-white/60 bg-white/80 shadow-[0_30px_80px_-40px_rgba(11,59,62,0.55)] backdrop-blur-xl fc-e3">
                <div className="fc-weave relative overflow-hidden fc-brand px-8 py-9 text-center text-white">
                  <div className="pointer-events-none absolute -right-14 -top-16 text-white/[0.06]"><ShieldCheck className="h-56 w-56" /></div>
                  <div className="pointer-events-none absolute -bottom-20 -left-14 h-44 w-44 rounded-full bg-emerald-400/20 blur-3xl" />
                  {(authView !== 'login' || authStep === 'mfa') && (
                    <button type="button" onClick={() => handleAuthViewSwitch('login')} className="absolute left-4 top-5 rounded-lg p-2 text-white/70 transition-all duration-200 ease-in-out hover:bg-white/10 hover:text-white">
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                  )}
                  <div className="relative mx-auto h-20 w-20 overflow-hidden rounded-2xl border border-white/20 bg-[#1a1a1a] p-2 fc-e1">
                    <FafLogo className="h-full w-full" dark={false} />
                  </div>
                  <div className="relative mt-5 flex items-center justify-center gap-2">
                    <span className="font-display text-2xl font-extrabold tracking-tight">FAF</span>
                    <span className="font-display text-2xl font-extrabold tracking-tight text-emerald-300">care</span>
                  </div>
                  <p className="relative mt-2 text-sm text-emerald-100/80">
                    {authStep === 'mfa' ? 'Confirm it is you to continue' : authView === 'login' ? 'Sign in to your FAFCare account' : 'Create your patient account'}
                  </p>
                  <div className="relative mt-5 flex items-center justify-center gap-2">
                    <span className="h-px w-10 bg-white/20" />
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-100/90 backdrop-blur-md">
                      <ShieldCheck className="h-3 w-3" /> Secure portal
                    </span>
                    <span className="h-px w-10 bg-white/20" />
                  </div>
                </div>

                <div className="p-8">
                  {notification && (
                    <div className="fc-rise mb-6 flex items-start gap-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/80 p-3.5 text-sm text-emerald-800">
                      <CheckCircle2 className="mt-px h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="leading-relaxed">{notification}</span>
                    </div>
                  )}

                  {authStep === 'mfa' ? (
                    <form onSubmit={handleVerifyMfa} className="space-y-5">
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        <p className={microLabel}>Verification sent to</p>
                        <p className="mt-1 truncate text-sm font-semibold text-slate-900">{pendingAuthUser?.email || formData.email}</p>
                      </div>
                      <div>
                        <label className={labelClass}>6-digit code</label>
                        <input type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" required autoFocus value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" className={`${inputClass} tnum py-3.5 text-center text-xl font-semibold tracking-[0.5em]`} />
                      </div>
                      <button type="submit" className={primaryButtonClass}>Verify and continue</button>
                      <button type="button" onClick={handleResendMfa} className="w-full py-1 text-sm font-medium text-emerald-700 transition-all duration-200 ease-in-out hover:text-emerald-800 hover:underline">I didn't get the code</button>
                    </form>
                  ) : (
                    <form onSubmit={handleSubmitAuth} className="space-y-4">
                      {authView === 'register' && (
                        <div>
                          <label className={labelClass}>Patient full name</label>
                          <input type="text" name="fullName" required value={formData.fullName} onChange={handleChange} placeholder="John Smith" className={inputClass} />
                        </div>
                      )}
                      <div>
                        <label className={labelClass}>Email</label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input type="email" name="email" required value={formData.email} onChange={handleChange} placeholder="name@example.com" className={`${inputClass} pl-10`} />
                        </div>
                      </div>
                      <div>
                        <label className={labelClass}>Password</label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input type={showPassword ? 'text' : 'password'} name="password" required value={formData.password} onChange={handleChange} placeholder="••••••••" className={`${inputClass} pl-10 pr-10`} />
                          <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                      {authView === 'register' && (
                        <div>
                          <label className={labelClass}>Confirm password</label>
                          <div className="relative">
                            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword" required value={formData.confirmPassword} onChange={handleChange} placeholder="••••••••" className={`${inputClass} pl-10 pr-10`} />
                            <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirmPassword} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      )}
                      <div className="pt-2">
                        <button type="submit" className={primaryButtonClass}>
                          {authView === 'login' ? 'Log in' : 'Create account'}
                        </button>
                      </div>
                    </form>
                  )}

                  {authStep === 'credentials' && (
                    <>
                      {authView === 'login' && (
                        <>
                          <div className="my-4 flex items-center gap-3">
                            <span className="h-px flex-1 bg-slate-200" />
                            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-400">or</span>
                            <span className="h-px flex-1 bg-slate-200" />
                          </div>
                          <div className="flex justify-center">
                            <GoogleLogin
                              onSuccess={handleGoogleLogin}
                              onError={() => setNotification('Google sign-in failed. Please try again.')}
                            />
                          </div>
                        </>
                      )}
                      <button type="button" onClick={() => handleAuthViewSwitch(authView === 'login' ? 'register' : 'login')} className={`${ghostButtonClass} mt-4 w-full`}>
                        {authView === 'login' ? 'Register new patient' : 'Back to login'}
                      </button>
                    </>
                  )}

                  <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                    <Lock className="h-3 w-3" /> Protected by two-step verification
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  /* =========================================================================
     2. PATIENT PROFILE SURVEY
     ========================================================================= */

  return null;
}
