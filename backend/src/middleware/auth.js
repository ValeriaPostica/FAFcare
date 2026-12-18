import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/security.js';
import { query } from '../config/db.js';

export const authenticate = (req, res, next) => {
  const cookieToken = req.cookies?.token;
  const authorization = req.get('Authorization');
  const [scheme, bearerToken] = authorization ? authorization.split(' ') : [];
  const token = cookieToken || (scheme === 'Bearer' ? bearerToken : null);

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    req.user = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Authentication token expired' });
    }
    return res.status(401).json({ error: 'Invalid authentication token' });
  }
};

export const requireRole = (...allowedRoles) => {
  const normalizedRoles = allowedRoles.map((role) => role.toLowerCase());

  return (req, res, next) => {
    const role = req.user?.role?.toLowerCase();
    if (!role || !normalizedRoles.includes(role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
};

export const requirePatientAccess = async (req, res, next) => {
  const targetPatientId = req.params.patientId || req.body?.patient_id;
  const role = req.user?.role?.toLowerCase();

  if (role === 'admin') return next();

  if (role === 'patient') {
    if (!targetPatientId || String(req.user.patientId).toLowerCase() !== String(targetPatientId).toLowerCase()) {
      return res.status(403).json({ error: 'Patients can access only their own data' });
    }
    return next();
  }

  if (role === 'doctor') {
    if (req.method !== 'GET' || !targetPatientId) {
      return res.status(403).json({ error: 'Doctors can only view patients they are assigned to' });
    }

    try {
      const { rows } = await query(
        'SELECT 1 FROM appointments WHERE doctor_id = $1 AND patient_id = $2 LIMIT 1',
        [req.user.doctorId, targetPatientId]
      );
      if (!rows[0]) {
        return res.status(403).json({ error: 'Doctor has no appointment relationship with this patient' });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  }

  return res.status(403).json({ error: 'Insufficient permissions' });
};
