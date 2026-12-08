import { query } from '../config/db.js';

export async function adminStats(req, res, next) {
  try {
    const { rows } = await query(`
      SELECT
        (SELECT COUNT(*)::int FROM users) AS total_users,
        (SELECT COUNT(*)::int FROM users WHERE role = 'doctor') AS total_doctors,
        (SELECT COUNT(*)::int FROM users WHERE role = 'patient') AS total_patients,
        (SELECT COUNT(*)::int FROM appointments) AS total_appointments,
        (SELECT COUNT(*)::int FROM appointments
          WHERE status IN ('pending', 'confirmed') AND scheduled_at >= NOW()) AS upcoming_appointments,
        (SELECT COUNT(*)::int FROM appointments WHERE status = 'cancelled') AS cancelled_appointments
    `);
    res.json(rows[0]);
  } catch (error) { next(error); }
}

export async function confirmAppointment(req, res, next) {
  try {
    const { rows } = await query(`
      UPDATE appointments SET status = 'confirmed'
      WHERE id = $1 AND status = 'pending'
      RETURNING id, status
    `, [req.params.id]);
    if (!rows[0]) {
      const existing = await query('SELECT id FROM appointments WHERE id = $1', [req.params.id]);
      if (!existing.rows[0]) return res.status(404).json({ error: 'Appointment not found' });
      return res.status(409).json({ error: 'Only pending appointments can be confirmed' });
    }
    res.json(rows[0]);
  } catch (error) { next(error); }
}
