import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { parse } from 'csv-parse/sync';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../');
const dataDir = path.join(root, 'data');
const defaultPassword = process.env.SEED_PASSWORD || 'Password123!';

const patientPassword = (patientId) => `${defaultPassword}-Patient-${patientId}!`;
const doctorPassword = (doctorId) => `${defaultPassword}-Doctor-${doctorId}!`;
const adminPassword = () => `${defaultPassword}-Admin!`;

function uuidFor(type, value) {
  const hex = crypto.createHash('sha1').update(`${type}:${value}`).digest('hex').slice(0, 32).split('');
  hex[12] = '5';
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8).join('')}-${hex.slice(8, 12).join('')}-${hex.slice(12, 16).join('')}-${hex.slice(16, 20).join('')}-${hex.slice(20).join('')}`;
}

async function csvRows(name) {
  const text = await fs.readFile(path.join(dataDir, name), 'utf8');
  const lines = text.split(/\r?\n/).filter(Boolean);
  const headerLine = lines.shift();
  const headers = headerLine.split(headerLine.includes(';') ? ';' : ',').map((value) => value.trim());
  return lines.map((line) => {
    let normalized = line.trim().replace(/;+$/, '');
    if (normalized.startsWith('"') && normalized.endsWith('"')) normalized = normalized.slice(1, -1).replaceAll('""', '"');
    const values = parse(normalized, { delimiter: ',', relax_column_count: true, relax_quotes: true, skip_empty_lines: true })[0] || [];
    const rowHeaders = name === 'appointments' && values.length > headers.length && !/^\d+(\.\d+)?$/.test(values[8] || '')
      ? [...headers.slice(0, 8), 'appointment_category', ...headers.slice(8)]
      : headers;
    return Object.fromEntries(rowHeaders.map((header, index) => [header, (values[index] ?? '').trim() || null]));
  });
}

const valueOr = (value, fallback) => value === null || value === undefined || value === '' ? fallback : value;
const integerOr = (value, fallback = 0) => Number.isInteger(Number(value)) ? Number(value) : fallback;
const numericOr = (value, fallback = null) => Number.isFinite(Number(value)) ? Number(value) : fallback;

const demoBloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'O+', 'O-'];
const demoAllergies = ['None recorded', 'Pollen', 'Penicillin', 'Dust mites', 'Pollen and dust mites'];
const demoConditions = ['None recorded', 'Asthma', 'Seasonal allergies', 'Chronic back pain', 'Hypertension'];

function demoMedicalProfile(row) {
  const index = Math.abs(Number(row.id) || 0);
  return {
    bloodType: demoBloodTypes[index % demoBloodTypes.length],
    allergies: demoAllergies[index % demoAllergies.length],
    chronicConditions: demoConditions[index % demoConditions.length],
    emergencyContactName: `Emergency contact for ${row.full_name}`,
  };
}

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20)');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS full_name VARCHAR(100)');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS birth_date DATE');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS gender VARCHAR(10)');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS address TEXT');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS insurance_type VARCHAR(50)');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS blood_type VARCHAR(10)');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS allergies TEXT');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS chronic_conditions TEXT');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS emergency_contact_name VARCHAR(100)');
    await client.query('ALTER TABLE patients ADD COLUMN IF NOT EXISTS emergency_contact_phone VARCHAR(20)');
    await client.query('ALTER TABLE doctors ADD COLUMN IF NOT EXISTS price_per_consultation DECIMAL(10, 2)');
    await client.query('ALTER TABLE doctors ADD COLUMN IF NOT EXISTS office_room VARCHAR(255)');
    await client.query('ALTER TABLE doctors ADD COLUMN IF NOT EXISTS rating_average NUMERIC(3, 2) NOT NULL DEFAULT 0');
    await client.query('ALTER TABLE doctors ADD COLUMN IF NOT EXISTS rating_count INT NOT NULL DEFAULT 0');
    await client.query('ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP');
    const specialties = await csvRows('specialties.csv');
    for (const row of specialties) {
      await client.query(`INSERT INTO specialties (id, name, description) VALUES ($1, $2, $3)
        ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description`,
        [integerOr(row.id), row.name, row.description]);
    }

    const patientRows = await csvRows('patients.csv');
    for (const row of patientRows) {
      const userId = uuidFor('user', valueOr(row.user_id, `patient-${row.id}`));
      const patientId = uuidFor('patient', row.id);
      const passwordHash = await bcrypt.hash(patientPassword(row.id), 10);
      const emergencyContact = row.emergency_contact || null;
      const demoProfile = demoMedicalProfile(row);
      await client.query(`INSERT INTO users (id, email, phone, password_hash, role, full_name, created_at)
        VALUES ($1, $2, $3, $4, 'patient', $5, COALESCE($6, CURRENT_TIMESTAMP))
        ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, phone = EXCLUDED.phone,
        password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name`,
        [userId, row.email, row.phone, passwordHash, row.full_name, row.created_at]);
      await client.query(`INSERT INTO patients
        (id, user_id, full_name, birth_date, gender, address, insurance_type,
         blood_type, allergies, chronic_conditions, emergency_contact_name, emergency_contact_phone)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id,
        full_name = EXCLUDED.full_name,
        birth_date = EXCLUDED.birth_date, gender = EXCLUDED.gender, address = EXCLUDED.address,
        insurance_type = EXCLUDED.insurance_type,
        blood_type = COALESCE(patients.blood_type, EXCLUDED.blood_type),
        allergies = COALESCE(patients.allergies, EXCLUDED.allergies),
        chronic_conditions = COALESCE(patients.chronic_conditions, EXCLUDED.chronic_conditions),
        emergency_contact_name = COALESCE(patients.emergency_contact_name, EXCLUDED.emergency_contact_name),
        emergency_contact_phone = EXCLUDED.emergency_contact_phone`,
        [patientId, userId, row.full_name, row.birth_date, row.gender, row.address, row.insurance_type,
          demoProfile.bloodType, demoProfile.allergies, demoProfile.chronicConditions,
          demoProfile.emergencyContactName, emergencyContact]);
    }

    const doctorRows = await csvRows('doctors.csv');
    for (const [doctorIndex, row] of doctorRows.entries()) {
      const doctorNumber = Number.parseInt(String(row.id), 10) || doctorIndex + 1;
      const userId = uuidFor('user', valueOr(row.user_id, `doctor-${doctorNumber}`));
      const doctorId = uuidFor('doctor', doctorNumber);
      const passwordHash = await bcrypt.hash(doctorPassword(doctorNumber), 10);
      const price = row.price_per_consultation_mdl || row.price_per_consultation;
      const parsedExperienceYears = integerOr(row.experience_years, 0);
      const experienceYears = parsedExperienceYears > 0 ? parsedExperienceYears : 5 + (doctorNumber % 12);
      const parsedRating = Number(row.rating_avg);
      const initialRating = Number.isFinite(parsedRating) && parsedRating > 0 ? parsedRating : 4.0 + ((doctorNumber % 10) / 10);
      await client.query(`INSERT INTO users (id, email, phone, password_hash, role, full_name)
        VALUES ($1, $2, $3, $4, 'doctor', $5)
        ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, phone = EXCLUDED.phone,
        password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name`,
        [userId, `doctor.${doctorNumber}@fafcare.local`, row.phone, passwordHash, row.full_name]);
      await client.query(`INSERT INTO doctors (id, user_id, specialty_id, experience_years, price_per_consultation, rating_average)
        VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO UPDATE SET specialty_id = EXCLUDED.specialty_id,
        experience_years = EXCLUDED.experience_years, price_per_consultation = EXCLUDED.price_per_consultation,
        rating_average = CASE WHEN doctors.rating_count = 0 THEN EXCLUDED.rating_average ELSE doctors.rating_average END`,
        [doctorId, userId, integerOr(row.specialty_id, null), experienceYears, price, initialRating]);
    }

    await client.query(`
      WITH ordered_doctors AS (
        SELECT d.id, ROW_NUMBER() OVER (ORDER BY u.full_name) AS doctor_number
        FROM doctors d JOIN users u ON u.id = d.user_id
      ),
      review_stats AS (
        SELECT doctor_id, ROUND(AVG(rating)::numeric, 2) AS average_rating, COUNT(*)::int AS review_count
        FROM doctor_reviews
        GROUP BY doctor_id
      )
      UPDATE doctors d
      SET experience_years = CASE
            WHEN d.experience_years IS NULL OR d.experience_years <= 0
              THEN 5 + (ordered_doctors.doctor_number::int % 12)
            ELSE d.experience_years
          END,
          rating_average = CASE
            WHEN review_stats.average_rating IS NOT NULL THEN review_stats.average_rating
            WHEN d.rating_average IS NULL OR d.rating_average <= 0
              THEN 4.0 + ((ordered_doctors.doctor_number::int % 10) / 10.0)
            ELSE d.rating_average
          END,
          rating_count = COALESCE(review_stats.review_count, d.rating_count)
      FROM ordered_doctors
      LEFT JOIN review_stats ON review_stats.doctor_id = ordered_doctors.id
      WHERE d.id = ordered_doctors.id
    `);

    const adminPasswordHash = await bcrypt.hash(adminPassword(), 10);
    await client.query(`INSERT INTO users (id, email, phone, password_hash, role, full_name)
      VALUES ($1, 'admin@fafcare.com', NULL, $2, 'admin', 'FAFCare Administrator')
      ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash,
      full_name = EXCLUDED.full_name, role = EXCLUDED.role`,
      [uuidFor('user', 'admin'), adminPasswordHash]);

    for (const row of await csvRows('doctor_schedules.csv')) {
      await client.query(`INSERT INTO doctor_schedules (id, doctor_id, date, start_time, end_time, is_available)
        VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO UPDATE SET date = EXCLUDED.date,
        start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time,
        is_available = doctor_schedules.is_available AND EXCLUDED.is_available`,
        [uuidFor('schedule', row.id), uuidFor('doctor', row.doctor_id), row.date, row.start_time, row.end_time, row.is_available !== '0']);
    }

    await client.query(`
      INSERT INTO doctor_schedules (doctor_id, date, start_time, end_time, is_available)
      SELECT d.id, schedule_date::date, appointment_time.start_time,
             appointment_time.start_time + INTERVAL '30 minutes', TRUE
      FROM doctors d
      CROSS JOIN generate_series(
        CURRENT_DATE,
        CURRENT_DATE + INTERVAL '3 months',
        INTERVAL '1 day'
      ) AS dates(schedule_date)
      CROSS JOIN (VALUES
        ('09:00'::time), ('09:30'::time), ('10:00'::time), ('10:30'::time),
        ('11:00'::time), ('11:30'::time), ('13:00'::time), ('13:30'::time),
        ('14:00'::time), ('14:30'::time), ('15:00'::time), ('15:30'::time)
      ) AS appointment_time(start_time)
      WHERE EXTRACT(ISODOW FROM schedule_date) < 6
        AND NOT EXISTS (
          SELECT 1
          FROM doctor_schedules existing
          WHERE existing.doctor_id = d.id
            AND existing.date = schedule_date::date
            AND existing.start_time = appointment_time.start_time
        )
    `);

    for (const row of await csvRows('appointments.csv')) {
      const price = numericOr(row.price_mdl, numericOr(row.appointment_category));
      await client.query(`INSERT INTO appointments (id, patient_id, doctor_id, schedule_slot_id, appointment_type, status, scheduled_at, created_at, price)
        VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8, CURRENT_TIMESTAMP), $9)
        ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, scheduled_at = EXCLUDED.scheduled_at, price = EXCLUDED.price`,
        [uuidFor('appointment', row.id), uuidFor('patient', row.patient_id), uuidFor('doctor', row.doctor_id), row.schedule_slot_id ? uuidFor('schedule', row.schedule_slot_id) : null,
          valueOr(row.appointment_type, 'offline'), valueOr(row.status, 'pending'), row.scheduled_at, row.created_at, price]);
    }

    await client.query(`
      UPDATE doctor_schedules ds
      SET is_available = FALSE
      WHERE ds.is_available = TRUE
        AND EXISTS (
          SELECT 1
          FROM appointments a
          WHERE a.schedule_slot_id = ds.id
            AND a.status IS DISTINCT FROM 'cancelled'
        )
    `);

    for (const row of await csvRows('medical_data_general.csv')) {
      await client.query(`INSERT INTO medical_records (id, patient_id, diagnosis, notes, recommendations, created_at)
        VALUES ($1, $2, $3, $4, $5, COALESCE($6, CURRENT_TIMESTAMP)) ON CONFLICT (id) DO NOTHING`,
        [uuidFor('medical', row.id), uuidFor('patient', row.patient_id), row.diagnosis, row.notes, row.recommendations, row.created_at]);
    }
    await client.query('COMMIT');
    console.log(`Seed completed. Test password: ${defaultPassword}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); await pool.end(); }
}

seed().catch((error) => { console.error('Seed failed:', error.message); process.exitCode = 1; });
