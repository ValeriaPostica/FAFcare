export const normalizeTime = (raw) => {
  if (!raw) return '';
  let s = String(raw).trim();
  if (s.includes('T')) s = s.split('T')[1];
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!m) return s;
  let hours = Number(m[1]);
  const minutes = m[2];
  const meridiem = (m[3] || '').toUpperCase();
  if (meridiem === 'PM' && hours !== 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return `${String(hours).padStart(2, '0')}:${minutes}`;
};

export const formatTimeDisplay = (t) => {
  if (!t) return '';
  const norm = normalizeTime(t);
  const [h, m] = norm.split(':').map(Number);
  if (isNaN(h)) return t;
  const meridiem = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${meridiem}`;
};

export const todayDateInputValue = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

/* ---------- ONBOARDING QUESTIONNAIRE VALIDATION ---------- */
export const SURVEY_BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const SURVEY_FIELDS = ['fullName', 'birthDate', 'insuranceType', 'bloodType', 'allergies', 'chronicConditions'];

// Strict DD.MM.YYYY: exact format, a date that really exists, not in the future. Returns { iso } or { error }.
export const parseSurveyBirthDate = (value) => {
  const text = String(value ?? '').trim();
  if (!text) return { error: 'Enter your date of birth.' };
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text);
  if (!match) return { error: 'Use the format DD.MM.YYYY, for example 25.03.1990.' };
  const [, dd, mm, yyyy] = match;
  const day = Number(dd);
  const month = Number(mm);
  const year = Number(yyyy);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return { error: 'This date does not exist. Check the day and the month.' };
  }
  if (year < 1900) return { error: 'Enter a year from 1900 onwards.' };
  const now = new Date();
  if (date.getTime() > Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) {
    return { error: 'Date of birth cannot be in the future.' };
  }
  return { iso: `${yyyy}-${mm}-${dd}` };
};

// Auto-inserts the dots while typing: 25031990 -> 25.03.1990. Also converts a pasted 1990-03-25 / 25/03/1990.
// isDeleting stops the trailing dot from being re-added, otherwise Backspace could never remove it.
export const formatBirthDateInput = (raw, isDeleting = false) => {
  const iso = /^\s*(\d{4})[-/.](\d{2})[-/.](\d{2})\s*$/.exec(raw);
  const digits = (iso ? `${iso[3]}${iso[2]}${iso[1]}` : String(raw)).replace(/\D/g, '').slice(0, 8);
  let out = digits.slice(0, 2);
  if (digits.length > 2 || (digits.length === 2 && !isDeleting)) out += `.${digits.slice(2, 4)}`;
  if (digits.length > 4 || (digits.length === 4 && !isDeleting)) out += `.${digits.slice(4, 8)}`;
  return out;
};

export const validateSurveyField = (name, rawValue) => {
  const value = String(rawValue ?? '').trim();
  switch (name) {
    case 'fullName':
      if (!value) return 'Enter your full name.';
      if (value.length < 2) return 'Full name must be at least 2 characters.';
      return '';
    case 'birthDate':
      return parseSurveyBirthDate(value).error || '';
    case 'insuranceType':
      return value ? '' : 'Enter your medical insurance type.';
    case 'bloodType':
      if (!value) return 'Select your blood type.';
      return SURVEY_BLOOD_TYPES.includes(value) ? '' : 'Select a blood type from the list.';
    case 'allergies':
      return value ? '' : 'List your allergies, or write “None”.';
    case 'chronicConditions':
      return value ? '' : 'List your chronic conditions, or write “None”.';
    default:
      return '';
  }
};

export const validateSurvey = (data) => SURVEY_FIELDS.reduce((errors, name) => {
  const message = validateSurveyField(name, data[name]);
  return message ? { ...errors, [name]: message } : errors;
}, {});
