import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { query, pool } from '../config/db.js';
import { getJwtSecret } from '../config/security.js';
import { sendMfaOtpEmail } from '../services/emailService.js';

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '2h';
const MFA_TTL_MS = 5 * 60 * 1000;
const MFA_MAX_ATTEMPTS = 5;
const mfaChallenges = new Map();
const shouldBypassExampleDomainMfa = (email) =>
  process.env.ALLOW_EXAMPLE_DOMAIN_MFA_BYPASS === 'true' &&
  typeof email === 'string' &&
  /@(example\.(com|md|org|net)|fafcare\.(com|local))$/i.test(email.trim());
  
// Helper: Formats user objects securely (excluding password hashes)
const publicUser = (row) => ({
  id: row.user_id || row.id,
  patient_id: row.patient_id || null,
  doctor_id: row.doctor_id || null,
  fullName: row.full_name,
  email: row.email,
  phone: row.phone || null,
  role: row.role ? (row.role.charAt(0).toUpperCase() + row.role.slice(1).toLowerCase()) : 'Patient',
  specialty: row.specialty || null,
  specialtyId: row.specialty_id ?? null,
  officeRoom: row.office_room || '',
});

// Helper: Generates a signed JWT Access Token
const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user.id || user.user_id,
      patientId: user.patient_id || null,
      doctorId: user.doctor_id || null,
      role: (user.role || 'patient').toLowerCase()
    },
    getJwtSecret(),
    { expiresIn: JWT_EXPIRES_IN }
  );
};

const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 2 * 60 * 60 * 1000,
  path: '/',
};

const setAuthCookie = (res, token) => {
  res.cookie('token', token, authCookieOptions);
};

const authenticatedSession = (res, user) => {
  setAuthCookie(res, generateToken(user));
  return {
    message: 'Authentication successful',
    user,
  };
};

const cleanupMfaChallenges = () => {
  const now = Date.now();
  for (const [challengeId, challenge] of mfaChallenges) {
    if (challenge.expiresAt <= now) mfaChallenges.delete(challengeId);
  }
};

const createMfaChallenge = async (user) => {
  cleanupMfaChallenges();
  const otp = crypto.randomInt(100000, 1000000).toString();
  const challengeId = crypto.randomBytes(32).toString('base64url');
  const email = typeof user.email === 'string' ? user.email : '';
  const returnOtp = process.env.NODE_ENV !== 'production' &&
    process.env.ALLOW_TEST_OTP_RESPONSE === 'true';

  mfaChallenges.set(challengeId, {
    userId: user.id,
    otpHash: await bcrypt.hash(otp, 10),
    expiresAt: Date.now() + MFA_TTL_MS,
    attempts: 0,
  });

  if (!returnOtp) {
    try {
      await sendMfaOtpEmail({ email, otpCode: otp, expiresInMinutes: 5 });
    } catch (error) {
      mfaChallenges.delete(challengeId);
      throw error;
    }
  }

  return {
    challengeId,
    expiresIn: MFA_TTL_MS / 1000,
    ...(returnOtp ? { otp } : {}),
  };
};

const getMfaUser = async (userId) => {
  const { rows } = await query(`
    SELECT u.id, u.email, u.phone, u.full_name, u.role,
           p.id AS patient_id, d.id AS doctor_id, d.specialty_id, d.office_room,
           s.name AS specialty
    FROM users u
    LEFT JOIN patients p ON p.user_id = u.id
    LEFT JOIN doctors d ON d.user_id = u.id
    LEFT JOIN specialties s ON s.id = d.specialty_id
    WHERE u.id = $1 AND u.is_active = TRUE
  `, [userId]);

  return rows[0] ? publicUser(rows[0]) : null;
};

const needsPatientOnboarding = async (user) => {
  if (user.role.toLowerCase() !== 'patient') return false;

  const { rows } = await query(`
    SELECT full_name, birth_date, insurance_type, blood_type, allergies, chronic_conditions
    FROM patients
    WHERE user_id = $1
    LIMIT 1
  `, [user.id]);
  const profile = rows[0];
  return !profile || !profile.full_name?.trim() || !profile.birth_date ||
    !profile.insurance_type?.trim() || !profile.blood_type?.trim() ||
    !profile.allergies?.trim() || !profile.chronic_conditions?.trim();
};

// GET /api/auth/accounts (Admin/List accounts)
export async function listAccounts(req, res, next) {
  try {
    const { rows } = await query(`
      SELECT u.id, u.email, u.phone, u.full_name, u.role,
             p.id AS patient_id, d.id AS doctor_id, s.name AS specialty
      FROM users u
      LEFT JOIN patients p ON p.user_id = u.id
      LEFT JOIN doctors d ON d.user_id = u.id
      LEFT JOIN specialties s ON s.id = d.specialty_id
      WHERE u.is_active = TRUE 
      ORDER BY u.created_at DESC, u.full_name ASC
    `);
    
    res.json(rows.map(publicUser));
  } catch (error) { 
    next(error); 
  }
}

// GET /api/auth/me
export async function me(req, res, next) {
  try {
    const user = await getMfaUser(req.user.userId);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    res.json({ user, needsOnboarding: await needsPatientOnboarding(user) });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/logout
export function logout(req, res) {
  res.clearCookie('token', {
    httpOnly: authCookieOptions.httpOnly,
    secure: authCookieOptions.secure,
    sameSite: authCookieOptions.sameSite,
    path: authCookieOptions.path,
  });
  res.json({ message: 'Logged out successfully' });
}

// POST /api/auth/google
export async function googleLogin(req, res, next) {
  const { credential } = req.body || {};
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (typeof credential !== 'string' || !credential) {
    return res.status(400).json({ error: 'Google credential is required' });
  }
  if (!clientId) {
    return res.status(500).json({ error: 'Google login is not configured' });
  }

  let payload;
  try {
    const ticket = await new OAuth2Client(clientId).verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ error: 'Google credential is invalid' });
  }

  if (!payload?.email || payload.email_verified !== true) {
    return res.status(401).json({ error: 'A verified Google email is required' });
  }

  const email = payload.email.trim().toLowerCase();
  const fullName = (
    [payload.given_name, payload.family_name].filter(Boolean).join(' ') ||
    payload.name ||
    email
  ).trim().slice(0, 100);
  const client = await pool.connect();
  let transactionStarted = false;
  let isNewUser = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;

    let userResult = await client.query(`
      SELECT id FROM users WHERE LOWER(email) = LOWER($1)
    `, [email]);
    let userId = userResult.rows[0]?.id;

    if (!userId) {
      const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
      userResult = await client.query(`
        INSERT INTO users (email, password_hash, role, full_name)
        VALUES ($1, $2, 'patient', $3)
        ON CONFLICT (email) DO NOTHING
        RETURNING id
      `, [email, passwordHash, fullName]);
      userId = userResult.rows[0]?.id;

      if (userId) {
        await client.query(`
          INSERT INTO patients (user_id, full_name)
          VALUES ($1, $2)
        `, [userId, fullName]);
        isNewUser = true;
      } else {
        userResult = await client.query(`
          SELECT id FROM users WHERE LOWER(email) = LOWER($1)
        `, [email]);
        userId = userResult.rows[0]?.id;
      }
    }

    if (!userId) throw new Error('Unable to find or create Google account');

    await client.query('COMMIT');
    transactionStarted = false;

    const user = await getMfaUser(userId);
    if (!user) return res.status(401).json({ error: 'Google account is inactive' });

    const needsOnboarding = await needsPatientOnboarding(user);
    setAuthCookie(res, generateToken(user));
    res.json({ user, isNewUser, needsOnboarding });
  } catch (error) {
    if (transactionStarted) await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
}

// POST /api/auth/login-step1
export async function loginStep1(req, res, next) {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email or password is invalid' });
    }

    // Parameterized Query to prevent SQL Injection
    const { rows } = await query(`
      SELECT u.id, u.email, u.phone, u.full_name, u.role, u.password_hash,
             p.id AS patient_id, d.id AS doctor_id, d.specialty_id, d.office_room,
             s.name AS specialty
      FROM users u
      LEFT JOIN patients p ON p.user_id = u.id
      LEFT JOIN doctors d ON d.user_id = u.id
      LEFT JOIN specialties s ON s.id = d.specialty_id
      WHERE LOWER(u.email) = LOWER($1) AND u.is_active = TRUE
    `, [email.trim()]);

    const user = rows[0];

    // Generic error message to prevent User Enumeration attacks
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Email or password is invalid' });
    }

    const userData = publicUser(user);
    if (shouldBypassExampleDomainMfa(user.email)) {
      return res.json(authenticatedSession(res, userData));
    }

    const challenge = await createMfaChallenge(userData);

    res.json({
      message: 'Credentials accepted. MFA verification required.',
      ...challenge,
      user: userData
    });
  } catch (error) { 
    next(error); 
  }
}

// POST /api/auth/register
export async function register(req, res, next) {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    const { fullName, email, phone, password } = req.body;

    if (typeof fullName !== 'string' || typeof email !== 'string' || typeof password !== 'string' ||
        !fullName.trim() || !email.trim() || !password) {
      return res.status(400).json({ error: 'Full name, email, and password are required' });
    }

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      return res.status(400).json({ error: 'A valid email address is required' });
    }

    if (fullName.trim().length > 100 || email.trim().length > 255) {
      return res.status(400).json({ error: 'Full name or email is too long' });
    }

    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }

    // 2. Hash Password (Bcrypt with cost factor 12)
    const passwordHash = await bcrypt.hash(password, 12);

    // 3. Database Transaction
    await client.query('BEGIN');
    transactionStarted = true;

    const userResult = await client.query(`
      INSERT INTO users (email, phone, password_hash, role, full_name)
      VALUES (LOWER($1), $2, $3, 'patient', $4) 
      RETURNING id, email, phone, full_name, role
    `, [email.trim(), phone ? phone.trim() : null, passwordHash, fullName.trim()]);

    const newUser = userResult.rows[0];

    const patientResult = await client.query(`
      INSERT INTO patients (user_id, full_name) 
      VALUES ($1, $2) 
      RETURNING id
    `, [newUser.id, newUser.full_name]);

    await client.query('COMMIT');
    transactionStarted = false;

    const combinedUserData = {
      ...newUser,
      patient_id: patientResult.rows[0].id,
      doctor_id: null
    };

    const userData = publicUser(combinedUserData);
    if (shouldBypassExampleDomainMfa(userData.email)) {
      return res.status(201).json(authenticatedSession(res, userData));
    }

    const challenge = await createMfaChallenge(userData);

    res.status(201).json({
      message: 'User registered. MFA verification required.',
      ...challenge,
      user: userData
    });

  } catch (error) {
    if (transactionStarted) await client.query('ROLLBACK');
    next(error);
  } finally { 
    client.release(); 
  }
}

// PATCH /api/patients/:patientId/profile
export async function updatePatientProfile(req, res, next) {
  const { patientId } = req.params;
  if (String(patientId).toLowerCase() !== String(req.user.patientId).toLowerCase()) {
    return res.status(403).json({ error: 'Patients can update only their own profile' });
  }

  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query('BEGIN');
    transactionStarted = true;

    const patientResult = await client.query(`
      UPDATE patients
      SET full_name = $1, birth_date = $2, gender = COALESCE($3, gender),
          address = COALESCE($4, address),
          insurance_type = $5, blood_type = $6, allergies = $7, chronic_conditions = $8,
          emergency_contact_name = COALESCE($9, emergency_contact_name),
          emergency_contact_phone = COALESCE($10, emergency_contact_phone)
      WHERE id = $11 AND user_id = $12
      RETURNING id, full_name, birth_date, gender, address, insurance_type, blood_type,
                allergies, chronic_conditions, emergency_contact_name, emergency_contact_phone
    `, [
      req.body.fullName, req.body.birthDate, req.body.gender ?? null, req.body.address ?? null,
      req.body.insuranceType, req.body.bloodType, req.body.allergies, req.body.chronicConditions,
      req.body.emergencyContactName ?? null, req.body.emergencyContactPhone ?? null,
      patientId, req.user.userId,
    ]);

    if (!patientResult.rows[0]) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Patient profile not found' });
    }

    const userResult = await client.query(`
      UPDATE users
      SET full_name = $1, phone = COALESCE($2, phone)
      WHERE id = $3 AND role = 'patient'
      RETURNING phone
    `, [req.body.fullName, req.body.phone ?? null, req.user.userId]);
    if (!userResult.rows[0]) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(403).json({ error: 'Patients can update only their own profile' });
    }

    await client.query('COMMIT');
    transactionStarted = false;

    res.json({
      message: 'Patient profile updated successfully',
      profile: { ...patientResult.rows[0], phone: userResult.rows[0].phone },
    });

  } catch (error) {
    if (transactionStarted) await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
}

// POST /api/auth/verify-mfa
export async function verifyMfa(req, res, next) {
  try {
    const { challengeId, otp } = req.body;
    cleanupMfaChallenges();
    const challenge = mfaChallenges.get(challengeId);

    if (!challenge || challenge.expiresAt <= Date.now()) {
      mfaChallenges.delete(challengeId);
      return res.status(401).json({ error: 'MFA challenge expired or invalid' });
    }

    if (challenge.attempts >= MFA_MAX_ATTEMPTS) {
      mfaChallenges.delete(challengeId);
      return res.status(401).json({ error: 'MFA challenge expired or invalid' });
    }

    challenge.attempts += 1;
    const validOtp = await bcrypt.compare(otp, challenge.otpHash);
    if (!validOtp) {
      if (challenge.attempts >= MFA_MAX_ATTEMPTS) mfaChallenges.delete(challengeId);
      return res.status(401).json({ error: 'Invalid MFA code' });
    }

    const user = await getMfaUser(challenge.userId);
    mfaChallenges.delete(challengeId);
    if (!user) {
      return res.status(401).json({ error: 'MFA challenge expired or invalid' });
    }

    res.json(authenticatedSession(res, user));
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/resend-mfa
export async function resendMfa(req, res, next) {
  try {
    const { challengeId } = req.body;
    cleanupMfaChallenges();
    const challenge = mfaChallenges.get(challengeId);

    if (!challenge || challenge.expiresAt <= Date.now() || challenge.attempts >= MFA_MAX_ATTEMPTS) {
      mfaChallenges.delete(challengeId);
      return res.status(401).json({ error: 'MFA challenge expired or invalid' });
    }

    const user = await getMfaUser(challenge.userId);
    if (!user) {
      mfaChallenges.delete(challengeId);
      return res.status(401).json({ error: 'MFA challenge expired or invalid' });
    }

    mfaChallenges.delete(challengeId);
    res.json({
      message: 'A new MFA code was generated.',
      ...await createMfaChallenge(user),
    });
  } catch (error) {
    next(error);
  }
}