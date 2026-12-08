import { Activity, Calendar, LogOut, CheckCircle2, Stethoscope, RefreshCw, TrendingUp, ClipboardList, UserCheck, CalendarClock, Award, BarChart3, PieChart } from 'lucide-react';
import { surfaceClass, microLabel } from '../utils/uiStyles.js';
import { FafLogo, GlobalStyles, StarRating } from './Shared.jsx';


export default function AdminDashboard({ app }) {
  const { specialties, doctorsList, appointments, doctorReviews, adminRefreshing, currentUser, notification, handleLogout, handleAdminRefresh } = app;
  if (currentUser.role === 'Admin') {
    const totalAppointments = appointments.length;
    const adminCompletedAppointments = appointments.filter(a => a.status === 'Completed').length;
    const adminUpcomingAppointments = totalAppointments - adminCompletedAppointments;
    const uniquePatients = new Set(appointments.map(a => a.patientName)).size;
    const uniqueDoctors = new Set(appointments.map(a => a.doctor)).size;

    const dayBuckets = {};
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      dayBuckets[d.toISOString().slice(0, 10)] = 0;
    }
    appointments.forEach(a => { if (dayBuckets[a.date] !== undefined) dayBuckets[a.date] += 1; });
    const daySeries = Object.entries(dayBuckets).map(([date, count]) => ({ date, count }));
    const maxDayCount = Math.max(...daySeries.map(d => d.count), 1);

    const statusCounts = appointments.reduce((acc, a) => {
      const s = a.status || 'Scheduled';
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {});
    const statusSeries = Object.entries(statusCounts).map(([label, count]) => ({ label, count }));
    const statusTotal = statusSeries.reduce((s, x) => s + x.count, 0) || 1;
    const statusColors = { 'Scheduled': '#10b981', 'Confirmed': '#0d9488', 'Completed': '#64748b', 'Cancelled': '#f43f5e' };

    const appointmentsByDoctor = appointments.reduce((acc, app) => {
      const key = app.doctor || 'Unassigned';
      if (!acc[key]) acc[key] = 0;
      acc[key] += 1;
      return acc;
    }, {});
    const doctorLoadList = Object.entries(appointmentsByDoctor)
      .map(([doctor, count]) => ({ doctor, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    const maxDoctorLoad = Math.max(...doctorLoadList.map(d => d.count), 1);

    const recentAppointments = [...appointments]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 6);

    const specialtyCount = specialties.map(spec => ({
      name: spec.name,
      count: doctorsList.filter(d => d.specId === spec.id).length,
    })).filter(s => s.count > 0).sort((a, b) => b.count - a.count);

    const doctorRatingMap = {};
    (doctorReviews?.reviews || []).forEach(r => {
      const id = r.doctor_id;
      if (!doctorRatingMap[id]) doctorRatingMap[id] = { sum: 0, count: 0 };
      doctorRatingMap[id].sum += Number(r.rating || 0);
      doctorRatingMap[id].count += 1;
    });
    const topRatedDoctors = doctorsList
      .map(d => {
        const stat = doctorRatingMap[d.id];
        return {
          ...d,
          avg: stat ? stat.sum / stat.count : Number(d.rating_average || 0),
          count: stat ? stat.count : Number(d.rating_count || 0),
        };
      })
      .filter(d => d.count > 0)
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 5);

    const donutRadius = 60;
    const donutCircumference = 2 * Math.PI * donutRadius;
    let donutOffset = 0;

    return (
      <>
        <GlobalStyles />
        <div className="relative flex min-h-screen flex-col fc-canvas antialiased">
          <div className="fc-field" aria-hidden="true" />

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
                  <span className="text-[11px] text-slate-500">Administration</span>
                </div>
                <span className="ml-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">Admin</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700 sm:inline-flex">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="fc-pulse absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  </span>
                  Live
                </span>
                <button
                  onClick={handleAdminRefresh}
                  disabled={adminRefreshing}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 fc-e1 transition-all duration-200 ease-in-out hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${adminRefreshing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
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
              <div className="pointer-events-none absolute -right-12 -top-16 text-white/[0.05]"><Activity className="h-64 w-64" /></div>
              <div className="relative flex flex-wrap items-start justify-between gap-6">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-100/90 backdrop-blur-md">
                    <span className="relative flex h-2 w-2">
                      <span className="fc-pulse absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    Live system
                  </div>
                  <h2 className="font-display mt-4 text-3xl font-bold sm:text-4xl">Operations dashboard</h2>
                  <p className="mt-2 max-w-lg text-sm text-emerald-100/80">
                    Real-time view of the FAFCare network — doctors, patients and appointment flow.
                  </p>
                </div>
                <dl className="grid w-full grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md sm:w-auto sm:grid-cols-4">
                  {[
                    { k: 'Doctors', v: doctorsList.length },
                    { k: 'Specialties', v: specialties.length },
                    { k: 'Appointments', v: totalAppointments },
                    { k: 'Patients', v: uniquePatients },
                  ].map(({ k, v }) => (
                    <div key={k} className="px-5 py-3.5 sm:min-w-[100px]">
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200/80">{k}</dt>
                      <dd className="font-display tnum mt-1 text-2xl font-bold">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {[
                { label: 'Completed consultations', value: adminCompletedAppointments, icon: UserCheck, tint: 'bg-emerald-50 text-emerald-600 ring-emerald-100', trend: 'Signed off' },
                { label: 'Upcoming consultations', value: adminUpcomingAppointments, icon: CalendarClock, tint: 'bg-teal-50 text-teal-700 ring-teal-100', trend: 'In pipeline' },
                { label: 'Active doctors', value: uniqueDoctors, icon: Stethoscope, tint: 'bg-slate-100 text-slate-700 ring-slate-200', trend: `of ${doctorsList.length} registered` },
              ].map(({ label, value, icon: Icon, tint, trend }) => (
                <div key={label} className={`${surfaceClass} group relative overflow-hidden p-6 transition-all duration-200 ease-in-out hover:-translate-y-0.5`}>
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className={microLabel}>{label}</p>
                      <p className="font-display tnum mt-4 text-4xl font-bold text-slate-900">{value}</p>
                      <p className="mt-1.5 text-xs font-medium text-slate-500">{trend}</p>
                    </div>
                    <div className={`rounded-xl p-2.5 ring-1 ring-inset ${tint}`}><Icon className="h-5 w-5" /></div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <section className={`${surfaceClass} overflow-hidden`}>
                <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-inset ring-teal-100"><BarChart3 className="h-5 w-5" /></div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Appointments · last 14 days</h3>
                      <p className="mt-0.5 text-xs text-slate-500">Daily volume across the network</p>
                    </div>
                  </div>
                  <span className="tnum rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    {daySeries.reduce((s, d) => s + d.count, 0)} total
                  </span>
                </div>
                <div className="p-5">
                  <div className="flex h-44 items-end gap-1.5">
                    {daySeries.map(({ date, count }, idx) => {
                      const heightPct = (count / maxDayCount) * 100;
                      const dayLabel = new Date(date).toLocaleDateString('en-GB', { day: '2-digit' });
                      return (
                        <div key={date} className="group flex flex-1 flex-col items-center gap-1.5">
                          <div className="relative flex w-full flex-1 items-end">
                            <div
                              className="fc-bar w-full rounded-t-md bg-gradient-to-t from-emerald-500 to-emerald-400 transition-all duration-200 ease-in-out group-hover:from-emerald-600 group-hover:to-emerald-500"
                              style={{ height: `${Math.max(heightPct, 3)}%`, animationDelay: `${idx * 30}ms` }}
                              title={`${date}: ${count} appointment${count !== 1 ? 's' : ''}`}
                            />
                          </div>
                          <span className="tnum text-[9px] font-medium text-slate-400">{dayLabel}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className={`${surfaceClass} overflow-hidden`}>
                <div className="flex items-center gap-3 border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                  <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-inset ring-teal-100"><PieChart className="h-5 w-5" /></div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Status breakdown</h3>
                    <p className="mt-0.5 text-xs text-slate-500">Current appointment states</p>
                  </div>
                </div>
                <div className="flex flex-col items-center gap-5 p-5 sm:flex-row">
                  <div className="relative h-40 w-40 shrink-0">
                    <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
                      <circle cx="80" cy="80" r={donutRadius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
                      {statusSeries.map((s) => {
                        const fraction = s.count / statusTotal;
                        const dash = fraction * donutCircumference;
                        const offset = donutOffset;
                        donutOffset += dash;
                        const color = statusColors[s.label] || '#94a3b8';
                        return (
                          <circle
                            key={s.label}
                            cx="80" cy="80" r={donutRadius} fill="none"
                            stroke={color}
                            strokeWidth="18"
                            strokeDasharray={`${dash} ${donutCircumference - dash}`}
                            strokeDashoffset={-offset}
                            strokeLinecap="butt"
                          />
                        );
                      })}
                    </svg>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-display tnum text-3xl font-bold text-slate-900">{statusTotal}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Total</span>
                    </div>
                  </div>
                  <ul className="w-full space-y-2.5">
                    {statusSeries.map((s) => {
                      const pct = ((s.count / statusTotal) * 100).toFixed(0);
                      const color = statusColors[s.label] || '#94a3b8';
                      return (
                        <li key={s.label} className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: color }} />
                            <span className="text-sm font-medium text-slate-700">{s.label}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="tnum text-sm font-semibold text-slate-900">{s.count}</span>
                            <span className="tnum text-[11px] text-slate-400">{pct}%</span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </section>
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
              <section className={`${surfaceClass} overflow-hidden`}>
                <div className="flex items-center gap-3 border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                  <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-inset ring-teal-100"><TrendingUp className="h-5 w-5" /></div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Doctor workload</h3>
                    <p className="mt-0.5 text-xs text-slate-500">Appointments per clinician</p>
                  </div>
                </div>
                <div className="p-5">
                  {doctorLoadList.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">No appointment data yet.</p>
                  ) : (
                    <ul className="space-y-4">
                      {doctorLoadList.map(({ doctor, count }) => (
                        <li key={doctor}>
                          <div className="flex items-center justify-between gap-3">
                            <span className="truncate text-sm font-semibold text-slate-800">{doctor}</span>
                            <span className="tnum text-xs font-semibold text-slate-500">{count}</span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-500" style={{ width: `${(count / maxDoctorLoad) * 100}%` }} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              <section className={`${surfaceClass} overflow-hidden`}>
                <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-inset ring-teal-100"><ClipboardList className="h-5 w-5" /></div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Recent appointments</h3>
                      <p className="mt-0.5 text-xs text-slate-500">Latest activity across the network</p>
                    </div>
                  </div>
                  <span className="tnum rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">{totalAppointments}</span>
                </div>
                {recentAppointments.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><Calendar className="h-5 w-5" /></div>
                    <p className="text-sm font-medium text-slate-700">No appointments yet</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {recentAppointments.map((app) => (
                      <div key={app.id} className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors duration-200 hover:bg-slate-50/70">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-teal-50 to-teal-100 text-[11px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-200/70">
                            {(app.patientName || '?').split(' ').map(n => n[0]).join('').slice(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">{app.patientName}</p>
                            <p className="truncate text-[11px] text-slate-500">{app.doctor || 'Unassigned'}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="tnum hidden text-xs text-slate-500 sm:inline">{app.date}</span>
                          <span className={`tnum rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                            app.status === 'Completed'
                              ? 'border border-slate-200 bg-slate-50 text-slate-600'
                              : 'border border-emerald-200/80 bg-emerald-50 text-emerald-700'
                          }`}>
                            {app.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <section className={`${surfaceClass} overflow-hidden`}>
                <div className="flex items-center gap-3 border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                  <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600 ring-1 ring-inset ring-amber-100"><Award className="h-5 w-5" /></div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Top rated doctors</h3>
                    <p className="mt-0.5 text-xs text-slate-500">Based on patient reviews</p>
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {topRatedDoctors.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-slate-500">No reviews yet.</p>
                  ) : (
                    topRatedDoctors.map((doc, idx) => (
                      <div key={doc.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className={`tnum flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${idx === 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{idx + 1}</span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">{doc.name}</p>
                            <p className="truncate text-[11px] text-slate-500">{doc.spec || '—'}</p>
                          </div>
                        </div>
                        <StarRating value={doc.avg} showValue size="sm" />
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className={`${surfaceClass} overflow-hidden`}>
                <div className="flex items-center gap-3 border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
                  <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-inset ring-teal-100"><Stethoscope className="h-5 w-5" /></div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Doctors by specialty</h3>
                    <p className="mt-0.5 text-xs text-slate-500">Distribution across the registry</p>
                  </div>
                </div>
                <div className="p-5">
                  {specialtyCount.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">No specialty data available.</p>
                  ) : (
                    <ul className="space-y-4">
                      {specialtyCount.map((spec) => {
                        const max = Math.max(...specialtyCount.map(s => s.count), 1);
                        return (
                          <li key={spec.name}>
                            <div className="flex items-center justify-between gap-3">
                              <span className="truncate text-sm font-semibold text-slate-800">{spec.name}</span>
                              <span className="tnum text-xs font-semibold text-slate-500">{spec.count}</span>
                            </div>
                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-600 transition-all duration-500" style={{ width: `${(spec.count / max) * 100}%` }} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          </main>
        </div>
      </>
    );
  }

  /* =========================================================================
     4. DOCTOR DASHBOARD
     ========================================================================= */

  return null;
}
