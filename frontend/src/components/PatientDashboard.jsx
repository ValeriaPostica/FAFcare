import { useState } from 'react';
import { Activity, Calendar, FileText, Pill, User, LogOut, ArrowLeft, ChevronRight, ShieldCheck, CheckCircle2, Clock, Heart, Droplets, Thermometer, Plus, X, Stethoscope, Building, Check, History, FileCheck, Printer, Download, Search, Star, MessageSquare } from 'lucide-react';
import { inputClass, labelClass, primaryButtonClass, ghostButtonClass, surfaceClass, badgeClass, microLabel } from '../utils/uiStyles.js';
import { todayDateInputValue } from '../utils/validators.js';
import { ChatNotificationToast, FafLogo, GlobalStyles, StarRating } from './Shared.jsx';
import { formatTimeDisplay } from '../utils/validators.js';
import ChatPanel from './ChatPanel.jsx';
import MedicalBookletModal from './MedicalBookletModal.jsx';
import ProfileEditorModal from './ProfileEditorModal.jsx';

export default function PatientDashboard({ app }) {
  const { specialties, doctorsList, appointments, chatUnreadCounts, chatNotification, setChatNotification, booklet, bookletLoading, auditLogs, pdfPreviewHtml, setPdfPreviewHtml, currentUser, activeTab, setActiveTab, bookletSection, setBookletSection, illnessSearch, setIllnessSearch, illnessCategory, setIllnessCategory, illnessDoctor, setIllnessDoctor, illnessYear, setIllnessYear, reviewAppointment, setReviewAppointment, reviewRating, setReviewRating, reviewComment, setReviewComment, isSymptomCheckerOpen, setIsSymptomCheckerOpen, symptomStep, setSymptomStep, selectedSymptom, setSelectedSymptom, symptomDuration, setSymptomDuration, symptomIntensity, setSymptomIntensity, symptomCategories, isBookingOpen, setIsBookingOpen, bookingStep, setBookingStep, selectedSpec, setSelectedSpec, selectedDoctor, setSelectedDoctor, selectedDate, setSelectedDate, selectedScheduleSlotId, setSelectedScheduleSlotId, scheduleSlots, scheduleLoading, bookingError, setBookingError, notification, availableTimeSlots, api, markChatAsReadInNavigation, handleLogout, handleSubmitReview, handleConfirmBooking, handleProceedToBookingFromSymptom, handleSavePatientProfile, appointmentStatusLabel, upcomingAppointments, pastAppointments, bookletRecords, activePrescriptions, bookletPatient, formatDate, getIllnessCategory, filteredIllnessRecords, illnessYears, illnessDoctorSpecialties, openMedicalBookletPdf, downloadMedicalBookletPdf } = app;
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const patientNavItems = [
    { id: 'overview', label: 'Home', hint: 'Snapshot', icon: Activity, count: null },
    { id: 'appointments', label: 'Appointments', hint: 'Upcoming visits', icon: Calendar, count: upcomingAppointments.length },
    { id: 'chat', label: 'Chat', hint: 'Patient messages', icon: MessageSquare, count: Object.keys(chatUnreadCounts).length },
    { id: 'history', label: 'Medical history', hint: 'Past consultations', icon: History, count: bookletRecords.length },
    { id: 'booklet', label: 'Medical booklet', hint: 'Health passport', icon: FileText, count: null },
  ];
  const nextAppointment = upcomingAppointments[0];

  return (
    <>
      <GlobalStyles />
      <div className="relative flex min-h-screen flex-col fc-canvas antialiased">
        <div className="fc-field" aria-hidden="true" />
        <ChatNotificationToast message={chatNotification} onDismiss={() => setChatNotification(null)} />

        <header className={`sticky top-0 z-30 shrink-0 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl ${activeTab === 'chat' ? 'relative' : ''}`}>
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              aria-label="FAFCare — go to Home"
              title="Go to Home"
              className="group flex cursor-pointer items-center gap-3 rounded-xl py-1 pr-2 text-left transition-all duration-200 ease-in-out hover:opacity-90 active:scale-[0.99]"
            >
              <span className="h-9 w-9 overflow-hidden rounded-xl fc-e1 transition-all duration-200 ease-in-out group-hover:shadow-[0_8px_20px_-8px_rgba(5,150,105,0.9)]">
                <FafLogo className="h-full w-full" dark />
              </span>
              <span className="leading-tight">
                <span className="font-display block text-[15px] font-bold text-slate-900">
                  FAF<span className="text-emerald-600">care</span>
                </span>
                <span className="text-[11px] text-slate-500 transition-colors duration-200 group-hover:text-emerald-700">Health System</span>
              </span>
            </button>

            <div className="flex items-center gap-3 sm:gap-4">
              <span className="hidden rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700 sm:inline-block">Patient</span>

              <div className="hidden items-center gap-3 border-l border-slate-200 pl-4 sm:flex">
                <div className="relative">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold text-white ring-2 ring-white fc-e1 ${currentUser.avatarColor || 'bg-emerald-600'}`}>
                    {currentUser.fullName.split(' ').map((n) => n[0]).join('')}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold leading-tight text-slate-900">{currentUser.fullName}</p>
                  <p className="max-w-[180px] truncate text-[11px] leading-tight text-slate-500">{currentUser.email}</p>
                </div>
              </div>

              <button onClick={handleLogout} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-all duration-200 ease-in-out hover:bg-rose-50 hover:text-rose-600">
                <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Log out</span>
              </button>
            </div>
          </div>
        </header>

        <div className={`relative z-10 mx-auto flex w-full flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:gap-8 lg:py-10 ${activeTab === 'chat' ? 'h-[calc(100dvh-4rem)] min-h-0 max-w-none !px-3 !py-3 sm:!px-5 sm:!py-5' : 'max-w-7xl'}`}>
          {activeTab !== 'chat' && (
          <aside className="w-full shrink-0 lg:w-[268px]">
            <div className="lg:sticky lg:top-24 lg:space-y-4">
              <nav className="fc-brand fc-weave rounded-2xl border border-teal-900/20 p-2.5 fc-e2">
                <p className="hidden px-3 pb-2 pt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200/70 lg:block">Navigate</p>
                <div className="fc-scroll flex gap-2 overflow-x-auto lg:flex-col lg:gap-1 lg:overflow-visible">
                  {patientNavItems.map(({ id, label, hint, icon: Icon, count }) => {
                    const isActive = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`group relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-200 ease-in-out lg:w-full ${
                          isActive ? 'bg-white text-teal-900 fc-e1' : 'text-emerald-50/85 hover:bg-white/10'
                        }`}
                      >
                        <span className={`absolute -left-1.5 top-1/2 hidden h-7 w-[3px] -translate-y-1/2 rounded-full bg-emerald-400 transition-all duration-200 ease-in-out lg:block ${isActive ? 'opacity-100' : 'opacity-0'}`} />
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ease-in-out ${
                          isActive ? 'bg-teal-100 text-teal-800' : 'bg-white/10 text-emerald-100 group-hover:bg-white/20'
                        }`}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block whitespace-nowrap text-[13px] font-semibold">{label}</span>
                          <span className={`hidden whitespace-nowrap text-[11px] lg:block ${isActive ? 'text-teal-600' : 'text-emerald-200/60'}`}>{hint}</span>
                        </span>
                        {count > 0 && (
                          <span className={`tnum ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors duration-200 ${isActive ? 'bg-teal-800 text-white' : 'bg-white/15 text-emerald-50'}`}>{count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </nav>

              <div className="hidden overflow-hidden rounded-2xl border border-slate-200/70 bg-white fc-e2 lg:block">
                <div className="fc-weave fc-brand px-4 py-5 text-white">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-200/90">Need care?</p>
                  <p className="mt-2 text-[13px] leading-snug text-emerald-50/90">Pick a specialty and choose a free slot in three steps.</p>
                </div>
                <div className="p-3">
                  <button type="button" onClick={() => setIsBookingOpen(true)} className={`${primaryButtonClass} py-2.5 text-[13px]`}>
                    <Plus className="h-4 w-4" /> Book appointment
                  </button>
                </div>
              </div>

              <p className="hidden px-3 text-[11px] leading-relaxed text-slate-400 lg:block">
                Records shown here are verified by the issuing clinician and stored in the national health registry.
              </p>
            </div>
          </aside>
          )}

          <main className={`min-w-0 flex-1 ${activeTab === 'chat' ? 'min-h-0' : 'space-y-6'}`}>
            {activeTab !== 'chat' && notification && (
              <div className="fc-rise flex items-start gap-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/80 p-4 text-sm font-medium text-emerald-800 backdrop-blur-sm">
                <CheckCircle2 className="mt-px h-4 w-4 shrink-0 text-emerald-600" />
                <span className="leading-relaxed">{notification}</span>
              </div>
            )}

            {activeTab === 'overview' && (
              <div className="space-y-6">
                <section className="fc-weave relative overflow-hidden rounded-3xl border border-teal-900/10 fc-brand p-6 text-white fc-e3 sm:p-8">
                  <div className="pointer-events-none absolute -right-10 -top-16 text-white/[0.05]"><Activity className="h-64 w-64" /></div>
                  <div className="relative flex flex-wrap items-start justify-between gap-6">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-200/90">Patient dashboard</p>
                      <h2 className="font-display mt-3 text-3xl font-bold leading-tight sm:text-[2.35rem]">
                        Welcome back, {currentUser.fullName?.split(' ')[0]}
                      </h2>
                      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-emerald-100/80">
                        {upcomingAppointments.length > 0
                          ? `You have ${upcomingAppointments.length} upcoming appointment${upcomingAppointments.length > 1 ? 's' : ''}. Everything else is up to date.`
                          : 'Nothing scheduled right now. Book a consultation whenever you need one.'}
                      </p>
                      <button type="button" onClick={() => setIsBookingOpen(true)} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-teal-900 fc-e1 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-emerald-50 hover:fc-e2 active:translate-y-0">
                        <Plus className="h-4 w-4" /> Book appointment
                      </button>
                      <button type="button" onClick={() => setIsProfileEditorOpen(true)} className="ml-2 mt-6 inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20">
                        <User className="h-4 w-4" /> Edit Profile
                      </button>
                    </div>

                    <dl className="grid w-full grid-cols-3 gap-px overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md sm:w-auto">
                      {[
                        { k: 'Upcoming', v: upcomingAppointments.length },
                        { k: 'Diagnoses', v: bookletRecords.length },
                        { k: 'Treatments', v: activePrescriptions.length },
                      ].map(({ k, v }) => (
                        <div key={k} className="px-4 py-3.5 sm:min-w-[104px] sm:px-5">
                          <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200/80">{k}</dt>
                          <dd className="font-display tnum mt-1 text-2xl font-bold">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </section>

                <div className="grid gap-5 lg:grid-cols-[1.35fr_minmax(0,1fr)]">
                  <div className={`${surfaceClass} overflow-hidden`}>
                    <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 px-5 py-4">
                      <h3 className="text-sm font-semibold text-slate-900">Next appointment</h3>
                      {upcomingAppointments.length > 1 && (
                        <button type="button" onClick={() => setActiveTab('appointments')} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 transition-all duration-200 ease-in-out hover:text-emerald-800">
                          See all <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {nextAppointment ? (
                      <div className="flex flex-wrap items-center gap-5 p-5">
                        <div className="flex h-[74px] w-[74px] shrink-0 flex-col items-center justify-center rounded-2xl border border-emerald-100 bg-gradient-to-b from-emerald-50 to-white">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-600">{String(nextAppointment.date).slice(5, 7)}</span>
                          <span className="font-display tnum text-2xl font-bold leading-none text-emerald-800">{String(nextAppointment.date).slice(8, 10)}</span>
                          <span className="tnum mt-1 text-[10px] font-medium text-slate-400">{String(nextAppointment.date).slice(0, 4)}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[15px] font-semibold text-slate-900">{nextAppointment.doctor}</h4>
                          <p className="mt-0.5 text-xs text-slate-500">{nextAppointment.spec}</p>
                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                            <span className="tnum inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-slate-400" /> {nextAppointment.date} · {formatTimeDisplay(nextAppointment.time)}</span>
                            <span className="inline-flex items-center gap-1.5"><Building className="h-3.5 w-3.5 text-slate-400" /> {nextAppointment.location}</span>
                          </div>
                        </div>
                        <span className={badgeClass}>{appointmentStatusLabel(nextAppointment)}</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-start gap-3 p-6">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><Calendar className="h-5 w-5" /></div>
                        <p className="text-sm text-slate-600">Nothing scheduled yet.</p>
                        <button type="button" onClick={() => setIsBookingOpen(true)} className={`${ghostButtonClass} py-2 text-xs`}>
                          <Plus className="h-3.5 w-3.5" /> Book your first appointment
                        </button>
                      </div>
                    )}
                  </div>

                  <button type="button" onClick={() => setActiveTab('booklet')} className="fc-weave group relative overflow-hidden rounded-2xl border border-teal-900/10 fc-brand-alt p-6 text-left text-white fc-e2 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:fc-e3">
                    <div className="pointer-events-none absolute -bottom-10 -right-6 text-white/[0.06]"><FileText className="h-44 w-44" /></div>
                    <div className="relative flex h-full flex-col">
                      <div className="w-fit rounded-2xl border border-white/15 bg-white/10 p-2.5 backdrop-blur-md"><FileText className="h-5 w-5" /></div>
                      <h3 className="font-display mt-5 text-lg font-bold">Digital medical booklet</h3>
                      <p className="mt-2 text-[13px] leading-relaxed text-emerald-100/80">Your electronic health passport: personal record, verified consultations and prescriptions.</p>
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-xs font-semibold text-emerald-200">
                        Open booklet <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                  {[
                    { label: 'Blood type / Rh', value: bookletPatient.blood_type || 'Not recorded', icon: Heart, tint: 'bg-rose-50 text-rose-500 ring-rose-100', big: true },
                    { label: 'Known allergies', value: bookletPatient.allergies || 'None recorded', icon: Droplets, tint: 'bg-emerald-50 text-emerald-600 ring-emerald-100', big: false },
                    { label: 'Chronic conditions', value: bookletPatient.chronic_conditions || 'None recorded', icon: Thermometer, tint: 'bg-amber-50 text-amber-600 ring-amber-100', big: false },
                  ].map(({ label, value, icon: Icon, tint, big }) => (
                    <div key={label} className={`${surfaceClass} group relative overflow-hidden p-5 transition-all duration-200 ease-in-out hover:-translate-y-0.5`}>
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                      <div className="flex items-start justify-between gap-3">
                        <p className={microLabel}>{label}</p>
                        <div className={`rounded-xl p-2.5 ring-1 ring-inset ${tint}`}><Icon className="h-5 w-5" /></div>
                      </div>
                      <p className={`mt-4 font-semibold text-slate-900 ${big ? 'font-display text-3xl' : 'text-[15px] leading-snug'}`}>{value}</p>
                    </div>
                  ))}
                </div>

                <div className={`${surfaceClass} flex flex-wrap items-center justify-between gap-4 p-5`}>
                  <div className="flex items-center gap-4">
                    <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600 ring-1 ring-inset ring-emerald-100">
                      <Stethoscope className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Not sure which doctor to visit?</h3>
                      <p className="mt-0.5 text-xs text-slate-500">Use our Symptom Checker to get a quick specialty recommendation.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => { setSymptomStep(1); setIsSymptomCheckerOpen(true); }}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-2.5 text-xs font-semibold text-white ring-1 ring-inset ring-white/20 fc-e1 transition-all duration-200 ease-in-out hover:to-emerald-700 hover:fc-e2 active:scale-[0.98]"
                  >
                    Check symptoms
                  </button>
                </div>

                <section className={`${surfaceClass} overflow-hidden`}>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-inset ring-teal-100"><User className="h-5 w-5" /></div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">Patient personal record</h3>
                        <p className="mt-0.5 text-xs text-slate-500">Saved general medical information</p>
                      </div>
                    </div>
                    <button type="button" onClick={() => setActiveTab('booklet')} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 transition-all duration-200 ease-in-out hover:text-emerald-800">
                      View in booklet <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <dl className="grid grid-cols-1 gap-px bg-slate-200/60 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      ['Full name', bookletPatient.full_name || currentUser.fullName],
                      ['Date of birth', formatDate(bookletPatient.birth_date)],
                      ['Medical insurance', bookletPatient.insurance_type || 'Not recorded'],
                      ['Blood type / Rh', bookletPatient.blood_type || 'Not recorded'],
                      ['Known allergies', bookletPatient.allergies || 'None recorded'],
                      ['Chronic conditions', bookletPatient.chronic_conditions || 'None recorded'],
                    ].map(([term, value]) => (
                      <div key={term} className="bg-white px-5 py-4">
                        <dt className={microLabel}>{term}</dt>
                        <dd className="mt-1.5 text-sm font-semibold leading-snug text-slate-900">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              </div>
            )}

            {activeTab === 'appointments' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className={microLabel}>Scheduling</p>
                    <h2 className="font-display mt-2 text-2xl font-bold text-slate-900">My appointments</h2>
                    <p className="mt-1.5 text-sm text-slate-500">Upcoming visits and past consultations you can review.</p>
                  </div>
                  <button type="button" onClick={() => setIsBookingOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-inset ring-white/20 fc-e1 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:to-emerald-700 hover:fc-e2 active:translate-y-0">
                    <Plus className="h-4 w-4" /> Book appointment
                  </button>
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-semibold text-slate-700">Upcoming</h3>
                  <div className="space-y-3">
                    {upcomingAppointments.length === 0 ? (
                      <div className={`${surfaceClass} px-6 py-10 text-center`}>
                        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><Calendar className="h-5 w-5" /></div>
                        <p className="text-sm font-medium text-slate-700">No active appointments</p>
                        <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">Choose a specialty, pick a doctor, and select a free slot.</p>
                      </div>
                    ) : (
                      upcomingAppointments.map((app) => (
                        <div key={app.id} className={`${surfaceClass} group flex flex-col gap-4 p-5 transition-all duration-200 ease-in-out hover:-translate-y-0.5 sm:flex-row sm:items-center sm:justify-between`}>
                          <div className="flex items-center gap-4">
                            <div className="flex h-[68px] w-[68px] shrink-0 flex-col items-center justify-center rounded-2xl border border-emerald-100 bg-gradient-to-b from-emerald-50 to-white">
                              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-600">{String(app.date).slice(5, 7)}</span>
                              <span className="font-display tnum text-xl font-bold leading-none text-emerald-800">{String(app.date).slice(8, 10)}</span>
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-[15px] font-semibold text-slate-900">{app.doctor}</h4>
                              <p className="mt-0.5 text-xs text-slate-500">{app.spec}</p>
                              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                                <span className="tnum inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-slate-400" /> {app.date} · {formatTimeDisplay(app.time)}</span>
                                <span className="inline-flex items-center gap-1.5"><Building className="h-3.5 w-3.5 text-slate-400" /> {app.location}</span>
                              </div>
                            </div>
                          </div>
                          <span className={badgeClass}>{appointmentStatusLabel(app)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {pastAppointments.length > 0 && (
                  <div>
                    <h3 className="mb-3 text-sm font-semibold text-slate-700">Past appointments</h3>
                    <div className="space-y-3">
                      {pastAppointments.map((app) => (
                        <div key={app.id} className={`${surfaceClass} flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between`}>
                          <div className="flex items-center gap-4">
                            <div className="flex h-[68px] w-[68px] shrink-0 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
                              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{String(app.date).slice(5, 7)}</span>
                              <span className="font-display tnum text-xl font-bold leading-none text-slate-700">{String(app.date).slice(8, 10)}</span>
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-[15px] font-semibold text-slate-900">{app.doctor}</h4>
                              <p className="mt-0.5 text-xs text-slate-500">{app.spec}</p>
                              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                                <span className="tnum inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-slate-400" /> {app.date} · {formatTimeDisplay(app.time)}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                              app.status === 'Cancelled'
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}>
                              {app.status === 'Completed' && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                              {appointmentStatusLabel(app)}
                            </span>
                            {app.status !== 'Completed' ? null : app.review_id ? (
                              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-700">
                                <StarRating value={app.review_rating || 0} size="sm" /> Reviewed
                              </span>
                            ) : (
                              <button onClick={() => { setReviewAppointment(app); setReviewRating(5); setReviewComment(''); }} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-inset ring-white/20 fc-e1 transition-all duration-200 ease-in-out hover:to-amber-600 hover:fc-e2 active:scale-[0.98]">
                                <MessageSquare className="h-3.5 w-3.5" /> Leave review
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'chat' && (
              <ChatPanel
                appointments={appointments}
                currentUser={currentUser}
                api={api}
                unreadCounts={chatUnreadCounts}
                onReadConversation={markChatAsReadInNavigation}
              />
            )}

            {activeTab === 'history' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className={microLabel}>Clinical archive</p>
                    <h2 className="font-display mt-2 text-2xl font-bold text-slate-900">Medical history</h2>
                    <p className="mt-1.5 text-sm text-slate-500">Past consultations verified by the issuing doctor.</p>
                  </div>
                  <span className="tnum rounded-full border border-slate-200/80 bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-slate-600 backdrop-blur-md">{bookletRecords.length} record(s)</span>
                </div>

                {bookletRecords.length === 0 ? (
                  <div className={`${surfaceClass} px-6 py-16 text-center`}>
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><FileCheck className="h-6 w-6" /></div>
                    <p className="text-sm font-medium text-slate-700">No verified history yet</p>
                    <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">Consultations appear here once a doctor signs off the diagnosis.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {bookletRecords.map((record) => (
                      <article key={record.id} className={`${surfaceClass} overflow-hidden transition-all duration-200 ease-in-out hover:-translate-y-0.5`}>
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-inset ring-teal-100"><FileCheck className="h-5 w-5" /></div>
                            <div>
                              <h4 className="text-sm font-semibold text-slate-900">{record.verified_by_doctor || 'Verified medical consultation'}</h4>
                              <p className="mt-0.5 text-xs text-slate-500">{formatDate(record.created_at)}</p>
                            </div>
                          </div>
                          <span className={badgeClass}><ShieldCheck className="h-3.5 w-3.5" /> Verified</span>
                        </div>
                        <div className="space-y-3 p-5">
                          <div className="rounded-xl border-l-2 border-emerald-500 bg-slate-50/80 px-4 py-3.5">
                            <p className={microLabel}>Diagnosis</p>
                            <p className="mt-1 text-[15px] font-semibold text-slate-900">{record.diagnosis}</p>
                          </div>
                          {record.notes && (
                            <div className="px-1">
                              <p className={microLabel}>Doctor notes</p>
                              <p className="mt-1 text-sm leading-relaxed text-slate-600">{record.notes}</p>
                            </div>
                          )}
                          {record.recommendations && (
                            <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 px-4 py-3.5">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-600/80">Recommendations</p>
                              <p className="mt-1 text-sm leading-relaxed text-emerald-900">{record.recommendations}</p>
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'booklet' && (
              <div className="space-y-6">
                {bookletLoading ? (
                  <div className="space-y-5">
                    <div className="fc-skeleton h-44 rounded-3xl" />
                    <div className="grid gap-5 lg:grid-cols-[236px_minmax(0,1fr)]">
                      <div className="fc-skeleton h-64 rounded-2xl" />
                      <div className="fc-skeleton h-[34rem] rounded-2xl" />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <section className="fc-weave relative overflow-hidden rounded-3xl border border-teal-900/10 fc-brand p-6 text-white fc-e3 sm:p-8">
                      <div className="pointer-events-none absolute -right-10 -top-14 text-white/[0.05]"><ShieldCheck className="h-64 w-64" /></div>
                      <div className="relative flex flex-wrap items-start justify-between gap-5 border-b border-white/15 pb-7">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-200/90">Republic of Moldova · FAFcare Health System</p>
                          <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200/70">Electronic health passport & record</p>
                          <h2 className="font-display mt-2 text-3xl font-bold sm:text-4xl">Individual medical booklet</h2>
                        </div>
                        <div className="no-print flex flex-wrap gap-2">
                          <button type="button" onClick={() => downloadMedicalBookletPdf()} title="Download medical booklet PDF" aria-label="Download medical booklet PDF" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-emerald-50 backdrop-blur-md transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-white/20 active:translate-y-0">
                            <Download className="h-4 w-4" /> Download PDF
                          </button>
                          <button type="button" onClick={() => openMedicalBookletPdf(true)} title="Print medical booklet" aria-label="Print medical booklet" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-emerald-50 backdrop-blur-md transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-white/20 active:translate-y-0">
                            <Printer className="h-4 w-4" /> Print
                          </button>
                        </div>
                      </div>
                      <div className="relative mt-6 flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-200/80">Authorized holder</p>
                          <p className="font-display mt-1.5 text-xl font-bold">{bookletPatient.full_name || currentUser.fullName}</p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                          <span className="tnum rounded-lg border border-white/15 bg-white/10 px-3 py-2 backdrop-blur-md">ID: PAT-{String(bookletPatient.id || currentUser.patient_id).slice(0, 8)}</span>
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300/25 bg-emerald-400/20 px-3 py-2 text-emerald-50"><ShieldCheck className="h-4 w-4" /> Signed & secured</span>
                        </div>
                      </div>
                    </section>

                    <div className="grid items-start gap-5 lg:grid-cols-[236px_minmax(0,1fr)]">
                      <nav className="fc-weave overflow-hidden rounded-2xl border border-teal-900/10 fc-brand p-2.5 text-white fc-e2 lg:sticky lg:top-24" aria-label="Booklet table of contents">
                        <p className="px-3 pb-3 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200/80">Contents</p>
                        <div className="space-y-1">
                          {[
                            { id: 'profile', number: '01', label: 'Personal record', icon: User },
                            { id: 'visits', number: '02', label: 'Consultations', icon: FileCheck },
                            { id: 'history', number: '03', label: 'Illness history', icon: History },
                            { id: 'prescriptions', number: '04', label: 'Prescriptions', icon: Pill },
                            { id: 'access-log', number: '05', label: 'Security & Access', icon: ShieldCheck },
                          ].map(({ id, number, label, icon: Icon }) => (
                            <button key={id} type="button" onClick={() => setBookletSection(id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-200 ease-in-out ${bookletSection === id ? 'bg-white text-teal-900 fc-e1' : 'text-emerald-50/90 hover:bg-white/10'}`}>
                              <span className={`tnum flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold transition-colors duration-200 ${bookletSection === id ? 'bg-teal-100 text-teal-800' : 'bg-white/10 text-emerald-100'}`}>{number}</span>
                              <span className="min-w-0 flex-1 whitespace-nowrap text-[12.5px] font-semibold">{label}</span>
                              <Icon className="h-4 w-4 shrink-0 opacity-60" />
                            </button>
                          ))}
                        </div>
                        <div className="mt-4 border-t border-white/15 px-3 pb-2 pt-3 text-[10px] leading-4 text-emerald-200/70">Secure electronic<br />medical record</div>
                      </nav>

                      <div className="min-h-[34rem] min-w-0 rounded-3xl border border-teal-200/50 bg-gradient-to-br from-teal-50/80 via-white to-emerald-50/50 p-1.5 fc-e2 sm:p-2">
                        <div className="fc-rise h-full rounded-2xl border border-slate-100 bg-white p-5 sm:p-9" key={bookletSection}>
                          {bookletSection === 'profile' && (
                            <section>
                              <div className="mb-7 flex items-start justify-between gap-4 border-b border-slate-200/70 pb-5">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-700">Page No. 01</p>
                                  <h3 className="font-display mt-2 text-2xl font-bold text-slate-900">Patient personal record</h3>
                                  <p className="mt-1.5 text-sm text-slate-500">Biometric information & health status</p>
                                </div>
                                <div className="rounded-2xl bg-teal-50 p-3 text-teal-700 ring-1 ring-inset ring-teal-100"><User className="h-6 w-6" /></div>
                              </div>
                              <dl className="grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-2">
                                <div className="border-b border-dashed border-slate-200 pb-4"><dt className={microLabel}>Full name</dt><dd className="mt-1.5 text-base font-semibold text-slate-900">{bookletPatient.full_name || 'Not recorded'}</dd></div>
                                <div className="border-b border-dashed border-slate-200 pb-4"><dt className={microLabel}>Date of birth</dt><dd className="mt-1.5 text-base font-semibold text-slate-900">{formatDate(bookletPatient.birth_date)}</dd></div>
                                <div className="border-b border-dashed border-slate-200 pb-4"><dt className={microLabel}>Medical insurance</dt><dd className="mt-1.5 text-base font-semibold text-emerald-700">{bookletPatient.insurance_type || 'Not recorded'}</dd></div>
                                <div className="border-b border-dashed border-slate-200 pb-4"><dt className={microLabel}>Blood type / Rh</dt><dd className="mt-1.5 text-base font-semibold text-slate-900">{bookletPatient.blood_type || 'Not recorded'}</dd></div>
                                <div className="border-b border-dashed border-slate-200 pb-4 sm:col-span-2"><dt className={microLabel}>Known allergies & intolerances</dt><dd className="mt-1.5 font-medium leading-relaxed text-slate-900">{bookletPatient.allergies || 'None recorded'}</dd></div>
                                <div className="sm:col-span-2"><dt className={microLabel}>Chronic conditions</dt><dd className="mt-1.5 font-medium leading-relaxed text-slate-900">{bookletPatient.chronic_conditions || 'None recorded'}</dd></div>
                              </dl>
                            </section>
                          )}

                          {bookletSection === 'visits' && (
                            <section>
                              <div className="mb-7 flex items-start justify-between gap-4 border-b border-slate-200/70 pb-5">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-700">Page No. 02</p>
                                  <h3 className="font-display mt-2 text-2xl font-bold text-slate-900">Verified consultations</h3>
                                  <p className="mt-1.5 text-sm text-slate-500">Records validated by medical specialists</p>
                                </div>
                                <div className="rounded-2xl bg-teal-50 p-3 text-teal-700 ring-1 ring-inset ring-teal-100"><FileCheck className="h-6 w-6" /></div>
                              </div>
                              {bookletRecords.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center">
                                  <p className="text-sm font-medium text-slate-700">Nothing recorded yet</p>
                                  <p className="mt-1 text-sm text-slate-500">Signed consultations will be listed on this page.</p>
                                </div>
                              ) : (
                                <div className="space-y-4">
                                  {bookletRecords.map((record) => (
                                    <article key={record.id} className="rounded-2xl border border-slate-200/70 border-l-[3px] border-l-emerald-500 bg-emerald-50/30 p-5 transition-all duration-200 ease-in-out hover:bg-white hover:fc-e1">
                                      <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                          <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600" /><h4 className="text-sm font-semibold text-slate-900">Verified medical record</h4></div>
                                          <p className="mt-1 text-xs text-slate-500">{formatDate(record.created_at)}{record.verified_by_doctor ? ` · ${record.verified_by_doctor}` : ''}</p>
                                        </div>
                                        <span className={badgeClass}>Verified</span>
                                      </div>
                                      <p className="mt-4 text-sm text-slate-700"><span className="font-semibold text-slate-900">Diagnosis:</span> {record.diagnosis}</p>
                                      {record.notes && <p className="mt-2 text-sm leading-relaxed text-slate-600"><span className="font-semibold text-slate-900">Notes:</span> {record.notes}</p>}
                                      {record.recommendations && <p className="mt-2 text-sm leading-relaxed text-slate-600"><span className="font-semibold text-slate-900">Recommendations:</span> {record.recommendations}</p>}
                                    </article>
                                  ))}
                                </div>
                              )}
                            </section>
                          )}

                          {bookletSection === 'history' && (
                            <section>
                              <div className="mb-7 flex items-start justify-between gap-4 border-b border-slate-200/70 pb-5">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-700">Page No. 03</p>
                                  <h3 className="font-display mt-2 text-2xl font-bold text-slate-900">Illness history & diagnoses</h3>
                                  <p className="mt-1.5 text-sm text-slate-500">Diagnoses, chronic conditions, clinical notes and treatment overview</p>
                                </div>
                                <div className="rounded-2xl bg-teal-50 p-3 text-teal-700 ring-1 ring-inset ring-teal-100"><History className="h-6 w-6" /></div>
                              </div>

                              <div className="mb-6 grid gap-px overflow-hidden rounded-2xl border border-slate-200/70 bg-slate-200/70 sm:grid-cols-3">
                                <div className="bg-white p-4"><p className={microLabel}>Diagnoses</p><p className="font-display tnum mt-1.5 text-2xl font-bold text-slate-900">{bookletRecords.length}</p></div>
                                <div className="bg-white p-4"><p className={microLabel}>Chronic conditions</p><p className="mt-1.5 text-sm font-semibold leading-snug text-slate-900">{bookletPatient.chronic_conditions || 'None recorded'}</p></div>
                                <div className="bg-white p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-600/80">Active treatments</p><p className="font-display tnum mt-1.5 text-2xl font-bold text-emerald-700">{activePrescriptions.length}</p></div>
                              </div>

                              <div className="mb-6 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                                <div className="flex flex-col gap-3 lg:flex-row">
                                  <label className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={illnessSearch} onChange={(event) => setIllnessSearch(event.target.value)} placeholder="Search diagnoses, doctors or notes…" className={`${inputClass} pl-10`} /></label>
                                  <select value={illnessYear} onChange={(event) => setIllnessYear(event.target.value)} className={`${inputClass} lg:w-auto`}><option value="all">All years</option>{illnessYears.map((year) => <option key={year} value={year}>{year}</option>)}</select>
                                  <select value={illnessDoctor} onChange={(event) => setIllnessDoctor(event.target.value)} className={`${inputClass} lg:w-auto`}><option value="all">All specialties</option>{illnessDoctorSpecialties.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}</select>
                                </div>
                                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                                  {[{ id: 'all', label: 'All' }, { id: 'chronic', label: 'Chronic' }, { id: 'acute', label: 'Acute' }].map((category) => <button key={category.id} type="button" onClick={() => setIllnessCategory(category.id)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ease-in-out ${illnessCategory === category.id ? 'bg-teal-800 text-white fc-e1' : 'border border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700'}`}>{category.label}</button>)}
                                  <span className="tnum ml-auto text-xs font-medium text-slate-400">Showing {filteredIllnessRecords.length} of {bookletRecords.length}</span>
                                </div>
                              </div>

                              {bookletRecords.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center"><p className="text-sm font-medium text-slate-700">No diagnoses recorded</p><p className="mt-1 text-sm text-slate-500">Your timeline builds up as doctors sign consultations.</p></div>
                              ) : filteredIllnessRecords.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center"><p className="text-sm font-medium text-slate-700">Nothing matches these filters</p><p className="mt-1 text-sm text-slate-500">Clear the search box or switch back to “All”.</p></div>
                              ) : (
                                <div className="relative space-y-4 before:absolute before:bottom-4 before:left-[7px] before:top-4 before:w-px before:bg-gradient-to-b before:from-teal-200 before:via-teal-100 before:to-transparent">
                                  {filteredIllnessRecords.map((record) => (
                                    <article key={record.id} className="relative pl-9">
                                      <span className="absolute left-0 top-6 h-3.5 w-3.5 rounded-full border-2 border-white bg-teal-600 ring-4 ring-teal-50" />
                                      <div className="rounded-2xl border border-slate-200/70 bg-white p-5 fc-e1 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:fc-e2">
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                          <div>
                                            <p className="text-xs font-semibold text-teal-700">{formatDate(record.created_at)}</p>
                                            <h4 className="mt-1 text-[15px] font-semibold text-slate-900">{record.diagnosis}</h4>
                                          </div>
                                          <div className="flex gap-2">
                                            <span className="rounded-full border border-teal-100 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold capitalize text-teal-700">{record.diagnosis_type || getIllnessCategory(record)}</span>
                                            <span className={badgeClass}>Verified</span>
                                          </div>
                                        </div>
                                        {(record.verified_by_doctor || record.doctor_specialty) && <p className="mt-2 text-xs text-slate-500">{record.verified_by_doctor || 'Doctor not recorded'}{record.doctor_specialty ? ` · ${record.doctor_specialty}` : ''}</p>}
                                        {record.notes && <p className="mt-3 text-sm leading-relaxed text-slate-600"><span className="font-semibold text-slate-900">Notes:</span> {record.notes}</p>}
                                        {record.recommendations && <p className="mt-2 text-sm leading-relaxed text-slate-600"><span className="font-semibold text-slate-900">Recommendations:</span> {record.recommendations}</p>}
                                      </div>
                                    </article>
                                  ))}
                                </div>
                              )}
                            </section>
                          )}

                          {bookletSection === 'prescriptions' && (
                            <section>
                              <div className="mb-7 flex items-start justify-between gap-4 border-b border-slate-200/70 pb-5">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-700">Page No. 04</p>
                                  <h3 className="font-display mt-2 text-2xl font-bold text-slate-900">Active prescriptions</h3>
                                  <p className="mt-1.5 text-sm text-slate-500">Issued treatment plan</p>
                                </div>
                                <div className="rounded-2xl bg-teal-50 p-3 text-teal-700 ring-1 ring-inset ring-teal-100"><Pill className="h-6 w-6" /></div>
                              </div>
                              {activePrescriptions.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center"><p className="text-sm font-medium text-slate-700">No active prescriptions</p><p className="mt-1 text-sm text-slate-500">Medication issued by a doctor appears here with dosage instructions.</p></div>
                              ) : (
                                <div className="grid gap-3 md:grid-cols-2">
                                  {activePrescriptions.map((prescription) => (
                                    <article key={prescription.id} className="group relative overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-b from-emerald-50/70 to-white p-5 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:fc-e1">
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-start gap-3">
                                          <div className="rounded-xl bg-white p-2 text-emerald-600 ring-1 ring-inset ring-emerald-100"><Pill className="h-4 w-4" /></div>
                                          <div>
                                            <h4 className="text-[15px] font-semibold text-slate-900">{prescription.medication_name}</h4>
                                            <p className="mt-2 text-sm leading-relaxed text-slate-700">{prescription.dosage_instructions}</p>
                                          </div>
                                        </div>
                                        <span className="whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Active</span>
                                      </div>
                                      <p className="mt-4 border-t border-emerald-100/70 pt-3 text-xs text-slate-500">{prescription.duration_days ? `${prescription.duration_days} days` : 'Continuous'}{prescription.doctor_name ? ` · Issued by ${prescription.doctor_name}` : ''}</p>
                                    </article>
                                  ))}
                                </div>
                              )}
                            </section>
                          )}

                          {bookletSection === 'access-log' && (
                            <section>
                              <div className="mb-7 flex items-start justify-between gap-4 border-b border-slate-200/70 pb-5">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-700">Page No. 05</p>
                                  <h3 className="font-display mt-2 text-2xl font-bold text-slate-900">Security & access log</h3>
                                  <p className="mt-1.5 text-sm text-slate-500">A record of doctors who accessed your medical information</p>
                                </div>
                                <div className="rounded-2xl bg-teal-50 p-3 text-teal-700 ring-1 ring-inset ring-teal-100"><ShieldCheck className="h-6 w-6" /></div>
                              </div>
                              {auditLogs.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center"><p className="text-sm font-medium text-slate-700">No access activity recorded yet</p></div>
                              ) : (
                                <div className="overflow-x-auto rounded-2xl border border-slate-200/70 fc-e1">
                                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                                    <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                                      <tr>
                                        <th className="px-4 py-3">Doctor name</th>
                                        <th className="px-4 py-3">Specialty</th>
                                        <th className="px-4 py-3">Date / time</th>
                                        <th className="px-4 py-3">Access reason</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 bg-white">
                                      {auditLogs.map((log) => (
                                        <tr key={log.id} className="align-top transition-colors duration-200 hover:bg-teal-50/40">
                                          <td className="whitespace-nowrap px-4 py-4 font-semibold text-slate-800">{log.doctor_name || 'Unknown doctor'}</td>
                                          <td className="whitespace-nowrap px-4 py-4 text-slate-600">{log.specialty || 'Not recorded'}</td>
                                          <td className="whitespace-nowrap px-4 py-4 text-slate-600">{new Date(log.accessed_at).toLocaleString('en-GB')}</td>
                                          <td className="px-4 py-4 text-slate-600">{log.reason}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </section>
                          )}
                        </div>
                      </div>
                    </div>
                </div>
              )}
            </div>
          )}

        </main>
      </div>

      {reviewAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleSubmitReview} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-black text-slate-900">Review your consultation</h2><p className="mt-1 text-sm text-slate-500">{reviewAppointment.doctor} • {reviewAppointment.spec}</p></div><button type="button" onClick={() => setReviewAppointment(null)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
            <label className="mt-5 block text-sm font-semibold text-slate-700">Rating<select value={reviewRating} onChange={(event) => setReviewRating(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"><option value="5">5 - Excellent</option><option value="4">4 - Very good</option><option value="3">3 - Good</option><option value="2">2 - Needs improvement</option><option value="1">1 - Poor</option></select></label>
            <label className="mt-4 block text-sm font-semibold text-slate-700">Comment<textarea value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} rows={4} maxLength={2000} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal" placeholder="Share your experience (optional)" /></label>
            <button type="submit" className="mt-5 w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-white hover:bg-amber-600">Submit review</button>
          </form>
        </div>
      )}

        <MedicalBookletModal html={pdfPreviewHtml} onClose={() => setPdfPreviewHtml(null)} />

        {reviewAppointment && (
          <div className="fc-veil fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-md">
            <div className="fc-rise w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/70 bg-white fc-e3">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 bg-amber-50/40 px-6 py-5">
                <div className="flex items-start gap-3.5">
                  <div className="rounded-2xl bg-amber-50 p-2.5 text-amber-600 ring-1 ring-inset ring-amber-100"><Star className="h-5 w-5" /></div>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">Rate your consultation</h3>
                    <p className="mt-0.5 text-xs text-slate-500">{reviewAppointment.doctor} · {reviewAppointment.spec}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setReviewAppointment(null)} className="rounded-lg p-1.5 text-slate-400 transition-all duration-200 ease-in-out hover:bg-slate-200/60 hover:text-slate-700">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitReview} className="space-y-5 p-6">
                <div>
                  <label className={labelClass}>Your rating *</label>
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                    <StarRating value={reviewRating} onChange={setReviewRating} size="lg" />
                    <p className="text-xs font-medium text-slate-500">
                      {reviewRating === 1 ? 'Poor' : reviewRating === 2 ? 'Fair' : reviewRating === 3 ? 'Good' : reviewRating === 4 ? 'Very good' : 'Excellent'}
                    </p>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Comment (optional)</label>
                  <textarea
                    rows={4}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share details about your experience…"
                    className={`${inputClass} resize-y`}
                  />
                </div>

                <div className="flex gap-3 border-t border-slate-100 pt-5">
                  <button type="button" onClick={() => setReviewAppointment(null)} className={`${ghostButtonClass} flex-1`}>Cancel</button>
                  <button type="submit" disabled={reviewRating < 1} className={`${primaryButtonClass} flex-1 py-2.5 disabled:cursor-not-allowed disabled:opacity-60`}>Submit review</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isBookingOpen && (
          <div className="fc-veil fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-md">
            <div className="fc-rise flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-white fc-e3">
              <div className="shrink-0 border-b border-slate-200/70 bg-emerald-50/30 px-6 py-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="rounded-2xl bg-emerald-50 p-2.5 text-emerald-600 ring-1 ring-inset ring-emerald-100"><Calendar className="h-5 w-5" /></div>
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">Book an appointment</h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {bookingStep === 1 ? 'Choose a medical specialty' : bookingStep === 2 ? `Doctors in ${selectedSpec?.name}` : 'Pick a date and time'}
                      </p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setIsBookingOpen(false)} className="rounded-lg p-1.5 text-slate-400 transition-all duration-200 ease-in-out hover:bg-slate-200/60 hover:text-slate-700">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <ol className="mt-5 flex items-center gap-2">
                  {['Specialty', 'Doctor', 'Time'].map((stepLabel, index) => {
                    const step = index + 1;
                    const done = step < bookingStep;
                    const active = step === bookingStep;
                    return (
                      <li key={stepLabel} className="flex flex-1 items-center gap-2">
                        <span className={`tnum flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-all duration-200 ease-in-out ${
                          done ? 'bg-emerald-600 text-white' : active ? 'bg-emerald-600 text-white ring-4 ring-emerald-100' : 'bg-slate-200 text-slate-500'
                        }`}>
                          {done ? <Check className="h-3 w-3" /> : step}
                        </span>
                        <span className={`hidden text-[11px] font-semibold transition-colors duration-200 sm:block ${active ? 'text-slate-900' : 'text-slate-400'}`}>{stepLabel}</span>
                        {step < 3 && <span className={`h-px flex-1 transition-colors duration-200 ${done ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div className="fc-scroll flex-1 space-y-4 overflow-y-auto p-6">
                {bookingStep === 1 && (
                  <div className="fc-rise grid grid-cols-1 gap-2.5">
                    {specialties.map((spec) => {
                      const IconComp = spec.icon;
                      return (
                        <button
                          key={spec.id}
                          type="button"
                          onClick={() => { setSelectedSpec(spec); setBookingStep(2); }}
                          className="group flex items-center gap-3.5 rounded-2xl border border-slate-200 p-4 text-left transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/40 hover:fc-e1"
                        >
                          <div className="shrink-0 rounded-xl bg-emerald-50 p-2.5 text-emerald-600 ring-1 ring-inset ring-emerald-100 transition-all duration-200 ease-in-out group-hover:bg-emerald-600 group-hover:text-white">
                            <IconComp className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-semibold text-slate-900">{spec.name}</h4>
                            <p className="mt-0.5 text-xs leading-snug text-slate-500">{spec.desc}</p>
                          </div>
                          <ChevronRight className="h-5 w-5 shrink-0 text-slate-300 transition-all duration-200 ease-in-out group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                        </button>
                      );
                    })}
                  </div>
                )}
                
                {/* STEP 2: DOCTOR SELECTION */}
                {bookingStep === 2 && (
                  <div className="fc-rise space-y-4">
                    <button type="button" onClick={() => setBookingStep(1)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 transition-all duration-200 ease-in-out hover:text-emerald-800">
                      <ArrowLeft className="h-3.5 w-3.5" /> Back to specialties
                    </button>

                    <div className="space-y-2.5">
                      {doctorsList.filter(d => d.specId === selectedSpec?.id).map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => { setSelectedDoctor(doc); setBookingStep(3); }}
                          className="group flex w-full items-start justify-between gap-3 rounded-2xl border border-slate-200 p-4 text-left transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/40 hover:fc-e1"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3.5">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100 transition-all duration-200 ease-in-out group-hover:bg-emerald-600 group-hover:text-white">
                              <Stethoscope className="h-5 w-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="truncate text-sm font-semibold text-slate-900 transition-colors duration-200 group-hover:text-emerald-800">{doc.name}</h4>
                              <p className="mt-0.5 truncate text-xs text-slate-500">{doc.location} · Experience {doc.experience}</p>
                              <div className="mt-2">
                                <StarRating value={Number(doc.rating_average || 0)} showValue size="sm" />
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-slate-300 transition-all duration-200 ease-in-out group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {bookingStep === 3 && (
                  <div className="fc-rise space-y-5">
                    <button type="button" onClick={() => setBookingStep(2)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 transition-all duration-200 ease-in-out hover:text-emerald-800">
                      <ArrowLeft className="h-3.5 w-3.5" /> Back to doctors
                    </button>

                    <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-emerald-600 ring-1 ring-inset ring-emerald-100"><Stethoscope className="h-5 w-5" /></div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900">{selectedDoctor?.name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{selectedDoctor?.spec}</p>
                      </div>
                    </div>

                    <div>
                      <label className={labelClass}>Appointment date</label>
                      <input
                        type="date"
                        min={todayDateInputValue()}
                        value={selectedDate}
                        onChange={(e) => {
                          setSelectedDate(e.target.value);
                          setBookingError(null);
                          const dateSlots = scheduleSlots.filter((slot) => String(slot.date).slice(0, 10) === e.target.value);
                          setSelectedScheduleSlotId(dateSlots[0]?.id || null);
                        }}
                        className={`${inputClass} tnum`}
                      />
                      <p className="mt-1.5 text-xs text-slate-500">Booking is only available for today or future dates.</p>
                    </div>

                    <div>
                      <label className={labelClass}>Available time</label>
                      <div className="grid grid-cols-3 gap-2">
                        {availableTimeSlots.map((slot) => (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => { setSelectedScheduleSlotId(slot.id); setBookingError(null); }}
                            className={`tnum rounded-xl border py-2.5 text-xs font-semibold transition-all duration-200 ease-in-out ${
                              selectedScheduleSlotId === slot.id
                                ? 'border-emerald-600 bg-emerald-600 text-white fc-e1'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-700'
                            }`}
                          >
                            {formatTimeDisplay(slot.start_time)}
                          </button>
                        ))}
                      </div>
                      {!scheduleLoading && availableTimeSlots.length === 0 && (
                        <p className="mt-2 text-sm text-slate-500">No available times on this date.</p>
                      )}
                      {scheduleLoading && <p className="mt-2 text-sm text-slate-500">Loading available times...</p>}
                    </div>

                    {bookingError && (
                      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                        {bookingError}
                      </p>
                    )}

                    <div className="border-t border-slate-100 pt-5">
                      <button type="button" onClick={handleConfirmBooking} className={primaryButtonClass}>
                        Confirm appointment
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {isSymptomCheckerOpen && (
          <div className="fc-veil fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-md">
            <div className="fc-rise flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-white fc-e3">
              <div className="shrink-0 border-b border-slate-200/70 bg-emerald-50/30 px-6 py-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="rounded-2xl bg-emerald-50 p-2.5 text-emerald-600 ring-1 ring-inset ring-emerald-100"><Stethoscope className="h-5 w-5" /></div>
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">Symptom checker</h3>
                      <p className="mt-0.5 text-xs text-slate-500">Step {symptomStep} of 3</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setIsSymptomCheckerOpen(false)} className="rounded-lg p-1.5 text-slate-400 transition-all duration-200 ease-in-out hover:bg-slate-200/60 hover:text-slate-700">
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="fc-scroll flex-1 space-y-5 overflow-y-auto p-6">
                {symptomStep === 1 && (
                  <div className="fc-rise space-y-4">
                    <p className="text-sm font-semibold text-slate-700">1. Select your primary symptom or affected area:</p>
                    <div className="grid grid-cols-1 gap-2.5">
                      {symptomCategories.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => { setSelectedSymptom(item); setSymptomStep(2); }}
                          className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all duration-200 ease-in-out ${
                            selectedSymptom?.id === item.id ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/40 hover:fc-e1'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{item.zone}</span>
                              <h4 className="text-sm font-semibold text-slate-900">{item.label}</h4>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">{item.desc}</p>
                          </div>
                          <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {symptomStep === 2 && (
                  <div className="fc-rise space-y-5">
                    <button type="button" onClick={() => setSymptomStep(1)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 transition-all duration-200 ease-in-out hover:text-emerald-800">
                      <ArrowLeft className="h-3.5 w-3.5" /> Back to symptom selection
                    </button>

                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3.5 text-xs text-emerald-800">
                      <strong>Selected symptom:</strong> {selectedSymptom?.label} ({selectedSymptom?.zone})
                    </div>

                    <div>
                      <label className={labelClass}>Symptom duration</label>
                      <div className="grid grid-cols-3 gap-2">
                        {['Under 24 hours', '1-3 days', 'Over 1 week'].map((dur) => (
                          <button
                            key={dur}
                            type="button"
                            onClick={() => setSymptomDuration(dur)}
                            className={`rounded-xl border px-1 py-2.5 text-xs font-semibold transition-all duration-200 ease-in-out ${
                              symptomDuration === dur ? 'border-emerald-600 bg-emerald-600 text-white fc-e1' : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-700'
                            }`}
                          >
                            {dur}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label className={labelClass}>Discomfort level (1 - 10)</label>
                        <span className="tnum text-sm font-bold text-emerald-600">{symptomIntensity} / 10</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="10"
                        value={symptomIntensity}
                        onChange={(e) => setSymptomIntensity(Number(e.target.value))}
                        className="w-full cursor-pointer accent-emerald-600"
                      />
                      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                        <span>Mild</span>
                        <span>Moderate</span>
                        <span>Severe</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSymptomStep(3)}
                      className={`${primaryButtonClass} mt-2`}
                    >
                      Generate recommendation
                    </button>
                  </div>
                )}

                {symptomStep === 3 && (
                  <div className="fc-rise space-y-5 py-2 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                      <CheckCircle2 className="h-8 w-8" />
                    </div>

                    <div>
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        Triage Recommendation
                      </span>
                      <h4 className="mt-3 text-xl font-bold text-slate-800">
                        Recommended consultation: {specialties.find(s => s.name.toLowerCase().includes(selectedSymptom?.keyword))?.name || 'General Practice'}
                      </h4>
                      <p className="mx-auto mt-2 max-w-sm text-xs text-slate-500">
                        Based on your symptom (<em>{selectedSymptom?.label}</em>), intensity level {symptomIntensity}/10 and duration of {symptomDuration}.
                      </p>
                    </div>

                    <div className="space-y-2 pt-2">
                      <button
                        type="button"
                        onClick={handleProceedToBookingFromSymptom}
                        className={`${primaryButtonClass} shadow-md`}
                      >
                        <Calendar className="h-4 w-4" /> Book appointment for {specialties.find(s => s.name.toLowerCase().includes(selectedSymptom?.keyword))?.name || 'Specialty'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSymptomStep(1)}
                        className="w-full py-2 text-xs text-slate-500 transition-all duration-200 ease-in-out hover:text-slate-700"
                      >
                        Reset questionnaire
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {isProfileEditorOpen && (
          <ProfileEditorModal
            role="patient"
            user={currentUser}
            profile={bookletPatient}
            onClose={() => setIsProfileEditorOpen(false)}
            onSave={handleSavePatientProfile}
          />
        )}
      </div>
    </>
  );
  return null;
}
