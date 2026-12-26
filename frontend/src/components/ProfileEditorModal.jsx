import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ghostButtonClass, inputClass, labelClass, primaryButtonClass } from '../utils/uiStyles.js';

const emptyPatientProfile = {
  fullName: '',
  phone: '',
  birthDate: '',
  gender: '',
  address: '',
  insuranceType: '',
  bloodType: '',
  allergies: '',
  chronicConditions: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
};

const emptyDoctorProfile = {
  fullName: '',
  phone: '',
  specialtyId: '',
  officeRoom: '',
};

const Field = ({ label, name, value, onChange, type = 'text', required = false, multiline = false, children }) => (
  <label className="block">
    <span className={labelClass}>{label}{required ? ' *' : ''}</span>
    {children || (multiline ? (
      <textarea name={name} value={value} onChange={onChange} required={required} rows={3} className={`${inputClass} resize-y`} />
    ) : (
      <input name={name} type={type} value={value} onChange={onChange} required={required} className={inputClass} />
    ))}
  </label>
);

function patientValues(user, profile) {
  return {
    ...emptyPatientProfile,
    fullName: profile?.full_name || user.fullName || '',
    phone: profile?.phone || user.phone || '',
    birthDate: String(profile?.birth_date || '').slice(0, 10),
    gender: profile?.gender || '',
    address: profile?.address || '',
    insuranceType: profile?.insurance_type || '',
    bloodType: profile?.blood_type || '',
    allergies: profile?.allergies || '',
    chronicConditions: profile?.chronic_conditions || '',
    emergencyContactName: profile?.emergency_contact_name || '',
    emergencyContactPhone: profile?.emergency_contact_phone || '',
  };
}

function doctorValues(user) {
  return {
    ...emptyDoctorProfile,
    fullName: user.fullName || '',
    phone: user.phone || '',
    specialtyId: user.specialtyId ? String(user.specialtyId) : '',
    officeRoom: user.officeRoom || '',
  };
}

export default function ProfileEditorModal({ role, user, profile, specialties = [], onClose, onSave }) {
  const isPatient = role === 'patient';
  const [formData, setFormData] = useState(() => (
    isPatient ? patientValues(user, profile) : doctorValues(user)
  ));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setFormData(isPatient ? patientValues(user, profile) : doctorValues(user));
  }, [
    isPatient,
    user.fullName,
    user.phone,
    user.specialtyId,
    user.officeRoom,
    profile?.full_name,
    profile?.phone,
    profile?.birth_date,
    profile?.gender,
    profile?.address,
    profile?.insurance_type,
    profile?.blood_type,
    profile?.allergies,
    profile?.chronic_conditions,
    profile?.emergency_contact_name,
    profile?.emergency_contact_phone,
  ]);

  const handleChange = (event) => {
    setFormData((previous) => ({ ...previous, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = isPatient
        ? formData
        : {
          ...formData,
          specialtyId: formData.specialtyId ? Number(formData.specialtyId) : null,
        };
      await onSave(payload);
      onClose();
    } catch (saveError) {
      setError(saveError.message || 'Profile could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fc-veil fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-md">
      <section role="dialog" aria-modal="true" aria-labelledby="profile-editor-title" className="fc-rise max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200/70 bg-white fc-e3">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 bg-emerald-50/30 px-6 py-5">
          <div>
            <h2 id="profile-editor-title" className="font-display text-lg font-bold text-slate-900">Edit {isPatient ? 'patient' : 'doctor'} profile</h2>
            <p className="mt-1 text-xs text-slate-500">Update your details whenever they change.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close profile editor" className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
          {isPatient ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" name="fullName" value={formData.fullName} onChange={handleChange} required />
              <Field label="Phone" name="phone" value={formData.phone} onChange={handleChange} type="tel" />
              <Field label="Date of birth" name="birthDate" value={formData.birthDate} onChange={handleChange} type="date" required />
              <Field label="Gender" name="gender" value={formData.gender} onChange={handleChange} />
              <Field label="Medical insurance" name="insuranceType" value={formData.insuranceType} onChange={handleChange} required />
              <Field label="Address" name="address" value={formData.address} onChange={handleChange} />
              <Field label="Blood type / Rh" name="bloodType" value={formData.bloodType} onChange={handleChange} required />
              <Field label="Known allergies" name="allergies" value={formData.allergies} onChange={handleChange} required />
              <Field label="Emergency contact name" name="emergencyContactName" value={formData.emergencyContactName} onChange={handleChange} />
              <Field label="Emergency contact phone" name="emergencyContactPhone" value={formData.emergencyContactPhone} onChange={handleChange} type="tel" />
              <div className="sm:col-span-2">
                <Field label="Medical history / chronic conditions" name="chronicConditions" value={formData.chronicConditions} onChange={handleChange} required multiline />
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" name="fullName" value={formData.fullName} onChange={handleChange} required />
              <Field label="Phone" name="phone" value={formData.phone} onChange={handleChange} type="tel" />
              <Field label="Specialty" name="specialtyId" value={formData.specialtyId} onChange={handleChange}>
                <select name="specialtyId" value={formData.specialtyId} onChange={handleChange} className={inputClass}>
                  <option value="">No specialty selected</option>
                  {specialties.map((specialty) => <option key={specialty.id} value={specialty.id}>{specialty.name}</option>)}
                </select>
              </Field>
              <Field label="Office / room" name="officeRoom" value={formData.officeRoom} onChange={handleChange} />
            </div>
          )}
          <div className="flex gap-3 border-t border-slate-100 pt-5">
            <button type="button" onClick={onClose} className={`${ghostButtonClass} flex-1`}>Cancel</button>
            <button type="submit" disabled={saving} className={`${primaryButtonClass} flex-1 disabled:cursor-not-allowed disabled:opacity-60`}>
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
