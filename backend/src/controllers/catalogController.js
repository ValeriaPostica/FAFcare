import { pool, query } from '../config/db.js';

export async function specialties(req, res, next) {
  try {
    const { rows } = await query('SELECT id, name, description AS desc FROM specialties ORDER BY name');
    res.json(rows);
  } catch (error) { next(error); }
}

export async function doctors(req, res, next) {
  try {
    const { rows } = await query(`
      SELECT d.id, u.full_name AS name, s.name AS spec, s.id AS spec_id,
             d.experience_years, d.price_per_consultation,
             d.rating_average, d.rating_count, d.office_room
      FROM doctors d JOIN users u ON u.id = d.user_id
      LEFT JOIN specialties s ON s.id = d.specialty_id
      WHERE u.is_active = TRUE AND ($1::int IS NULL OR d.specialty_id = $1)
      ORDER BY u.full_name
    `, [req.query.specialty_id || null]);
    res.json(rows.map((row) => ({
      ...row,
      experience: `${row.experience_years} years`,
      location: row.office_room || 'FAFCare clinic',
    })));
  } catch (error) { next(error); }
}

export async function updateDoctorProfile(req, res, next) {
  const { doctorId } = req.params;
  if (String(doctorId).toLowerCase() !== String(req.user.doctorId).toLowerCase()) {
    return res.status(403).json({ error: 'Doctors can update only their own profile' });
  }

  const client = await pool.connect();
  let transactionStarted = false;
  try {
    const { fullName, phone, specialtyId, officeRoom } = req.body;
    await client.query('BEGIN');
    transactionStarted = true;

    if (specialtyId !== null) {
      const specialtyResult = await client.query('SELECT 1 FROM specialties WHERE id = $1', [specialtyId]);
      if (!specialtyResult.rows[0]) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(400).json({ error: 'Selected specialty does not exist' });
      }
    }

    const doctorResult = await client.query(`
      UPDATE doctors
      SET specialty_id = $1, office_room = $2
      WHERE id = $3 AND user_id = $4
      RETURNING id, specialty_id, office_room
    `, [specialtyId, officeRoom, doctorId, req.user.userId]);
    if (!doctorResult.rows[0]) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(403).json({ error: 'Doctors can update only their own profile' });
    }

    const userResult = await client.query(`
      UPDATE users
      SET full_name = $1, phone = COALESCE($2, phone)
      WHERE id = $3 AND role = 'doctor'
      RETURNING id, full_name, email, phone
    `, [fullName, phone ?? null, req.user.userId]);
    if (!userResult.rows[0]) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(403).json({ error: 'Doctors can update only their own profile' });
    }

    const { rows } = await client.query(
      'SELECT name FROM specialties WHERE id = $1',
      [doctorResult.rows[0].specialty_id]
    );
    await client.query('COMMIT');
    transactionStarted = false;

    res.json({
      message: 'Doctor profile updated successfully',
      profile: {
        ...userResult.rows[0],
        doctor_id: doctorResult.rows[0].id,
        specialty: rows[0]?.name || null,
        specialtyId: doctorResult.rows[0].specialty_id,
        officeRoom: doctorResult.rows[0].office_room || '',
      },
    });
  } catch (error) {
    if (transactionStarted) await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
}

export async function schedules(req, res, next) {
  try {
    const { rows } = await query(`
      SELECT ds.id, ds.doctor_id, ds.date, ds.start_time, ds.end_time
      FROM doctor_schedules ds
      LEFT JOIN appointments a
        ON a.schedule_slot_id = ds.id
       AND a.status IS DISTINCT FROM 'cancelled'
      WHERE ds.doctor_id = $1
        AND ds.is_available = TRUE
        AND a.id IS NULL
        AND (ds.date + ds.start_time) >= NOW()
      ORDER BY ds.date ASC, ds.start_time ASC
    `, [req.params.doctorId]);
    res.json(rows);
  } catch (error) { next(error); }
}

export async function createDoctorReview(req, res, next) {
  try {
    const { appointment_id, rating, comment } = req.body;
    const { rows: appointmentRows } = await query(`
      SELECT id, doctor_id, patient_id
      FROM appointments
      WHERE id = $1 AND doctor_id = $2 AND patient_id = $3 AND status = 'completed'
    `, [appointment_id, req.params.doctorId, req.user.patientId]);

    const appointment = appointmentRows[0];
    if (!appointment) return res.status(404).json({ error: 'Completed appointment not found for this doctor' });

    const { rows } = await query(`
      INSERT INTO doctor_reviews (doctor_id, patient_id, appointment_id, rating, comment)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, doctor_id, patient_id, appointment_id, rating, comment, created_at
    `, [appointment.doctor_id, appointment.patient_id, appointment.id, rating, comment || null]);

    await query(`
      UPDATE doctors d
      SET rating_average = stats.average_rating, rating_count = stats.review_count
      FROM (
        SELECT doctor_id, ROUND(AVG(rating)::numeric, 2) AS average_rating, COUNT(*)::int AS review_count
        FROM doctor_reviews WHERE doctor_id = $1 GROUP BY doctor_id
      ) stats
      WHERE d.id = stats.doctor_id
    `, [appointment.doctor_id]);

    res.status(201).json(rows[0]);
  } catch (error) { next(error); }
}

export async function doctorReviews(req, res, next) {
  try {
    const { rows } = await query(`
      SELECT dr.id, dr.rating, dr.comment, dr.created_at,
             pu.full_name AS patient_name,
             d.rating_average, d.rating_count
      FROM doctor_reviews dr
      JOIN patients p ON p.id = dr.patient_id
      JOIN users pu ON pu.id = p.user_id
      JOIN doctors d ON d.id = dr.doctor_id
      WHERE dr.doctor_id = $1
      ORDER BY dr.created_at DESC
    `, [req.user.doctorId]);
    res.json({
      rating_average: rows[0]?.rating_average || 0,
      rating_count: rows[0]?.rating_count || 0,
      reviews: rows,
    });
  } catch (error) { next(error); }
}
