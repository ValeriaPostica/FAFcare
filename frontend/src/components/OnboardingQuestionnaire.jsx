import { User, AlertCircle } from 'lucide-react';
import { inputClass, labelClass, primaryButtonClass } from '../utils/uiStyles.js';
import { FafLogo, FieldError, GlobalStyles } from './Shared.jsx';

import { SURVEY_BLOOD_TYPES } from '../utils/validators.js';

export default function OnboardingQuestionnaire({ app }) {
  const { currentUser, profileSurveyOpen, profileSurveyData, surveyErrors, surveySubmitError, surveySaving, handleProfileSurveyChange, handleProfileSurveyBlur, handleProfileSurveySubmit } = app;
  if (currentUser.role === 'Patient' && profileSurveyOpen) {
    const surveyFilled = Object.values(profileSurveyData).filter((v) => String(v).trim()).length;
    const invalidClass = 'aria-invalid:border-rose-400 aria-invalid:bg-rose-50/40 aria-invalid:hover:border-rose-400 aria-invalid:focus:border-rose-500 aria-invalid:focus:ring-rose-500/10';
    const errorCount = Object.keys(surveyErrors).length;
    const fieldA11y = (name) => ({
      'aria-invalid': surveyErrors[name] ? 'true' : undefined,
      'aria-describedby': surveyErrors[name] ? `survey-${name}-error` : undefined,
    });
    return (
      <>
        <GlobalStyles />
        <div className="relative min-h-screen fc-canvas antialiased">
          <div className="fc-field" aria-hidden="true" />
          <div className="relative z-10 flex min-h-screen items-center justify-center p-4 py-10">
            <div className="fc-rise w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200/70 bg-white fc-e3">
              <div className="fc-weave relative overflow-hidden fc-brand p-7 text-white sm:p-9">
                <div className="pointer-events-none absolute -right-10 -top-12 text-white/[0.06]"><User className="h-48 w-48" /></div>
                <div className="relative flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-[#1a1a1a] p-1.5">
                    <FafLogo className="h-full w-full" dark={false} />
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-200/90">Patient personal record</p>
                    <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">Complete your medical profile</h1>
                  </div>
                </div>
                <p className="relative mt-3 max-w-lg text-sm leading-relaxed text-emerald-100/80">This information is saved to your medical card and shown on your dashboard.</p>
                <div className="relative mt-6 flex items-center gap-3">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full rounded-full bg-emerald-400 transition-all duration-300 ease-out" style={{ width: `${(surveyFilled / 6) * 100}%` }} />
                  </div>
                  <span className="tnum text-[11px] font-semibold text-emerald-100/90">{surveyFilled} of 6</span>
                </div>
              </div>

              <form onSubmit={handleProfileSurveySubmit} noValidate className="space-y-7 p-6 sm:p-9">
                {(surveySubmitError || errorCount > 0) && (
                  <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{surveySubmitError || `Please fix the ${errorCount} highlighted ${errorCount === 1 ? 'field' : 'fields'} before saving.`}</span>
                  </div>
                )}
                <fieldset className="space-y-5">
                  <legend className="flex w-full items-center gap-3 pb-1">
                    <span className="text-sm font-semibold text-slate-900">Identity</span>
                    <span className="h-px flex-1 bg-slate-200" />
                  </legend>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className={labelClass}>Full name</label>
                      <input type="text" name="fullName" required value={profileSurveyData.fullName} onChange={handleProfileSurveyChange} onBlur={handleProfileSurveyBlur} {...fieldA11y('fullName')} autoComplete="name" className={`${inputClass} ${invalidClass}`} />
                      <FieldError id="survey-fullName-error" message={surveyErrors.fullName} />
                    </div>
                    <div>
                      <label className={labelClass}>Date of birth</label>
                      <input type="text" name="birthDate" required value={profileSurveyData.birthDate} onChange={handleProfileSurveyChange} onBlur={handleProfileSurveyBlur} {...fieldA11y('birthDate')} placeholder="DD.MM.YYYY" maxLength={10} inputMode="numeric" autoComplete="off" className={`${inputClass} ${invalidClass} tnum`} />
                      <FieldError id="survey-birthDate-error" message={surveyErrors.birthDate} />
                    </div>
                    <div>
                      <label className={labelClass}>Medical insurance</label>
                      <input type="text" name="insuranceType" required value={profileSurveyData.insuranceType} onChange={handleProfileSurveyChange} onBlur={handleProfileSurveyBlur} {...fieldA11y('insuranceType')} className={`${inputClass} ${invalidClass}`} />
                      <FieldError id="survey-insuranceType-error" message={surveyErrors.insuranceType} />
                    </div>
                  </div>
                </fieldset>

                <fieldset className="space-y-5">
                  <legend className="flex w-full items-center gap-3 pb-1">
                    <span className="text-sm font-semibold text-slate-900">Clinical baseline</span>
                    <span className="h-px flex-1 bg-slate-200" />
                  </legend>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label className={labelClass}>Blood type / Rh</label>
                      <select name="bloodType" required value={profileSurveyData.bloodType} onChange={handleProfileSurveyChange} onBlur={handleProfileSurveyBlur} {...fieldA11y('bloodType')} className={`${inputClass} ${invalidClass}`}>
                        <option value="">Select blood type</option>
                        {SURVEY_BLOOD_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                      </select>
                      <FieldError id="survey-bloodType-error" message={surveyErrors.bloodType} />
                    </div>
                    <div>
                      <label className={labelClass}>Known allergies & intolerances</label>
                      <input type="text" name="allergies" required value={profileSurveyData.allergies} onChange={handleProfileSurveyChange} onBlur={handleProfileSurveyBlur} {...fieldA11y('allergies')} placeholder="Penicillin, pollen…" className={`${inputClass} ${invalidClass}`} />
                      <FieldError id="survey-allergies-error" message={surveyErrors.allergies} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelClass}>Chronic conditions</label>
                      <textarea name="chronicConditions" required value={profileSurveyData.chronicConditions} onChange={handleProfileSurveyChange} onBlur={handleProfileSurveyBlur} {...fieldA11y('chronicConditions')} rows={3} placeholder="List ongoing conditions, or write “None”." className={`${inputClass} ${invalidClass} resize-y`} />
                      <FieldError id="survey-chronicConditions-error" message={surveyErrors.chronicConditions} />
                    </div>
                  </div>
                </fieldset>

                <button type="submit" disabled={surveySaving} className={`${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-60`}>{surveySaving ? 'Saving…' : 'Save medical profile'}</button>
              </form>
            </div>
          </div>
        </div>
      </>
    );
  }

  /* =========================================================================
     3. ADMIN DASHBOARD
     ========================================================================= */

  return null;
}
