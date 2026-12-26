import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Stethoscope } from 'lucide-react';
import { API_BASE_URL, createApi } from '../utils/api.js';
import { formatBirthDateInput, normalizeTime, parseSurveyBirthDate, todayDateInputValue, validateSurvey, validateSurveyField, SURVEY_FIELDS } from '../utils/validators.js';

const PATIENT_TABS = ['overview', 'appointments', 'chat', 'history', 'booklet'];
const DOCTOR_VIEWS = ['appointments', 'calendar', 'completed', 'chat'];
const routeFromHash = () => window.location.hash.replace(/^#\/?/, '');
const EMPTY_AUTH_FORM = { fullName: '', email: '', phone: '', password: '', confirmPassword: '' };
const EMPTY_PROFILE_SURVEY = { fullName: '', birthDate: '', insuranceType: '', bloodType: '', allergies: '', chronicConditions: '' };
const TERMINAL_APPOINTMENT_STATUSES = new Set(['completed', 'cancelled', 'no_show']);

export default function useAppController() {
  /* ---------- STATE ---------- */
  const [specialties, setSpecialties] = useState([]);
  const [doctorsList, setDoctorsList] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [chatUnreadCounts, setChatUnreadCounts] = useState({});
  const [chatNotification, setChatNotification] = useState(null);
  const chatUnreadCountsRef = useRef({});
  const [doctorReviews, setDoctorReviews] = useState({ rating_average: 0, rating_count: 0, reviews: [] });
  const [booklet, setBooklet] = useState(null);
  const [bookletLoading, setBookletLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [pdfPreviewHtml, setPdfPreviewHtml] = useState(null);
  const [adminRefreshing, setAdminRefreshing] = useState(false);

  const [authView, setAuthView] = useState(() => (routeFromHash() === 'register' ? 'register' : 'login'));
  const [authStep, setAuthStep] = useState('credentials');
  const [challengeId, setChallengeId] = useState('');
  const [pendingAuthUser, setPendingAuthUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState(() => (PATIENT_TABS.includes(routeFromHash()) ? routeFromHash() : 'overview'));
  const [bookletSection, setBookletSection] = useState('profile');
  const [illnessSearch, setIllnessSearch] = useState('');
  const [illnessCategory, setIllnessCategory] = useState('all');
  const [illnessDoctor, setIllnessDoctor] = useState('all');
  const [illnessYear, setIllnessYear] = useState('all');
  const [profileSurveyOpen, setProfileSurveyOpen] = useState(false);
  const [reviewAppointment, setReviewAppointment] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const [profileSurveyData, setProfileSurveyData] = useState({
    fullName: '', birthDate: '', insuranceType: '', bloodType: '', allergies: '', chronicConditions: '',
  });
  const [surveyErrors, setSurveyErrors] = useState({});
  const [surveySubmitError, setSurveySubmitError] = useState('');
  const [surveySaving, setSurveySaving] = useState(false);

  useEffect(() => {
    setSurveyErrors({});
    setSurveySubmitError('');
  }, [profileSurveyOpen]);

  const [isSymptomCheckerOpen, setIsSymptomCheckerOpen] = useState(false);
  const [symptomStep, setSymptomStep] = useState(1);
  const [selectedSymptom, setSelectedSymptom] = useState(null);
  const [symptomDuration, setSymptomDuration] = useState('1-3 days');
  const [symptomIntensity, setSymptomIntensity] = useState(5);

  const symptomCategories = [
    { id: 'fever', label: 'Fever & Feverish States', zone: 'General', keyword: 'general', desc: 'High temperature, chills, sweating' },
    { id: 'cardio', label: 'Chest Pain / Palpitations', zone: 'Chest', keyword: 'cardio', desc: 'Chest tightness, rapid or irregular heartbeat' },
    { id: 'derma', label: 'Skin Rashes / Itching', zone: 'Skin', keyword: 'derma', desc: 'Redness, skin allergies, lesions or spots' },
    { id: 'neuro', label: 'Headaches / Dizziness', zone: 'Head', keyword: 'neuro', desc: 'Migraines, temporary loss of balance' },
    { id: 'ortho', label: 'Joint & Muscle Pain', zone: 'Limbs & Back', keyword: 'ortho', desc: 'Movement difficulty, joint inflammation' },
  ];

  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [bookingStep, setBookingStep] = useState(1);
  const [selectedSpec, setSelectedSpec] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState(todayDateInputValue);
  const [selectedScheduleSlotId, setSelectedScheduleSlotId] = useState(null);
  const [scheduleSlots, setScheduleSlots] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [bookingError, setBookingError] = useState(null);

  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [selectedAppointmentToComplete, setSelectedAppointmentToComplete] = useState(null);
  const [selectedPatientProfile, setSelectedPatientProfile] = useState(null);
  const [selectedPatientBooklet, setSelectedPatientBooklet] = useState(null);
  const [recommendationDrafts, setRecommendationDrafts] = useState({});
  const [doctorView, setDoctorView] = useState(() => (DOCTOR_VIEWS.includes(routeFromHash()) ? routeFromHash() : 'appointments'));
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [calendarMode, setCalendarMode] = useState('month');
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => new Date());
  const [completionFormData, setCompletionFormData] = useState({ diagnosis: '', diagnosisType: 'other', prescription: '', notes: '' });
  const [prescriptionSafetyWarnings, setPrescriptionSafetyWarnings] = useState([]);
  const [pendingPrescriptionPayload, setPendingPrescriptionPayload] = useState(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [notification, setNotification] = useState(null);
  const [formData, setFormData] = useState(EMPTY_AUTH_FORM);
  const [otp, setOtp] = useState('');
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    if (!notification) return undefined;
    const timer = window.setTimeout(() => setNotification(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notification]);

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const appointmentHasPassed = (appointment) => {
    const scheduledTime = new Date(`${appointment.date}T${appointment.time || '00:00'}`).getTime();
    return Number.isFinite(scheduledTime) && scheduledTime < currentTime;
  };
  const appointmentStatusLabel = (appointment) => {
    const status = String(appointment.status || 'scheduled').toLowerCase();
    if (status === 'completed') return 'Completed';
    if (status === 'cancelled') return 'Cancelled';
    if (status === 'no_show') return 'No show';
    if (appointmentHasPassed(appointment)) return 'Past (Missed/Unmarked)';
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const availableTimeSlots = scheduleSlots.filter((slot) => String(slot.date).slice(0, 10) === selectedDate);

  const clearAuthForm = useCallback(() => {
    setFormData(EMPTY_AUTH_FORM);
    setOtp('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setNotification(null);
  }, []);

  const resetAuthFlow = useCallback(() => {
    clearAuthForm();
    setAuthStep('credentials');
    setChallengeId('');
    setPendingAuthUser(null);
  }, [clearAuthForm]);

  const resetTransientForms = useCallback(() => {
    resetAuthFlow();
    setProfileSurveyOpen(false);
    setProfileSurveyData(EMPTY_PROFILE_SURVEY);
    setSurveyErrors({});
    setSurveySubmitError('');
    setReviewAppointment(null);
    setReviewRating(5);
    setReviewComment('');
    setCompletionFormData({ diagnosis: '', diagnosisType: 'other', prescription: '', notes: '' });
    setPrescriptionSafetyWarnings([]);
    setPendingPrescriptionPayload(null);
    setRecommendationDrafts({});
    setIllnessSearch('');
    setIllnessCategory('all');
    setIllnessDoctor('all');
    setIllnessYear('all');
    setIsBookingOpen(false);
    setBookingStep(1);
    setSelectedSpec(null);
    setSelectedDoctor(null);
    setSelectedDate(todayDateInputValue());
    setSelectedScheduleSlotId(null);
    setScheduleSlots([]);
    setBookingError(null);
    setIsSymptomCheckerOpen(false);
    setSymptomStep(1);
    setSelectedSymptom(null);
    setSymptomDuration('1-3 days');
    setSymptomIntensity(5);
    setIsCompleteModalOpen(false);
    setSelectedAppointmentToComplete(null);
    setSelectedPatientProfile(null);
    setSelectedPatientBooklet(null);
    setPdfPreviewHtml(null);
    setChatNotification(null);
    chatUnreadCountsRef.current = {};
    setChatUnreadCounts({});
  }, [resetAuthFlow]);

  /* ---------- API ---------- */
  const api = useMemo(() => createApi(() => {
    resetTransientForms();
    setCurrentUser(null);
  }), [resetTransientForms]);

  useEffect(() => {
    let active = true;
    api('/auth/me', { silent: true })
      .then((response) => {
        if (active && response?.user) {
          setCurrentUser({ ...response.user, avatarColor: 'bg-emerald-600' });
          if (response.needsOnboarding) {
            setProfileSurveyData({ ...EMPTY_PROFILE_SURVEY, fullName: response.user.fullName });
            setProfileSurveyOpen(true);
          }
        }
      })
      .catch((error) => {
        if (active) setNotification(`Session could not be restored: ${error.message}`);
      });

    return () => { active = false; };
  }, [api]);

  useEffect(() => {
    if (!currentUser || !['patient', 'doctor'].includes(currentUser.role?.toLowerCase())) {
      chatUnreadCountsRef.current = {};
      setChatUnreadCounts({});
      return undefined;
    }

    let active = true;
    let timer;
    const refreshUnreadCounts = async () => {
      try {
        const rows = await api('/chat/unread');
        if (!active) return;
        const nextCounts = Object.fromEntries(
          rows
            .filter((row) => Number(row.unread_count) > 0)
            .map((row) => [row.appointment_id, Number(row.unread_count)])
        );
        const previousCounts = chatUnreadCountsRef.current;
        const newUnreadChats = Object.entries(nextCounts)
          .filter(([appointmentId, count]) => count > (previousCounts[appointmentId] || 0));
        const newUnreadMessages = newUnreadChats.reduce(
          (total, [appointmentId, count]) => total + count - (previousCounts[appointmentId] || 0),
          0
        );

        chatUnreadCountsRef.current = nextCounts;
        setChatUnreadCounts(nextCounts);
        if (newUnreadMessages > 0) {
          setChatNotification(
            `${newUnreadMessages} new message${newUnreadMessages === 1 ? '' : 's'} in ${newUnreadChats.length} chat${newUnreadChats.length === 1 ? '' : 's'}.`
          );
        }
      } catch (error) {
        if (active) setChatNotification(`Chat notifications unavailable: ${error.message}`);
      } finally {
        if (active) timer = setTimeout(refreshUnreadCounts, 3000);
      }
    };

    refreshUnreadCounts();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [currentUser?.id, currentUser?.role, api]);

  useEffect(() => {
    if (!chatNotification) return undefined;
    const timer = setTimeout(() => setChatNotification(null), 6000);
    return () => clearTimeout(timer);
  }, [chatNotification]);

  const markChatAsReadInNavigation = useCallback((appointmentId) => {
    const nextCounts = { ...chatUnreadCountsRef.current };
    delete nextCounts[appointmentId];
    chatUnreadCountsRef.current = nextCounts;
    setChatUnreadCounts(nextCounts);
  }, []);

  const handleLogout = async () => {
    let logoutError;
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch (error) {
      logoutError = error;
    }
    resetTransientForms();
    setAuthView('login');
    setCurrentUser(null);
    if (logoutError) setNotification(`Logout request failed: ${logoutError.message}`);
  };

  const loadAppointments = useCallback(async (user = currentUser) => {
    if (!user) return;
    const query = user.role === 'Doctor' ? `doctor_id=${user.doctor_id}` : user.role === 'Patient' ? `patient_id=${user.patient_id}` : '';
    const rows = await api(`/appointments?${query}`);
    setAppointments(rows.map((row) => ({
      ...row,
      patientName: row.patient_name,
      date: row.scheduled_at.slice(0, 10),
      time: row.scheduled_at.slice(11, 16),
      location: row.office_room || 'FAFCare clinic',
      status: row.status ? row.status.charAt(0).toUpperCase() + row.status.slice(1).toLowerCase() : 'Scheduled',
    })));
  }, [currentUser]);

  /* ---------- EFFECTS ---------- */
  useEffect(() => {
    Promise.all([api('/specialties'), api('/doctors')])
      .then(([remoteSpecialties, remoteDoctors]) => {
        setSpecialties(remoteSpecialties.map((spec) => ({ ...spec, icon: spec.name.toLowerCase().includes('heart') ? Heart : Stethoscope })));
        setDoctorsList(remoteDoctors.map((doctor) => ({ ...doctor, specId: doctor.spec_id })));
      })
      .catch((error) => setNotification(`API unavailable: ${error.message}`));
  }, []);

  useEffect(() => { loadAppointments().catch(() => {}); }, [loadAppointments]);

  /* ---------- BROWSER HISTORY (Back / Forward) ---------- */
  const isAuthenticated = Boolean(currentUser);
  const routeKey = !currentUser
    ? (authStep === 'mfa' ? 'verify' : authView)
    : currentUser.role === 'Doctor' ? doctorView
    : currentUser.role === 'Patient' ? activeTab
    : 'dashboard';
  const lastRoute = useRef({ authenticated: null });

  // App state -> URL. Moving between pages pushes a history entry; signing in/out only replaces the
  // current one so Back never returns to the login or verification screen of a finished session.
  useEffect(() => {
    const hash = `#/${routeKey}`;
    const sameSession = lastRoute.current.authenticated === isAuthenticated;
    lastRoute.current = { authenticated: isAuthenticated };
    if (window.location.hash === hash) return;
    window.history[sameSession ? 'pushState' : 'replaceState'](null, '', hash);
  }, [routeKey, isAuthenticated]);

  // URL -> app state (browser Back / Forward buttons).
  useEffect(() => {
    const onPopState = () => {
      const key = routeFromHash();
      // Overlays are not pages: close them so they don't linger on top of the page we navigate to.
      setIsBookingOpen(false);
      setIsSymptomCheckerOpen(false);
      setPdfPreviewHtml(null);
      setSelectedPatientProfile(null);
      setSelectedPatientBooklet(null);
      setIsCompleteModalOpen(false);
      setReviewAppointment(null);

      let handled = false;
      if (!currentUser) {
        if (key === 'login' || key === 'register') {
          setAuthView(key);
          resetAuthFlow();
          setSurveyErrors({});
          setSurveySubmitError('');
          handled = true;
        } else if (key === 'verify' && challengeId) {
          clearAuthForm();
          setAuthStep('mfa');
          handled = true;
        }
      } else if (currentUser.role === 'Doctor' && DOCTOR_VIEWS.includes(key)) {
        setDoctorView(key);
        handled = true;
      } else if (currentUser.role === 'Patient' && PATIENT_TABS.includes(key)) {
        setActiveTab(key);
        handled = true;
      }
      // A URL that doesn't belong to the current session (e.g. #/login after signing in): keep the page shown.
      if (!handled) window.history.replaceState(null, '', `#/${routeKey}`);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [currentUser, challengeId, routeKey, resetAuthFlow, clearAuthForm]);

  useEffect(() => {
    if (bookingStep !== 3 || !selectedDoctor) {
      setScheduleSlots([]);
      return;
    }

    let active = true;
    setScheduleLoading(true);
    setBookingError(null);
    api(`/doctors/${selectedDoctor.id}/schedules`)
      .then((slots) => {
        if (!active) return;
        setScheduleSlots(slots);
        const firstSlot = slots[0];
        if (firstSlot) {
          setSelectedDate(String(firstSlot.date).slice(0, 10));
        }
        setSelectedScheduleSlotId(firstSlot?.id || null);
      })
      .catch((error) => {
        if (active) setBookingError(`Available times could not be loaded: ${error.message}`);
      })
      .finally(() => {
        if (active) setScheduleLoading(false);
      });

    return () => { active = false; };
  }, [selectedDoctor?.id, bookingStep]);

  useEffect(() => {
    if (currentUser?.role !== 'Doctor') {
      setDoctorReviews({ rating_average: 0, rating_count: 0, reviews: [] });
      return;
    }
    api('/doctor/reviews', { silent: true })
      .then((data) => {
        setDoctorReviews({
          rating_average: data?.rating_average ?? 0,
          rating_count: data?.rating_count ?? 0,
          reviews: Array.isArray(data?.reviews) ? data.reviews : [],
        });
      })
      .catch(() => setDoctorReviews({ rating_average: 0, rating_count: 0, reviews: [] }));
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser?.patient_id) {
      setBooklet(null);
      setAuditLogs([]);
      return;
    }
    setBookletLoading(true);
    Promise.all([
      api(`/patient/booklet/${currentUser.patient_id}`, { silent: true }),
      api('/patient/audit-logs', { silent: true }),
    ])
      .then(([bookletData, logs]) => {
        setBooklet(bookletData || null);
        setAuditLogs(Array.isArray(logs) ? logs : []);
      })
      .catch(() => { setBooklet(null); setAuditLogs([]); })
      .finally(() => setBookletLoading(false));
  }, [currentUser]);

  /* ---------- HANDLERS ---------- */
  const handleAuthViewSwitch = (view) => {
    setAuthView(view);
    resetAuthFlow();
    setSurveyErrors({});
    setSurveySubmitError('');
  };

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });
  const handleProfileSurveyChange = (e) => {
    const input = e.target;
    const { name } = input;
    let { value } = input;
    if (name === 'birthDate') {
      const isDeleting = String(e.nativeEvent?.inputType || '').startsWith('delete');
      const caret = input.selectionStart ?? value.length;
      const digitsBeforeCaret = value.slice(0, caret).replace(/\D/g, '').length;
      const typedAtEnd = caret >= value.length;
      value = formatBirthDateInput(value, isDeleting);
      if (!typedAtEnd) {
        // Editing in the middle: put the caret back next to the same digit once the dots are re-inserted.
        let seen = 0;
        let position = 0;
        while (position < value.length && seen < digitsBeforeCaret) {
          if (/\d/.test(value[position])) seen += 1;
          position += 1;
        }
        requestAnimationFrame(() => input.setSelectionRange(position, position));
      }
    }
    setProfileSurveyData((prev) => ({ ...prev, [name]: value }));
    setSurveySubmitError('');
    // Once a field is flagged, re-check it on every keystroke so the message clears as soon as it is fixed.
    setSurveyErrors((prev) => {
      if (!prev[name]) return prev;
      const message = validateSurveyField(name, value);
      if (message) return { ...prev, [name]: message };
      const { [name]: _removed, ...rest } = prev;
      return rest;
    });
  };

  // Check a field when the user leaves it, but only if they typed something (empty fields are reported on submit).
  const handleProfileSurveyBlur = (e) => {
    const { name, value } = e.target;
    if (!String(value).trim()) return;
    const message = validateSurveyField(name, value);
    setSurveyErrors((prev) => {
      if (message) return { ...prev, [name]: message };
      if (!prev[name]) return prev;
      const { [name]: _removed, ...rest } = prev;
      return rest;
    });
  };

  const handleProfileSurveySubmit = async (e) => {
    e.preventDefault();
    if (surveySaving) return;
    const form = e.currentTarget;

    const errors = validateSurvey(profileSurveyData);
    const firstInvalid = SURVEY_FIELDS.find((name) => errors[name]);
    setSurveyErrors(errors);
    if (firstInvalid) {
      setSurveySubmitError('');
      form.elements[firstInvalid]?.focus();
      return;
    }

    setSurveySaving(true);
    setSurveySubmitError('');
    try {
      const birthDate = parseSurveyBirthDate(profileSurveyData.birthDate).iso;
      const payload = Object.fromEntries(
        SURVEY_FIELDS.map((name) => [name, String(profileSurveyData[name]).trim()]),
      );
      await api(`/patients/${currentUser.patient_id}/profile`, {
        method: 'PATCH',
        body: JSON.stringify({ ...payload, birthDate }),
      });
      const updatedBooklet = await api(`/patient/booklet/${currentUser.patient_id}`, { silent: true });
      setBooklet(updatedBooklet || booklet);
      setCurrentUser({ ...currentUser, fullName: payload.fullName });
      setProfileSurveyOpen(false);
      setProfileSurveyData(EMPTY_PROFILE_SURVEY);
      setSurveyErrors({});
      setSurveySubmitError('');
    } catch (error) {
      // The questionnaire screen has no toast, so show the server error inside the form.
      setSurveySubmitError(error?.message || 'Your profile could not be saved. Please try again.');
    } finally {
      setSurveySaving(false);
    }
  };

  const handleSavePatientProfile = async (profile) => {
    const response = await api(`/patients/${currentUser.patient_id}/profile`, {
      method: 'PATCH',
      body: JSON.stringify(profile),
    });
    const updatedUser = {
      ...currentUser,
      fullName: response.profile.full_name,
      phone: response.profile.phone,
    };
    setCurrentUser(updatedUser);
    setBooklet((previous) => ({
      ...previous,
      patient: { ...(previous?.patient || {}), ...response.profile },
    }));
    setNotification('Your profile was updated successfully.');
  };

  const handleSaveDoctorProfile = async (profile) => {
    const response = await api(`/doctors/${currentUser.doctor_id}/profile`, {
      method: 'PATCH',
      body: JSON.stringify(profile),
    });
    const updatedUser = {
      ...currentUser,
      fullName: response.profile.full_name,
      phone: response.profile.phone,
      specialty: response.profile.specialty,
      specialtyId: response.profile.specialtyId,
      officeRoom: response.profile.officeRoom,
    };
    setCurrentUser(updatedUser);
    setDoctorsList((previous) => previous.map((doctor) => (
      doctor.id === currentUser.doctor_id
        ? {
          ...doctor,
          name: response.profile.full_name,
          spec: response.profile.specialty,
          spec_id: response.profile.specialtyId,
          specId: response.profile.specialtyId,
          office_room: response.profile.officeRoom,
          location: response.profile.officeRoom || 'FAFCare clinic',
        }
        : doctor
    )));
    setNotification('Your profile was updated successfully.');
    try {
      await loadAppointments(updatedUser);
    } catch (error) {
      setNotification(`Profile saved, but appointments could not be refreshed: ${error.message}`);
    }
  };

  const handleSubmitReview = async (event) => {
    event.preventDefault();
    try {
      await api(`/doctors/${reviewAppointment.doctor_id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ appointment_id: reviewAppointment.id, rating: reviewRating, comment: reviewComment }),
      });
      await loadAppointments(currentUser);
      setReviewAppointment(null);
      setReviewComment('');
      setReviewRating(5);
      setNotification('Thank you. Your review was submitted.');
    } catch (error) { setNotification(`Review could not be submitted: ${error.message}`); }
  };

  const handleSubmitAuth = async (e) => {
    e.preventDefault();
    try {
      const isRegistration = authView === 'register';
      let authResponse;

      if (authView === 'register') {
        if (formData.password !== formData.confirmPassword) {
          alert('Passwords do not match!');
          return;
        }
        authResponse = await api('/auth/register', { method: 'POST', body: JSON.stringify(formData) });
      } else {
        authResponse = await api('/auth/login-step1', { method: 'POST', body: JSON.stringify({ email: formData.email, password: formData.password }) });
      }

      if (authResponse.user && !authResponse.challengeId) {
        completeAuthentication(authResponse, isRegistration);
        if (isRegistration) setFormData({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' });
        return;
      }

      setChallengeId(authResponse.challengeId);
      setPendingAuthUser(authResponse.user);
      clearAuthForm();
      setAuthStep('mfa');
      setNotification(authResponse.otp ? `Development OTP: ${authResponse.otp}` : 'Enter the 6-digit verification code to finish signing in.');
    } catch (error) { setNotification(error.message); }
  };

  const completeAuthentication = (authResponse, isRegistration, needsOnboarding = false) => {
    resetTransientForms();
    setAuthView('login');
    const authenticatedUser = { ...authResponse.user, avatarColor: 'bg-emerald-600' };
    setCurrentUser(authenticatedUser);
    if (isRegistration || needsOnboarding) {
      setProfileSurveyData({ ...EMPTY_PROFILE_SURVEY, fullName: authResponse.user.fullName });
      setProfileSurveyOpen(true);
    } else {
      setActiveTab('overview');
    }
  };

  const handleGoogleLogin = async (credentialResponse) => {
    if (!credentialResponse?.credential) {
      setNotification('Google sign-in did not return a credential. Please try again.');
      return;
    }

    try {
      const authResponse = await api('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ credential: credentialResponse.credential }),
      });
      if (!authResponse.user) throw new Error('Google sign-in did not return a user.');
      completeAuthentication(authResponse, false, authResponse.isNewUser || authResponse.needsOnboarding);
    } catch (error) {
      setNotification(`Google sign-in failed: ${error.message}`);
    }
  };

  const handleVerifyMfa = async (e) => {
    e.preventDefault();
    try {
      const authResponse = await api('/auth/verify-mfa', { method: 'POST', body: JSON.stringify({ challengeId, otp }) });
      completeAuthentication(authResponse, authView === 'register');
    } catch (error) { setNotification(error.message); }
  };

  const handleResendMfa = async () => {
    try {
      const response = await api('/auth/resend-mfa', { method: 'POST', body: JSON.stringify({ challengeId }) });
      setChallengeId(response.challengeId);
      setOtp('');
      setNotification(response.otp ? `Development OTP: ${response.otp}` : 'A new verification code was generated.');
    } catch (error) { setNotification(error.message); }
  };

  const handleViewPatientProfile = async (appointment) => {
    try {
      const [profile, medicalBooklet] = await Promise.all([
        api(`/patients/${appointment.patient_id}`, { silent: true }),
        api(`/patient/booklet/${appointment.patient_id}`, { silent: true }),
      ]);
      setSelectedPatientProfile(profile || {});
      setSelectedPatientBooklet(medicalBooklet || { verified_records: [], active_prescriptions: [] });
      setRecommendationDrafts(Object.fromEntries(
        ((medicalBooklet?.verified_records) || []).map((record) => [record.id, record.recommendations || '']),
      ));
    } catch (error) {
      setNotification(`Patient profile unavailable: ${error.message}`);
    }
  };

  const handleRecommendationSave = async (recordId) => {
    try {
      const updatedRecord = await api(`/medical-records/${recordId}/recommendations`, {
        method: 'PATCH',
        body: JSON.stringify({ recommendations: recommendationDrafts[recordId] || '' }),
      });
      setSelectedPatientBooklet((bookletData) => ({
        ...bookletData,
        verified_records: (bookletData?.verified_records || []).map((record) => record.id === recordId ? updatedRecord : record),
      }));
      setNotification('Recommendation updated successfully.');
    } catch (error) {
      setNotification(`Recommendation could not be updated: ${error.message}`);
    }
  };

// Finish booking
const handleConfirmBooking = async () => {
  setBookingError(null);
  const selectedSlot = availableTimeSlots.find((slot) => slot.id === selectedScheduleSlotId);
  if (!selectedSlot) {
    setBookingError('Select an available time slot.');
    return;
  }

  const requestedDateTime = new Date(`${selectedDate}T${normalizeTime(selectedSlot.start_time)}`);
  if (Number.isNaN(requestedDateTime.getTime()) || requestedDateTime < new Date()) {
    setBookingError('Appointment date and time must be now or in the future.');
    return;
  }

  try {
    await api('/appointments', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: currentUser.patient_id,
        doctor_id: selectedDoctor.id,
        schedule_slot_id: selectedSlot.id,
        appointment_type: 'offline',
        scheduled_at: `${selectedDate}T${selectedSlot.start_time}`,
      }),
    });

    await loadAppointments(currentUser);
    setIsBookingOpen(false);
    setBookingStep(1);
    setSelectedSpec(null);
    setSelectedDoctor(null);
    setActiveTab('appointments');
    setNotification('Your appointment was booked successfully!');
  } catch (error) {
    if (error.message.includes('must be in the future') || error.message.includes('schedule slot is in the past')) {
      setBookingError('Appointment date and time must be now or in the future.');
    } else {
      setBookingError(error.message);
    }
  }
};

  const finishConsultationCompletion = async () => {
    setIsCompleteModalOpen(false);
    setSelectedAppointmentToComplete(null);
    setCompletionFormData({ diagnosis: '', diagnosisType: 'other', prescription: '', notes: '' });
    setPrescriptionSafetyWarnings([]);
    setPendingPrescriptionPayload(null);
    await loadAppointments(currentUser);
    setNotification('Consultation marked as completed and added to Medical History!');
  };

  const handleSaveConsultationCompletion = async (e) => {
    e.preventDefault();
    if (!selectedAppointmentToComplete) return;
    setPrescriptionSafetyWarnings([]);
    setPendingPrescriptionPayload(null);
    if (selectedAppointmentToComplete.status === 'Completed') {
      setIsCompleteModalOpen(false);
      setSelectedAppointmentToComplete(null);
      return;
    }
    if (!selectedAppointmentToComplete.consultationSaved) {
      try {
        await api('/medical-records', {
          method: 'POST',
          body: JSON.stringify({
            patient_id: selectedAppointmentToComplete.patient_id,
            doctor_id: currentUser.doctor_id,
            diagnosis: completionFormData.diagnosis,
            diagnosis_type: completionFormData.diagnosisType,
            notes: completionFormData.notes,
          }),
        });
      } catch (err) {
        setNotification(`Consultation saved locally, but medical record was not stored: ${err.message}`);
      }
      await api(`/appointments/${selectedAppointmentToComplete.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'completed',
          diagnosis: completionFormData.diagnosis,
          prescription: completionFormData.prescription,
          notes: completionFormData.notes,
        }),
      });
      setSelectedAppointmentToComplete({ ...selectedAppointmentToComplete, consultationSaved: true });
    }
    if (completionFormData.prescription?.trim() && currentUser.doctor_id && selectedAppointmentToComplete.patient_id) {
      const prescriptionPayload = {
        patient_id: selectedAppointmentToComplete.patient_id,
        doctor_id: currentUser.doctor_id,
        medication_name: completionFormData.prescription.trim(),
        dosage_instructions: 'Follow the instructions provided by your doctor.',
      };
      try {
        await api('/prescriptions', {
          method: 'POST',
          body: JSON.stringify(prescriptionPayload),
        });
      } catch (err) {
        if (err.status === 409 && err.data?.requiresConfirmation === true && Array.isArray(err.data.warnings)) {
          setPendingPrescriptionPayload(prescriptionPayload);
          setPrescriptionSafetyWarnings(err.data.warnings);
          return;
        }
        setNotification(`Consultation saved, but prescription was not stored: ${err.message}`);
      }
    }
    await finishConsultationCompletion();
  };

  const handlePrescriptionOverride = async () => {
    if (!pendingPrescriptionPayload) return;
    try {
      await api('/prescriptions', {
        method: 'POST',
        body: JSON.stringify({ ...pendingPrescriptionPayload, confirmOverride: true }),
      });
      await finishConsultationCompletion();
    } catch (err) {
      setNotification(`Prescription could not be saved: ${err.message}`);
    }
  };

  const dismissPrescriptionSafetyWarning = () => {
    setPrescriptionSafetyWarnings([]);
    setPendingPrescriptionPayload(null);
  };

  const handleProceedToBookingFromSymptom = () => {
    if (!selectedSymptom) return;
    const matchedSpec = specialties.find(spec => spec.name.toLowerCase().includes(selectedSymptom.keyword)) || specialties[0];
    setSelectedSpec(matchedSpec);
    setIsSymptomCheckerOpen(false);
    setBookingStep(2);
    setIsBookingOpen(true);
    setSymptomStep(1);
    setSelectedSymptom(null);
  };

  const handleAdminRefresh = async () => {
    setAdminRefreshing(true);
    try {
      await loadAppointments(currentUser);
    } catch (err) {
      setNotification(`Refresh failed: ${err.message}`);
    } finally {
      setTimeout(() => setAdminRefreshing(false), 600);
    }
  };

  /* ---------- DERIVED ---------- */
  const userAppointments = appointments.filter((appointment) =>
    String(appointment.patient_id) === String(currentUser?.patient_id)
  );
  const upcomingAppointments = userAppointments.filter((appointment) =>
    !appointmentHasPassed(appointment) &&
    !TERMINAL_APPOINTMENT_STATUSES.has(String(appointment.status).toLowerCase())
  );
  const pastAppointments = userAppointments
    .filter((appointment) =>
      appointmentHasPassed(appointment) ||
      TERMINAL_APPOINTMENT_STATUSES.has(String(appointment.status).toLowerCase())
    )
    .sort((left, right) => (
      new Date(`${right.date}T${right.time || '00:00'}`) -
      new Date(`${left.date}T${left.time || '00:00'}`)
    ));
  const bookletRecords = booklet?.verified_records || [];
  const activePrescriptions = booklet?.active_prescriptions || [];
  const bookletPatient = booklet?.patient || {};
  const formatDate = (value) => value ? new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }) : 'Not recorded';

  const getIllnessCategory = (record) => {
    if (record.diagnosis_type) return String(record.diagnosis_type).toLowerCase();
    if (record.category) return String(record.category).toLowerCase();
    const text = `${record.diagnosis || ''} ${record.notes || ''} ${record.recommendations || ''}`.toLowerCase();
    if (/chronic|hypertension|diabetes|asthma|arthritis|migraine/.test(text)) return 'chronic';
    if (/acute|infection|sinusitis|fever|flu|injury|pain/.test(text)) return 'acute';
    return 'other';
  };
  const filteredIllnessRecords = bookletRecords.filter((record) => {
    const searchText = `${record.diagnosis || ''} ${record.notes || ''} ${record.recommendations || ''} ${record.verified_by_doctor || ''}`.toLowerCase();
    const matchesSearch = searchText.includes(illnessSearch.trim().toLowerCase());
    const matchesCategory = illnessCategory === 'all' || getIllnessCategory(record) === illnessCategory;
    const matchesDoctor = illnessDoctor === 'all' || record.doctor_specialty === illnessDoctor;
    const matchesYear = illnessYear === 'all' || String(new Date(record.created_at).getFullYear()) === illnessYear;
    return matchesSearch && matchesCategory && matchesDoctor && matchesYear;
  });
  const illnessYears = [...new Set(bookletRecords.map((record) => new Date(record.created_at).getFullYear()).filter(Boolean))].sort((a, b) => b - a);
  const illnessDoctorSpecialties = [...new Set(bookletRecords.map((record) => record.doctor_specialty).filter(Boolean))].sort();

  const openMedicalBookletPdf = async (showPreview = true) => {
    const latestBooklet = currentUser?.patient_id
      ? await api(`/patient/booklet/${currentUser.patient_id}`, { silent: true }).catch(() => booklet)
      : booklet;
    const latestPatient = latestBooklet?.patient || bookletPatient;
    const latestRecords = latestBooklet?.verified_records || bookletRecords;
    const latestPrescriptions = latestBooklet?.active_prescriptions || activePrescriptions;
    const escapeHtml = (value) => String(value ?? 'Not recorded').replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]);
    const patientName = latestPatient.full_name || currentUser.fullName;
    const records = latestRecords.map((r) => `
      <article class="record"><div class="record-heading"><strong>${escapeHtml(r.diagnosis)}</strong><span>${escapeHtml(formatDate(r.created_at))}</span></div>
        ${r.verified_by_doctor ? `<p class="muted">Doctor: ${escapeHtml(r.verified_by_doctor)}</p>` : ''}
        ${r.notes ? `<p><b>Notes:</b> ${escapeHtml(r.notes)}</p>` : ''}
        ${r.recommendations ? `<p><b>Recommendations:</b> ${escapeHtml(r.recommendations)}</p>` : ''}
      </article>`).join('') || '<p class="muted">No verified medical records.</p>';
    const prescriptions = latestPrescriptions.map((p) => `
      <article class="record"><div class="record-heading"><strong>${escapeHtml(p.medication_name)}</strong><span>Active</span></div>
        <p>${escapeHtml(p.dosage_instructions)}</p><p class="muted">${escapeHtml(p.duration_days ? `${p.duration_days} days` : 'Continuous')}${p.doctor_name ? ` • Issued by ${escapeHtml(p.doctor_name)}` : ''}</p>
      </article>`).join('') || '<p class="muted">No active prescriptions.</p>';
    const bookletHtml = `<!doctype html><html><head><title>FAFCare Medical Booklet - ${escapeHtml(patientName)}</title><style>
      *{box-sizing:border-box}body{margin:0;background:#f1f5f9;color:#172b2d;font-family:Arial,sans-serif;line-height:1.45}.page{max-width:850px;margin:28px auto;background:#fff;padding:42px;box-shadow:0 4px 20px #0f172a1a}.cover{background:#103f42;color:#fff;padding:28px 32px;border-radius:14px;margin-bottom:24px}.eyebrow{color:#b8e3dc;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase}.cover h1{font-size:30px;margin:7px 0 24px}.holder{border-top:1px solid #ffffff33;padding-top:18px}.holder-label{color:#b8e3dc;font-size:10px;text-transform:uppercase;letter-spacing:1px}.holder strong{display:block;font-size:20px;margin-top:3px}.meta{color:#d8f3ee;font-size:12px;margin-top:10px}.section{border-top:2px solid #0f766e;margin-top:24px;padding-top:16px}.section h2{font-size:20px;margin:0 0 14px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.field{border-bottom:1px solid #e2e8f0;padding-bottom:8px}.label{color:#64748b;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.7px}.value{font-weight:700;margin-top:3px}.record{border:1px solid #dbe4e5;border-left:4px solid #10b981;border-radius:8px;padding:12px 14px;margin:10px 0}.record-heading{display:flex;justify-content:space-between;gap:16px}.record-heading span,.muted{color:#64748b;font-size:12px}.record p{margin:7px 0 0;font-size:13px}@media print{body{background:#fff}.page{margin:0;max-width:none;box-shadow:none;padding:20px}.cover{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
    </style></head><body><main class="page"><section class="cover"><div class="eyebrow">Republic of Moldova • FAFcare Health System</div><div class="eyebrow" style="margin-top:20px">Electronic Health Passport & Record</div><h1>Individual Medical Booklet</h1><div class="holder"><div class="holder-label">Authorized holder</div><strong>${escapeHtml(patientName)}</strong><div class="meta">Patient ID: PAT-${escapeHtml(String(latestPatient.id || currentUser.patient_id).slice(0, 8))} • Signed & secured</div></div></section>
      <section class="section"><h2>Patient Personal Record</h2><div class="grid"><div class="field"><div class="label">Full name</div><div class="value">${escapeHtml(patientName)}</div></div><div class="field"><div class="label">Date of birth</div><div class="value">${escapeHtml(formatDate(latestPatient.birth_date))}</div></div><div class="field"><div class="label">Medical insurance</div><div class="value">${escapeHtml(latestPatient.insurance_type)}</div></div><div class="field"><div class="label">Blood type / Rh</div><div class="value">${escapeHtml(latestPatient.blood_type)}</div></div><div class="field"><div class="label">Known allergies</div><div class="value">${escapeHtml(latestPatient.allergies || 'None recorded')}</div></div><div class="field"><div class="label">Chronic conditions</div><div class="value">${escapeHtml(latestPatient.chronic_conditions || 'None recorded')}</div></div></div></section>
      <section class="section"><h2>Illness History & Diagnoses</h2>${records}</section><section class="section"><h2>Active Prescriptions</h2>${prescriptions}</section></main></body></html>`;
    if (showPreview) setPdfPreviewHtml(bookletHtml);
    return bookletHtml;
  };

  const downloadMedicalBookletPdf = async (targetPatientId) => {
    const patientId = typeof targetPatientId === 'string' ? targetPatientId : currentUser?.patient_id;
    if (!patientId || !currentUser) {
      setNotification('Unable to download the medical booklet: authentication is required.');
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/patient/booklet/${patientId}/pdf`,
        { credentials: 'include' }
      );
      if (!response.ok) {
        let errorMessage = 'PDF download failed';
        try {
          const errorBody = await response.json();
          errorMessage = errorBody.error || errorMessage;
        } catch {
          errorMessage = `${errorMessage} (${response.status})`;
        }
        throw new Error(errorMessage);
      }

      const pdfBlob = await response.blob();
      const objectUrl = URL.createObjectURL(pdfBlob);
      const downloadLink = document.createElement('a');
      downloadLink.href = objectUrl;
      downloadLink.download = `FAFcare_Medical_Booklet_${patientId}.pdf`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      setNotification(`Medical booklet PDF could not be downloaded: ${error.message}`);
    }
  };


  return {
    specialties,
    setSpecialties,
    doctorsList,
    setDoctorsList,
    appointments,
    setAppointments,
    chatUnreadCounts,
    setChatUnreadCounts,
    chatNotification,
    setChatNotification,
    chatUnreadCountsRef,
    doctorReviews,
    setDoctorReviews,
    booklet,
    setBooklet,
    bookletLoading,
    setBookletLoading,
    auditLogs,
    setAuditLogs,
    pdfPreviewHtml,
    setPdfPreviewHtml,
    adminRefreshing,
    setAdminRefreshing,
    authView,
    setAuthView,
    authStep,
    setAuthStep,
    challengeId,
    setChallengeId,
    pendingAuthUser,
    setPendingAuthUser,
    currentUser,
    setCurrentUser,
    activeTab,
    setActiveTab,
    bookletSection,
    setBookletSection,
    illnessSearch,
    setIllnessSearch,
    illnessCategory,
    setIllnessCategory,
    illnessDoctor,
    setIllnessDoctor,
    illnessYear,
    setIllnessYear,
    profileSurveyOpen,
    setProfileSurveyOpen,
    reviewAppointment,
    setReviewAppointment,
    reviewRating,
    setReviewRating,
    reviewComment,
    setReviewComment,
    profileSurveyData,
    setProfileSurveyData,
    surveyErrors,
    setSurveyErrors,
    surveySubmitError,
    setSurveySubmitError,
    surveySaving,
    setSurveySaving,
    isSymptomCheckerOpen,
    setIsSymptomCheckerOpen,
    symptomStep,
    setSymptomStep,
    selectedSymptom,
    setSelectedSymptom,
    symptomDuration,
    setSymptomDuration,
    symptomIntensity,
    setSymptomIntensity,
    symptomCategories,
    isBookingOpen,
    setIsBookingOpen,
    bookingStep,
    setBookingStep,
    selectedSpec,
    setSelectedSpec,
    selectedDoctor,
    setSelectedDoctor,
    selectedDate,
    setSelectedDate,
    selectedScheduleSlotId,
    setSelectedScheduleSlotId,
    scheduleSlots,
    setScheduleSlots,
    scheduleLoading,
    setScheduleLoading,
    bookingError,
    setBookingError,
    isCompleteModalOpen,
    setIsCompleteModalOpen,
    selectedAppointmentToComplete,
    setSelectedAppointmentToComplete,
    selectedPatientProfile,
    setSelectedPatientProfile,
    selectedPatientBooklet,
    setSelectedPatientBooklet,
    recommendationDrafts,
    setRecommendationDrafts,
    doctorView,
    setDoctorView,
    calendarMonth,
    setCalendarMonth,
    calendarMode,
    setCalendarMode,
    selectedCalendarDate,
    setSelectedCalendarDate,
    completionFormData,
    setCompletionFormData,
    prescriptionSafetyWarnings,
    handlePrescriptionOverride,
    dismissPrescriptionSafetyWarning,
    showPassword,
    setShowPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    notification,
    setNotification,
    formData,
    setFormData,
    otp,
    setOtp,
    availableTimeSlots,
    api,
    markChatAsReadInNavigation,
    handleLogout,
    loadAppointments,
    isAuthenticated,
    routeKey,
    lastRoute,
    handleAuthViewSwitch,
    handleChange,
    handleProfileSurveyChange,
    handleProfileSurveyBlur,
    handleProfileSurveySubmit,
    handleSavePatientProfile,
    handleSaveDoctorProfile,
    handleSubmitReview,
    handleSubmitAuth,
    handleGoogleLogin,
    completeAuthentication,
    handleVerifyMfa,
    handleResendMfa,
    handleViewPatientProfile,
    handleRecommendationSave,
    handleConfirmBooking,
    handleSaveConsultationCompletion,
    handleProceedToBookingFromSymptom,
    handleAdminRefresh,
    userAppointments,
    upcomingAppointments,
    pastAppointments,
    appointmentHasPassed,
    appointmentStatusLabel,
    bookletRecords,
    activePrescriptions,
    bookletPatient,
    formatDate,
    getIllnessCategory,
    filteredIllnessRecords,
    illnessYears,
    illnessDoctorSpecialties,
    openMedicalBookletPdf,
    downloadMedicalBookletPdf,
  };
}
