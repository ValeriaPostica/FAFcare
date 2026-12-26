import { query } from '../config/db.js';
import { logPatientAccess } from '../helpers/accessLog.js';
import { streamMedicalBookletPdf } from '../services/pdfService.js';
import { checkMedicationSafety } from '../utils/medicationSafety.js';

async function getBookletData(patientId) {
  const [patientResult, recordsResult, prescriptionsResult] = await Promise.all([
    query(`
       SELECT p.id, u.full_name AS full_name,
         p.birth_date, p.gender, p.address, p.insurance_type,
         p.blood_type, p.allergies, p.chronic_conditions,
         p.emergency_contact_name, p.emergency_contact_phone,
         u.email, u.phone
      FROM patients p
      JOIN users u ON u.id = p.user_id
      WHERE p.id = $1
    `, [patientId]),
    query(`
       SELECT mr.id, mr.diagnosis, mr.diagnosis_type, mr.notes, mr.recommendations, mr.created_at,
         mr.is_verified, mr.digital_signature_hash,
         mr.verified_by_doctor_id AS doctor_id,
         u.full_name AS verified_by_doctor,
         s.name AS doctor_specialty
      FROM medical_records mr
      LEFT JOIN doctors d ON d.id = mr.verified_by_doctor_id
      LEFT JOIN users u ON u.id = d.user_id
      LEFT JOIN specialties s ON s.id = d.specialty_id
      WHERE mr.patient_id = $1 AND mr.is_verified = TRUE
      ORDER BY mr.created_at DESC
    `, [patientId]),
    query(`
      SELECT pr.id, pr.medication_name, pr.dosage_instructions,
        pr.duration_days, pr.status, pr.issued_at,
        u.full_name AS doctor_name
      FROM prescriptions pr
      JOIN doctors d ON d.id = pr.doctor_id
      JOIN users u ON u.id = d.user_id
      WHERE pr.patient_id = $1 AND pr.status = 'active'
      ORDER BY pr.issued_at DESC
    `, [patientId]),
  ]);

  return {
    patient: patientResult.rows[0],
    verified_records: recordsResult.rows,
    active_prescriptions: prescriptionsResult.rows,
  };
}

async function doctorHasPatientAppointment(doctorId, patientId) {
  const { rows } = await query(
    `SELECT 1 FROM appointments
     WHERE doctor_id = $1 AND patient_id = $2
       AND status IN ('confirmed', 'completed')
     LIMIT 1`,
    [doctorId, patientId]
  );
  return Boolean(rows[0]);
}

export async function patientProfile(req, res, next) {
  try {
    const { rows } = await query(`
      SELECT p.id, p.full_name, p.birth_date, p.gender, p.address,
             p.insurance_type, p.blood_type, p.allergies, p.chronic_conditions,
             p.emergency_contact_name, p.emergency_contact_phone,
             u.email, u.phone
      FROM patients p
      JOIN users u ON u.id = p.user_id
      WHERE p.id = $1
    `, [req.params.patientId]);

    if (!rows[0]) return res.status(404).json({ error: 'Patient not found' });

    await logPatientAccess({
      user: req.user,
      patientId: req.params.patientId,
      actionType: 'VIEW_PATIENT_PROFILE',
      reason: 'Viewed patient profile',
    });
    res.json(rows[0]);
  } catch (error) { next(error); }
}

export async function records(req, res, next) {
  try {
    const { rows } = await query(`
            SELECT mr.id, mr.patient_id, mr.diagnosis, mr.diagnosis_type, mr.notes, mr.recommendations, mr.created_at,
              mr.is_verified, mr.verified_by_doctor_id, mr.digital_signature_hash,
              u.full_name AS verified_by_doctor, s.name AS doctor_specialty
            FROM medical_records mr
            LEFT JOIN doctors d ON d.id = mr.verified_by_doctor_id
            LEFT JOIN users u ON u.id = d.user_id
            LEFT JOIN specialties s ON s.id = d.specialty_id
            WHERE mr.patient_id = $1 ORDER BY mr.created_at DESC
    `, [req.params.patientId]);
    await logPatientAccess({
      user: req.user,
      patientId: req.params.patientId,
      actionType: 'VIEW_MEDICAL_RECORDS',
      reason: 'Viewed patient medical records',
    });
    res.json(rows);
  } catch (error) { next(error); }
}

export async function booklet(req, res, next) {
  try {
    const patientId = req.params.patientId;
    const bookletData = await getBookletData(patientId);
    if (!bookletData.patient) return res.status(404).json({ error: 'Patient not found' });
    await logPatientAccess({
      user: req.user,
      patientId,
      actionType: 'VIEW_MEDICAL_BOOKLET',
      reason: 'Viewed patient medical booklet',
    });
    res.json(bookletData);
  } catch (error) { next(error); }
}

export async function downloadBookletPdf(req, res, next) {
  try {
    const patientId = req.params.patientId;
    const bookletData = await getBookletData(patientId);
    if (!bookletData.patient) return res.status(404).json({ error: 'Patient not found' });

    await logPatientAccess({
      user: req.user,
      patientId,
      actionType: 'VIEW_MEDICAL_BOOKLET',
      reason: 'Downloaded patient medical booklet PDF',
    });
    streamMedicalBookletPdf(res, bookletData);
  } catch (error) { next(error); }
}

export async function auditLogs(req, res, next) {
  try {
    const { rows } = await query(`
      SELECT pal.id, pal.patient_id, pal.doctor_id, pal.accessed_at,
             pal.action_type, pal.reason,
             u.full_name AS doctor_name,
             s.name AS specialty
      FROM patient_access_logs pal
      JOIN doctors d ON d.id = pal.doctor_id
      JOIN users u ON u.id = d.user_id
      LEFT JOIN specialties s ON s.id = d.specialty_id
      WHERE pal.patient_id = $1
      ORDER BY pal.accessed_at DESC
    `, [req.user.patientId]);
    res.json(rows);
  } catch (error) { next(error); }
}

export async function createPrescription(req, res, next) {
  try {
    const { patient_id, doctor_id, medication_name, dosage_instructions, duration_days, confirmOverride } = req.body;
    if (!patient_id || !medication_name || !dosage_instructions) {
      return res.status(400).json({ error: 'patient_id, medication_name and dosage_instructions are required' });
    }
    if (doctor_id && String(doctor_id).toLowerCase() !== String(req.user.doctorId).toLowerCase()) {
      return res.status(403).json({ error: 'Doctors can create prescriptions only as themselves' });
    }
    if (!await doctorHasPatientAppointment(req.user.doctorId, patient_id)) {
      return res.status(403).json({ error: 'You can create prescriptions only for patients you have treated' });
    }

    const [patientResult, activePrescriptionsResult] = await Promise.all([
      query('SELECT allergies FROM patients WHERE id = $1', [patient_id]),
      query(
        "SELECT medication_name FROM prescriptions WHERE patient_id = $1 AND status = 'active'",
        [patient_id]
      ),
    ]);
    if (!patientResult.rows[0]) return res.status(404).json({ error: 'Patient not found' });

    const warnings = checkMedicationSafety(
      medication_name,
      patientResult.rows[0].allergies,
      activePrescriptionsResult.rows.map((prescription) => prescription.medication_name)
    );
    if (warnings.length && confirmOverride !== true) {
      return res.status(409).json({
        error: 'Medication conflict or allergy detected',
        requiresConfirmation: true,
        warnings,
      });
    }

    const { rows } = await query(`
      INSERT INTO prescriptions
        (patient_id, doctor_id, medication_name, dosage_instructions, duration_days)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, patient_id, doctor_id, medication_name, dosage_instructions,
                duration_days, status, issued_at
    `, [patient_id, req.user.doctorId, medication_name, dosage_instructions, duration_days || null]);
    res.status(201).json({ ...rows[0], ...(warnings.length ? { warnings } : {}) });
  } catch (error) { next(error); }
}

export async function createMedicalRecord(req, res, next) {
  try {
    const { patient_id, doctor_id, diagnosis, diagnosis_type, notes, recommendations } = req.body;
    if (!patient_id || !diagnosis) {
      return res.status(400).json({ error: 'patient_id and diagnosis are required' });
    }
    if (doctor_id && String(doctor_id).toLowerCase() !== String(req.user.doctorId).toLowerCase()) {
      return res.status(403).json({ error: 'Doctors can create records only as themselves' });
    }
    if (!await doctorHasPatientAppointment(req.user.doctorId, patient_id)) {
      return res.status(403).json({ error: 'You can create records only for patients you have treated' });
    }

    const { rows } = await query(`
      INSERT INTO medical_records
        (patient_id, diagnosis, diagnosis_type, notes, recommendations, is_verified, verified_by_doctor_id)
      VALUES ($1, $2, COALESCE($3, 'other'), $4, $5, TRUE, $6)
      RETURNING id, patient_id, diagnosis, diagnosis_type, notes, recommendations, created_at,
                is_verified, verified_by_doctor_id
    `, [patient_id, diagnosis, diagnosis_type || 'other', notes || null, recommendations || null, req.user.doctorId]);
    res.status(201).json(rows[0]);
  } catch (error) { next(error); }
}

export async function updateMedicalRecordRecommendations(req, res, next) {
  try {
    const { recommendations = '' } = req.body;
    const result = await query(`
      UPDATE medical_records
      SET recommendations = $3
      WHERE id = $1 AND verified_by_doctor_id = $2
      RETURNING id, patient_id, diagnosis, diagnosis_type, notes, recommendations,
                created_at, is_verified, verified_by_doctor_id
    `, [req.params.recordId, req.user.doctorId, recommendations || null]);

    if (result.rowCount === 0) {
      const { rows: recordRows } = await query(
        'SELECT 1 FROM medical_records WHERE id = $1',
        [req.params.recordId]
      );
      if (recordRows[0]) return res.status(403).json({ error: 'Medical record belongs to another doctor' });
      return res.status(404).json({ error: 'Medical record not found' });
    }
    res.json(result.rows[0]);
  } catch (error) { next(error); }
}
