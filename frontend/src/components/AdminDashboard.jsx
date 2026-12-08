import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CalendarClock, Check, ClipboardList, LogOut, RefreshCw, Search, Stethoscope, User, Users, X } from 'lucide-react';

const pageSize = 20;
const surface = 'rounded-2xl border border-slate-200/70 bg-white fc-e2';
const field = 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10';
const statusLabels = { pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No show' };
const statusColors = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  completed: 'bg-slate-100 text-slate-700 ring-slate-200',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-200',
  no_show: 'bg-slate-100 text-slate-700 ring-slate-200',
};

export default function AdminDashboard({ currentUser, api, onLogout, Logo }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [view, setView] = useState('appointments');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [stats, accounts, appointments] = await Promise.all([
        api('/admin/stats'), api('/admin/accounts'), api('/appointments'),
      ]);
      setData({ stats, accounts, appointments });
    } catch (requestError) {
      setError(`Dashboard could not be loaded: ${requestError.message}`);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    if (view === 'accounts') {
      return data.accounts.filter((account) => (
        (filter === 'all' || account.role.toLowerCase() === filter)
        && [account.fullName, account.email, account.specialty].some((value) => value?.toLowerCase().includes(term))
      ));
    }
    return [...data.appointments]
      .sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at))
      .filter((appointment) => (
        (filter === 'all' || appointment.stored_status === filter)
        && [appointment.patient_name, appointment.doctor, appointment.spec].some((value) => value?.toLowerCase().includes(term))
      ));
  }, [data, view, search, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const confirmAppointment = async (appointment) => {
    setUpdatingId(appointment.id);
    setError('');
    setNotice('');
    try {
      await api(`/admin/appointments/${appointment.id}/confirm`, { method: 'PATCH' });
      setNotice('Appointment confirmed.');
      await load();
    } catch (requestError) {
      setError(`Appointment could not be confirmed: ${requestError.message}`);
    } finally {
      setUpdatingId(null);
    }
  };

  const changeView = (next) => { setView(next); setSearch(''); setFilter('all'); setPage(1); };
  const stats = data?.stats;
  const cards = [
    { label: 'Total users', value: stats?.total_users, detail: 'All registered accounts', icon: Users },
    { label: 'Doctors', value: stats?.total_doctors, detail: 'Registered doctor accounts', icon: Stethoscope },
    { label: 'Patients', value: stats?.total_patients, detail: 'Registered patient accounts', icon: User },
    { label: 'Appointments', value: stats?.total_appointments, detail: 'All appointment records', icon: Calendar },
    { label: 'Upcoming', value: stats?.upcoming_appointments, detail: 'Future pending or confirmed', icon: CalendarClock },
    { label: 'Cancelled', value: stats?.cancelled_appointments, detail: 'Cancelled appointments', icon: X },
  ];

  return (
    <div className="relative flex min-h-screen flex-col fc-canvas antialiased">
      <div className="fc-field" aria-hidden="true" />
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 overflow-hidden rounded-xl fc-e1"><Logo className="h-full w-full" dark /></div>
            <div className="leading-tight"><span className="font-display block text-[15px] font-bold text-slate-900">FAF<span className="text-emerald-600">care</span></span><span className="text-[11px] text-slate-500">Administration</span></div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs font-medium text-slate-500 sm:block">{currentUser.fullName}</span>
            <button type="button" onClick={load} disabled={loading || Boolean(updatingId)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button type="button" onClick={onLogout} aria-label="Log out" className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"><LogOut className="h-5 w-5" /></button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <section className="fc-brand relative overflow-hidden rounded-3xl p-6 text-white fc-e3 sm:p-8">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200">FAFcare administration</p>
          <h1 className="font-display mt-3 text-3xl font-bold sm:text-4xl">Platform overview</h1>
          <p className="mt-2 max-w-xl text-sm text-emerald-100/80">Monitor your network and manage appointments in one place.</p>
        </section>

        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error} {data && 'Displayed data may be out of date.'} <button type="button" onClick={load} disabled={loading} className="ml-2 font-semibold underline">Retry</button></div>}
        {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}

        <section aria-label="Platform statistics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {cards.map(({ label, value, detail, icon: Icon }) => (
            <div key={label} className={`${surface} p-5`}>
              <div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold text-slate-500">{label}</p><span className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><Icon className="h-4 w-4" /></span></div>
              <p className="font-display tnum mt-3 text-3xl font-bold text-slate-900">{value ?? (loading ? '…' : '—')}</p>
              <p className="mt-1 text-xs text-slate-500">{detail}</p>
            </div>
          ))}
        </section>

        <section className={`${surface} overflow-hidden`}>
          <div className="border-b border-slate-200 px-5 pt-5 sm:px-6">
            <div className="flex items-center gap-3"><span className="rounded-xl bg-teal-50 p-2.5 text-teal-700"><ClipboardList className="h-5 w-5" /></span><div><h2 className="font-display text-lg font-bold text-slate-900">Management</h2><p className="text-xs text-slate-500">Search and manage platform activity</p></div></div>
            <div className="mt-5 flex gap-6" aria-label="Management views">
              {[['appointments', 'Appointments'], ['accounts', 'Accounts']].map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => changeView(key)} className={`border-b-2 pb-3 text-sm font-semibold ${view === key ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{label}</button>)}
            </div>
          </div>
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 p-5 sm:flex-row sm:items-center sm:px-6">
            <label className="relative flex-1"><span className="sr-only">Search {view}</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" /><input className={`${field} w-full pl-9`} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={view === 'accounts' ? 'Search name, email or specialty' : 'Search patient, doctor or specialty'} /></label>
            <label><span className="sr-only">Filter {view}</span><select className={`${field} w-full sm:w-44`} value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}>
              <option value="all">{view === 'accounts' ? 'All roles' : 'All statuses'}</option>
              {(view === 'accounts' ? [['admin', 'Admin'], ['doctor', 'Doctor'], ['patient', 'Patient']] : Object.entries(statusLabels)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
          </div>
          {loading && !data ? <p role="status" className="px-6 py-12 text-center text-sm text-slate-500">Loading dashboard…</p> : !data ? <p className="px-6 py-12 text-center text-sm text-slate-500">Dashboard data is unavailable.</p> : visible.length === 0 ? <p className="px-6 py-12 text-center text-sm text-slate-500">{search || filter !== 'all' ? 'No results match your filters.' : view === 'accounts' ? 'No active accounts found.' : 'No appointments found.'}</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-white text-[10px] font-semibold uppercase tracking-wider text-slate-400"><tr>{(view === 'accounts' ? ['Account', 'Role', 'Specialty'] : ['Patient', 'Doctor', 'Scheduled', 'Status', 'Action']).map((heading) => <th key={heading} scope="col" className="px-6 py-3">{heading}</th>)}</tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {view === 'accounts' ? visible.map((account) => (
                    <tr key={account.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4"><p className="font-semibold text-slate-800">{account.fullName}</p><p className="mt-1 text-xs text-slate-500">{account.email}</p></td>
                      <td className="px-6 py-4 text-slate-600">{account.role}</td>
                      <td className="px-6 py-4 text-slate-600">{account.specialty || '—'}</td>
                    </tr>
                  )) : visible.map((appointment) => (
                    <tr key={appointment.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-semibold text-slate-800">{appointment.patient_name}</td>
                      <td className="px-6 py-4"><p className="text-slate-700">{appointment.doctor}</p><p className="mt-1 text-xs text-slate-500">{appointment.spec || '—'}</p></td>
                      <td className="whitespace-nowrap px-6 py-4 text-slate-600">{new Date(appointment.scheduled_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td>
                      <td className="px-6 py-4">
                        <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusColors[appointment.stored_status] || 'bg-slate-100 text-slate-700 ring-slate-200'}`}>
                          {statusLabels[appointment.stored_status] || appointment.stored_status || 'Unknown'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {appointment.stored_status === 'pending' ? (
                          <button type="button" onClick={() => confirmAppointment(appointment)} disabled={loading || Boolean(updatingId) || Boolean(error)} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50">
                            <Check className="h-3.5 w-3.5" />{updatingId === appointment.id ? 'Confirming…' : 'Confirm'}
                          </button>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-4 text-xs text-slate-500"><span>{filtered.length} {view === 'accounts' ? 'active accounts' : 'appointments'} · Page {currentPage} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40">Previous</button><button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40">Next</button></div></div>}
        </section>
      </main>
    </div>
  );
}
