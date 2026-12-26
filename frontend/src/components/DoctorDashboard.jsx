import { useState } from 'react';
import { Calendar, Pill, LogOut, ChevronLeft, ChevronRight, CheckCircle2, X, Stethoscope, Check, Users, FileCheck, Download, Star, MessageSquare } from 'lucide-react';
import { inputClass, labelClass, primaryButtonClass, ghostButtonClass, surfaceClass, badgeClass, microLabel } from '../utils/uiStyles.js';
import { ChatNotificationToast, FafLogo, GlobalStyles, StarRating } from './Shared.jsx';

import ChatPanel from './ChatPanel.jsx';
import ProfileEditorModal from './ProfileEditorModal.jsx';

export default function DoctorDashboard({ app }) {
  const { appointments, specialties, chatUnreadCounts, chatNotification, setChatNotification, doctorReviews, booklet, currentUser, activeTab, isCompleteModalOpen, setIsCompleteModalOpen, selectedAppointmentToComplete, setSelectedAppointmentToComplete, selectedPatientProfile, setSelectedPatientProfile, selectedPatientBooklet, setSelectedPatientBooklet, recommendationDrafts, setRecommendationDrafts, doctorView, setDoctorView, calendarMonth, setCalendarMonth, calendarMode, setCalendarMode, selectedCalendarDate, setSelectedCalendarDate, completionFormData, setCompletionFormData, prescriptionSafetyWarnings, handlePrescriptionOverride, dismissPrescriptionSafetyWarning, notification, api, markChatAsReadInNavigation, handleLogout, handleViewPatientProfile, handleRecommendationSave, handleSaveConsultationCompletion, handleSaveDoctorProfile, appointmentHasPassed, appointmentStatusLabel, formatDate, downloadMedicalBookletPdf } = app;
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  if (currentUser.role === 'Doctor') {
    const doctorAppointments = appointments.filter((a) => String(a.doctor_id) === String(currentUser.doctor_id));
    const today = new Date();
    const completedDoctorAppointments = doctorAppointments.filter((app) => app.status === 'Completed');
    const isTerminalAppointment = (appointment) => ['Completed', 'Cancelled', 'No_show', 'No show'].includes(appointment.status);
    const upcomingDoctorAppointments = doctorAppointments.filter((appointment) =>
      !appointmentHasPassed(appointment) && !isTerminalAppointment(appointment)
    );
    const pastDoctorAppointments = doctorAppointments.filter((appointment) =>
      appointmentHasPassed(appointment) || isTerminalAppointment(appointment)
    );
    const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const firstWeekday = (monthStart.getDay() + 6) % 7;
    const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    const calendarDays = Array.from({ length: firstWeekday + daysInMonth }, (_, index) => {
      const dayNumber = index - firstWeekday + 1;
      return dayNumber > 0 ? new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), dayNumber) : null;
    });
    const appointmentsForDay = (day) => doctorAppointments.filter((app) => app.date === day.toISOString().slice(0, 10));
    const calendarTitle = calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const startOfWeek = new Date(selectedCalendarDate);
    startOfWeek.setDate(startOfWeek.getDate() - ((startOfWeek.getDay() + 6) % 7));
    const calendarWeekDays = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(startOfWeek);
      day.setDate(startOfWeek.getDate() + index);
      return day;
    });
    const selectedDayAppointments = appointmentsForDay(selectedCalendarDate);
    const setCalendarDate = (date) => {
      setSelectedCalendarDate(date);
      setCalendarMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    };
    const moveCalendar = (amount) => {
      const nextDate = new Date(selectedCalendarDate);
      if (calendarMode === 'month') nextDate.setMonth(nextDate.getMonth() + amount);
      if (calendarMode === 'week') nextDate.setDate(nextDate.getDate() + amount * 7);
      if (calendarMode === 'day') nextDate.setDate(nextDate.getDate() + amount);
      setCalendarDate(nextDate);
    };
    const calendarRangeTitle = calendarMode === 'month'
      ? calendarTitle
      : calendarMode === 'week'
        ? `${calendarWeekDays[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${calendarWeekDays[6].toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
        : selectedCalendarDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    if (doctorView === 'chat') {
      return (
        <>
          <GlobalStyles />
          <div className="relative flex h-dvh flex-col overflow-hidden fc-canvas antialiased">
            <div className="fc-field" aria-hidden="true" />
            <ChatNotificationToast message={chatNotification} onDismiss={() => setChatNotification(null)} />
            <header className="relative z-30 shrink-0 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
              <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 overflow-hidden rounded-xl fc-e1">
                    <FafLogo className="h-full w-full" dark />
                  </div>
                  <div className="leading-tight">
                    <span className="font-display block text-[15px] font-bold text-slate-900">FAF<span className="text-emerald-600">care</span></span>
                    <span className="text-[11px] text-slate-500">Patient–doctor chat</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => setDoctorView('appointments')} className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                    Dashboard
                  </button>
                  <div className="hidden text-right sm:block">
                    <p className="text-sm font-semibold leading-tight text-slate-900">{currentUser.fullName}</p>
                    <p className="text-[11px] leading-tight text-slate-500">{currentUser.specialty}</p>
                  </div>
                  <button onClick={handleLogout} className="rounded-lg p-2 text-slate-500 transition-all duration-200 ease-in-out hover:bg-rose-50 hover:text-rose-600" aria-label="Log out">
                    <LogOut className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </header>
            <main className="relative z-10 mx-auto min-h-0 w-full max-w-7xl flex-1 p-3 sm:p-5">
              <ChatPanel
                appointments={appointments}
                currentUser={currentUser}
                api={api}
                unreadCounts={chatUnreadCounts}
                onReadConversation={markChatAsReadInNavigation}
              />
            </main>
          </div>
        </>
      );
    }

    return (
      <>
        <GlobalStyles />
        <div className={`relative flex flex-col fc-canvas antialiased ${activeTab === 'chat' ? 'h-dvh overflow-hidden' : 'min-h-screen'}`}>
          <div className="fc-field" aria-hidden="true" />
          <ChatNotificationToast message={chatNotification} onDismiss={() => setChatNotification(null)} />
          <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 overflow-hidden rounded-xl fc-e1">
                  <FafLogo className="h-full w-full" dark />
                </div>
                <div className="leading-tight">
                  <span className="font-display block text-[15px] font-bold text-slate-900">
                    FAF<span className="text-emerald-600">care</span>
                  </span>
                  <span className="text-[11px] text-slate-500">Clinician workspace</span>
                </div>
                <span className="ml-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700">Doctor</span>
              </div>
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-semibold leading-tight text-slate-900">{currentUser.fullName}</p>
                  <p className="text-[11px] leading-tight text-slate-500">{currentUser.specialty}</p>
                </div>
                <button onClick={handleLogout} className="rounded-lg p-2 text-slate-500 transition-all duration-200 ease-in-out hover:bg-rose-50 hover:text-rose-600">
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            </div>
          </header>

          <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
            {notification && (
              <div className="fc-rise flex items-start gap-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/80 p-4 text-sm font-medium text-emerald-800 backdrop-blur-sm">
                <CheckCircle2 className="mt-px h-4 w-4 shrink-0 text-emerald-600" />
                <span className="leading-relaxed">{notification}</span>
              </div>
            )}

            <section className="fc-weave relative overflow-hidden rounded-3xl border border-teal-900/10 fc-brand p-6 text-white fc-e3 sm:p-8">
              <div className="pointer-events-none absolute -right-12 -top-16 text-white/[0.05]"><Stethoscope className="h-64 w-64" /></div>
              <div className="relative flex flex-wrap items-end justify-between gap-6">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-200/90">Clinician dashboard</p>
                  <h2 className="font-display mt-3 text-3xl font-bold sm:text-4xl">{currentUser.fullName}</h2>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <p className="text-sm text-emerald-100/80">{currentUser.specialty}</p>
                    {doctorReviews.rating_count > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-50 backdrop-blur-md">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {Number(doctorReviews.rating_average || 0).toFixed(1)}
                      </span>
                    )}
                  </div>
                  {currentUser.officeRoom && <p className="mt-2 text-xs text-emerald-100/80">Office / room: {currentUser.officeRoom}</p>}
                  <button type="button" onClick={() => setIsProfileEditorOpen(true)} className="mt-4 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-white/20">Edit Profile</button>
                </div>
                <dl className="flex gap-px overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md">
                  {[
                    { k: 'Today', v: appointmentsForDay(today).length },
                    { k: 'Upcoming', v: upcomingDoctorAppointments.length },
                    { k: 'Completed', v: completedDoctorAppointments.length },
                  ].map(({ k, v }) => (
                    <div key={k} className="min-w-[100px] px-5 py-3.5">
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200/80">{k}</dt>
                      <dd className="font-display tnum mt-1 text-2xl font-bold">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>

            {doctorReviews.rating_count > 0 && (
              <section className={`${surfaceClass} overflow-hidden`}>
                <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600 ring-1 ring-inset ring-amber-100"><Star className="h-5 w-5" /></div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Patient reviews</h3>
                      <p className="mt-0.5 text-xs text-slate-500">Feedback from completed consultations</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">{doctorReviews.rating_count} total</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {doctorReviews.reviews.map((review) => (
                    <article key={review.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-slate-800">{review.patient_name}</p>
                        <StarRating value={review.rating} showValue size="sm" />
                      </div>
                      {review.comment && <p className="mt-2 text-sm text-slate-600">{review.comment}</p>}
                      <p className="mt-2 text-xs text-slate-400">{formatDate(review.created_at)}</p>
                    </article>
                  ))}
                </div>
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white p-3 fc-e2">
              <div className="flex gap-2">
                <button onClick={() => setDoctorView('calendar')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all duration-200 ease-in-out ${doctorView === 'calendar' ? 'bg-teal-800 text-white fc-e1' : 'text-slate-600 hover:bg-slate-100'}`}><Calendar className="h-4 w-4" /> Calendar</button>
                <button onClick={() => setDoctorView('appointments')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all duration-200 ease-in-out ${doctorView === 'appointments' ? 'bg-teal-800 text-white fc-e1' : 'text-slate-600 hover:bg-slate-100'}`}><Users className="h-4 w-4" /> Consultations</button>
                <button onClick={() => setDoctorView('completed')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all duration-200 ease-in-out ${doctorView === 'completed' ? 'bg-teal-800 text-white fc-e1' : 'text-slate-600 hover:bg-slate-100'}`}><Check className="h-4 w-4" /> Past</button>
                <button onClick={() => setDoctorView('chat')} className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-slate-600 transition-all duration-200 ease-in-out hover:bg-slate-100"><MessageSquare className="h-4 w-4" /> Chat {Object.keys(chatUnreadCounts).length > 0 && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">{Object.keys(chatUnreadCounts).length}</span>}</button>
              </div>
              <p className="tnum text-xs font-semibold text-slate-500">{doctorView === 'completed' ? pastDoctorAppointments.length : upcomingDoctorAppointments.length} consultation(s)</p>
            </div>

            {(doctorView === 'appointments' || doctorView === 'completed') && (
              <div className={`${surfaceClass} overflow-hidden`}>
                <div className="border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                  <h3 className="text-sm font-semibold text-slate-900">{doctorView === 'completed' ? 'Past appointments' : 'Upcoming appointments'}</h3>
                </div>

                {(doctorView === 'completed' ? pastDoctorAppointments : upcomingDoctorAppointments).length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><Calendar className="h-6 w-6" /></div>
                    <p className="text-sm font-medium text-slate-700">{doctorView === 'completed' ? 'No past appointments yet.' : 'No upcoming appointments are scheduled.'}</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {(doctorView === 'completed' ? pastDoctorAppointments : upcomingDoctorAppointments).map((app) => (
                      <div key={app.id} className="flex flex-col gap-4 p-5 transition-all duration-200 ease-in-out hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-4">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-teal-50 to-teal-100 text-sm font-semibold text-teal-800 ring-1 ring-inset ring-teal-200/70">
                            {app.patientName.split(' ').map((n) => n[0]).join('')}
                          </div>
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-semibold text-slate-900">{app.patientName}</h4>
                            <p className="text-xs text-slate-500">Appointment: {app.date} at {app.time}</p>
                            <p className="text-xs text-slate-400 mt-0.5">{app.location}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleViewPatientProfile(app)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 fc-e1 transition-all duration-200 ease-in-out hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
                          >
                            View patient profile
                          </button>
                          {doctorView === 'completed' && !isTerminalAppointment(app) ? (
                            <>
                              <button
                                onClick={() => { dismissPrescriptionSafetyWarning(); setSelectedAppointmentToComplete(app); setIsCompleteModalOpen(true); }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-inset ring-white/20 fc-e1 transition-all duration-200 ease-in-out hover:to-emerald-700 hover:fc-e2 active:scale-[0.98]"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Add diagnosis &amp; prescription
                              </button>
                              <span className={badgeClass}>{appointmentStatusLabel(app)}</span>
                            </>
                          ) : (
                            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                              app.status === 'Cancelled'
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}>
                              {app.status === 'Completed' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                              {appointmentStatusLabel(app)}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {doctorView === 'calendar' && (
              <section className={`${surfaceClass} overflow-hidden`}>
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/70 px-5 py-4 sm:px-6">
                  <div><h3 className="text-xl font-black text-slate-900">My calendar</h3><p className="mt-1 text-sm text-slate-500">Patient appointment schedule</p></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button onClick={() => moveCalendar(-1)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" title="Previous period" aria-label="Previous period"><ChevronLeft className="h-5 w-5" /></button>
                    <span className="min-w-52 text-center text-sm font-bold text-slate-800">{calendarRangeTitle}</span>
                    <button onClick={() => moveCalendar(1)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" title="Next period" aria-label="Next period"><ChevronRight className="h-5 w-5" /></button>
                    <button onClick={() => setCalendarDate(new Date())} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">Today</button>
                    <div className="ml-1 flex rounded-lg bg-slate-100 p-1">
                      {[['month', 'Month'], ['week', 'Week'], ['day', 'Day']].map(([mode, label]) => (
                        <button key={mode} onClick={() => setCalendarMode(mode)} className={`rounded-md px-3 py-1.5 text-xs font-bold ${calendarMode === mode ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{label}</button>
                      ))}
                    </div>
                  </div>
                </div>

                {calendarMode === 'month' && (
                  <>
                    <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <div key={day} className="py-3">{day}</div>)}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7">
                      {calendarDays.map((day, index) => {
                        const dayAppointments = day ? appointmentsForDay(day) : [];
                        const isToday = day && day.toDateString() === today.toDateString();
                        return (
                          <div key={day ? day.toISOString() : `empty-${index}`} className={`min-h-36 border-b border-r border-slate-100 p-2 ${day ? 'bg-white' : 'hidden lg:block bg-slate-50/70'}`}>
                            {day && (
                              <>
                                <div className={`mb-2 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${isToday ? 'bg-emerald-600 text-white' : 'text-slate-600'}`}>{day.getDate()}</div>
                                <div className="space-y-2">
                                  {dayAppointments.map((app) => {
                                    const future = !appointmentHasPassed(app);
                                    return (
                                      <button key={app.id} onClick={() => handleViewPatientProfile(app)} className={`w-full rounded-lg border p-2 text-left transition ${future ? 'border-emerald-100 bg-emerald-50 hover:border-emerald-300 hover:bg-emerald-100' : 'border-slate-200 bg-slate-100 hover:border-slate-300 hover:bg-slate-200'}`}>
                                        <p className={`text-[11px] font-black ${future ? 'text-emerald-800' : 'text-slate-500'}`}>{app.time}</p>
                                        <p className="mt-0.5 truncate text-xs font-semibold text-slate-800">{app.patientName}</p>
                                        <p className="truncate text-[10px] text-slate-500">View medical card</p>
                                      </button>
                                    );
                                  })}
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {calendarMode === 'week' && (
                  <>
                    <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {calendarWeekDays.map((day) => <div key={day.toISOString()} className="py-3">{day.toLocaleDateString('en-US', { weekday: 'short' })}<span className="ml-1 text-slate-400">{day.getDate()}</span></div>)}
                    </div>
                    <div className="grid min-h-[28rem] grid-cols-7">
                      {calendarWeekDays.map((day) => (
                        <div key={day.toISOString()} className={`border-r border-slate-100 p-2 ${day.toDateString() === today.toDateString() ? 'bg-emerald-50/30' : ''}`}>
                          <div className="space-y-2">
                            {appointmentsForDay(day).map((app) => {
                              const future = !appointmentHasPassed(app);
                              return (
                                <button key={app.id} onClick={() => handleViewPatientProfile(app)} className={`w-full rounded-lg border p-2 text-left ${future ? 'border-emerald-100 bg-emerald-50 hover:bg-emerald-100' : 'border-slate-200 bg-slate-100 hover:bg-slate-200'}`}>
                                  <p className={`text-[11px] font-black ${future ? 'text-emerald-800' : 'text-slate-500'}`}>{app.time}</p>
                                  <p className="truncate text-xs font-semibold text-slate-800">{app.patientName}</p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {calendarMode === 'day' && (
                  <div className="min-h-[28rem] bg-white p-4">
                    <div className="mb-4 text-sm font-bold text-slate-700">{selectedCalendarDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
                    {selectedDayAppointments.length ? (
                      <div className="space-y-3">
                        {selectedDayAppointments.map((app) => {
                          const future = !appointmentHasPassed(app);
                          return (
                            <button key={app.id} onClick={() => handleViewPatientProfile(app)} className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left ${future ? 'border-emerald-100 bg-emerald-50 hover:bg-emerald-100' : 'border-slate-200 bg-slate-100 hover:bg-slate-200'}`}>
                              <span className={`min-w-20 text-sm font-black ${future ? 'text-emerald-800' : 'text-slate-500'}`}>{app.time}</span>
                              <span>
                                <span className="block font-bold text-slate-800">{app.patientName}</span>
                                <span className="text-xs text-slate-500">View medical card</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">No appointments scheduled for this day.</div>
                    )}
                  </div>
                )}
                {upcomingDoctorAppointments.length === 0 && <div className="p-10 text-center text-sm text-slate-500">No upcoming appointments are scheduled.</div>}
              </section>
            )}
          </main>

          {selectedPatientProfile && (
            <div className="fc-veil fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-md">
              <div className="fc-rise max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-slate-200/70 bg-white fc-e3">
                <div className="fc-weave flex items-center justify-between fc-brand p-5 text-white">
                  <div>
                    <h3 className="font-display font-bold text-lg">Patient medical card</h3>
                    <p className="text-xs text-emerald-100/70">Read-only medical record with editable recommendations</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => downloadMedicalBookletPdf(selectedPatientProfile.id)} disabled={!selectedPatientProfile.id} title="Download medical booklet PDF" aria-label="Download medical booklet PDF" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-emerald-50 backdrop-blur-md transition-all duration-200 ease-in-out hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50">
                      <Download className="h-4 w-4" /> Download PDF
                    </button>
                    <button onClick={() => { setSelectedPatientProfile(null); setSelectedPatientBooklet(null); setRecommendationDrafts({}); }} className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/10 hover:text-white">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="p-6 space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div><p className={microLabel}>Full name</p><p className="mt-1 font-semibold text-slate-800">{selectedPatientProfile.full_name}</p></div>
                    <div><p className={microLabel}>Date of birth</p><p className="mt-1 font-semibold text-slate-800">{formatDate(selectedPatientProfile.birth_date)}</p></div>
                    <div><p className={microLabel}>Gender</p><p className="mt-1 font-semibold text-slate-800">{selectedPatientProfile.gender || 'Not recorded'}</p></div>
                    <div><p className={microLabel}>Insurance</p><p className="mt-1 font-semibold text-slate-800">{selectedPatientProfile.insurance_type || 'Not recorded'}</p></div>
                    <div><p className={microLabel}>Blood type</p><p className="mt-1 font-semibold text-slate-800">{selectedPatientProfile.blood_type || 'Not recorded'}</p></div>
                    <div><p className={microLabel}>Allergies</p><p className="mt-1 font-semibold text-slate-800">{selectedPatientProfile.allergies || 'Not recorded'}</p></div>
                    <div className="sm:col-span-2"><p className={microLabel}>Chronic conditions</p><p className="mt-1 font-semibold text-slate-800">{selectedPatientProfile.chronic_conditions || 'Not recorded'}</p></div>
                  </div>

                  <div className="border-t border-slate-200 pt-5">
                    <h4 className="font-bold text-slate-800">Verified medical records</h4>
                    {selectedPatientBooklet?.verified_records?.length ? (
                      <div className="mt-3 space-y-3">
                        {selectedPatientBooklet.verified_records.map((record) => (
                          <div key={record.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                            <p className="font-semibold text-slate-800">{record.diagnosis}</p>
                            <p className="mt-1 text-xs text-slate-500">{formatDate(record.created_at)}{record.verified_by_doctor ? ` • ${record.verified_by_doctor}` : ''}</p>
                            {record.notes && <p className="mt-2 text-slate-600">{record.notes}</p>}
                            <label className="mt-3 block">
                              <span className="block text-xs font-semibold text-slate-600">Recommendations</span>
                              <textarea value={recommendationDrafts[record.id] || ''} onChange={(event) => setRecommendationDrafts({ ...recommendationDrafts, [record.id]: event.target.value })} rows={3} className={`${inputClass} mt-1`} placeholder="Add or update recommendations" />
                              <button type="button" onClick={() => handleRecommendationSave(record.id)} className="mt-2 rounded-lg bg-gradient-to-b from-emerald-500 to-emerald-600 px-3 py-2 text-xs font-semibold text-white ring-1 ring-inset ring-white/20 fc-e1 transition-all duration-200 ease-in-out hover:to-emerald-700">Save recommendation</button>
                            </label>
                          </div>
                        ))}
                      </div>
                    ) : <p className="mt-2 text-sm text-slate-500">No verified records.</p>}
                  </div>

                  <div className="border-t border-slate-200 pt-5">
                    <h4 className="font-bold text-slate-800">Active prescriptions</h4>
                    {selectedPatientBooklet?.active_prescriptions?.length ? (
                      <div className="mt-3 space-y-3">
                        {selectedPatientBooklet.active_prescriptions.map((prescription) => (
                          <div key={prescription.id} className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 text-sm">
                            <p className="font-semibold text-slate-800">{prescription.medication_name}</p>
                            <p className="mt-1 text-slate-600">{prescription.dosage_instructions}</p>
                          </div>
                        ))}
                      </div>
                    ) : <p className="mt-2 text-sm text-slate-500">No active prescriptions.</p>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {isCompleteModalOpen && selectedAppointmentToComplete && (
            <div className="fc-veil fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-md">
              <div className="fc-rise w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200/70 bg-white fc-e3">
                <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 bg-emerald-50/30 px-6 py-5">
                  <div className="flex items-start gap-3.5">
                    <div className="rounded-2xl bg-emerald-50 p-2.5 text-emerald-600 ring-1 ring-inset ring-emerald-100"><FileCheck className="h-5 w-5" /></div>
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">Add consultation result</h3>
                      <p className="mt-0.5 text-xs text-slate-500">Patient: {selectedAppointmentToComplete.patientName}</p>
                    </div>
                  </div>
                  <button onClick={() => { dismissPrescriptionSafetyWarning(); setIsCompleteModalOpen(false); }} className="rounded-lg p-1.5 text-slate-400 transition-all duration-200 ease-in-out hover:bg-slate-200/60 hover:text-slate-700">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveConsultationCompletion} className="fc-scroll max-h-[68vh] space-y-5 overflow-y-auto p-6">
                  {prescriptionSafetyWarnings.length > 0 && (
                    <section role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-rose-950">
                      <h4 className="font-bold">Medication safety warning</h4>
                      <p className="mt-1 text-sm text-rose-800">Review these potential risks before saving this prescription.</p>
                      <ul className="mt-3 space-y-2">
                        {prescriptionSafetyWarnings.map((warning, index) => (
                          <li key={`${warning.type}-${index}`} className="rounded-xl border border-rose-200 bg-white/80 p-3 text-sm">
                            <span className={`mr-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${warning.type === 'allergy' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                              {warning.type === 'allergy' ? 'Allergy' : 'Interaction'}
                            </span>
                            <span className={`mr-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${warning.severity === 'high' ? 'bg-rose-200 text-rose-900' : 'bg-amber-100 text-amber-900'}`}>
                              {warning.severity}
                            </span>
                            <span>{warning.message}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button type="button" onClick={dismissPrescriptionSafetyWarning} className={`${ghostButtonClass} border-rose-200 text-rose-800 hover:bg-rose-100`}>Cancel / Edit</button>
                        <button type="button" onClick={handlePrescriptionOverride} className="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-800">Override &amp; Save Prescription</button>
                      </div>
                    </section>
                  )}
                  <div>
                    <label className={labelClass}>Diagnosis *</label>
                    <input type="text" required value={completionFormData.diagnosis} onChange={(e) => setCompletionFormData({ ...completionFormData, diagnosis: e.target.value })} placeholder="e.g. Mild Hypertension, Acute Sinusitis" className={inputClass} />
                  </div>

                  <div>
                    <label className={labelClass}>Diagnosis type</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[{ value: 'chronic', label: 'Chronic' }, { value: 'acute', label: 'Acute' }, { value: 'other', label: 'Other' }].map((option) => (
                        <button key={option.value} type="button" onClick={() => setCompletionFormData({ ...completionFormData, diagnosisType: option.value })} className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all duration-200 ease-in-out ${completionFormData.diagnosisType === option.value ? 'border-emerald-600 bg-emerald-600 text-white fc-e1' : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700'}`}>
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>Prescription</label>
                    <div className="relative">
                      <Pill className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input type="text" value={completionFormData.prescription} onChange={(e) => setCompletionFormData({ ...completionFormData, prescription: e.target.value })} placeholder="e.g. Amoxicillin 500mg — twice daily for 7 days" className={`${inputClass} pl-10`} />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-400">Leave empty if no medication is issued.</p>
                  </div>

                  <div>
                    <label className={labelClass}>Notes & advice</label>
                    <textarea rows={3} value={completionFormData.notes} onChange={(e) => setCompletionFormData({ ...completionFormData, notes: e.target.value })} placeholder="Clinical observations, follow-up instructions…" className={`${inputClass} resize-y`} />
                  </div>

                  <div className="flex gap-3 border-t border-slate-100 pt-5">
                    <button type="button" onClick={() => { dismissPrescriptionSafetyWarning(); setIsCompleteModalOpen(false); }} className={`${ghostButtonClass} flex-1`}>Cancel</button>
                    <button type="submit" className={`${primaryButtonClass} flex-1 py-2.5`}>Save &amp; complete</button>
                  </div>
                </form>
              </div>
            </div>
          )}
          {isProfileEditorOpen && (
            <ProfileEditorModal
              role="doctor"
              user={currentUser}
              specialties={specialties}
              onClose={() => setIsProfileEditorOpen(false)}
              onSave={handleSaveDoctorProfile}
            />
          )}
        </div>
      </>
    );
  }

  /* =========================================================================
     5. PATIENT DASHBOARD
     ========================================================================= */

  return null;
}
