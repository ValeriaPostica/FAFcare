import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { pool } from './src/config/db.js';
import { getJwtSecret } from './src/config/security.js';
import { googleLogin, listAccounts, loginStep1, logout, me, register, resendMfa, updatePatientProfile, verifyMfa } from './src/controllers/authController.js';
import { createDoctorReview, doctorReviews, doctors, schedules, specialties, updateDoctorProfile } from './src/controllers/catalogController.js';
import { createAppointment, listAppointments, updateAppointment } from './src/controllers/appointmentController.js';
import { createChatMessage, deleteChatMessage, ensureChatSchema, getChatContacts, getChatConversations, getConversationMessages, getUnreadChatCounts, markConversationRead, openAppointmentConversation } from './src/controllers/chatController.js';
import { auditLogs, booklet, createMedicalRecord, createPrescription, downloadBookletPdf, patientProfile, records, updateMedicalRecordRecommendations } from './src/controllers/medicalController.js';
import { authenticate, requirePatientAccess, requireRole } from './src/middleware/auth.js';
import {
  appointmentQuerySchema,
  appointmentIdParamsSchema,
  appointmentSchema,
  appointmentUpdateSchema,
  chatConversationParamsSchema,
  chatConversationSchema,
  chatContactsQuerySchema,
  chatMessageParamsSchema,
  chatMessageSchema,
  chatMessagesQuerySchema,
  doctorProfileSchema,
  doctorIdParamsSchema,
  loginSchema,
  mfaSchema,
  medicalRecordSchema,
  medicalRecordRecommendationsSchema,
  medicalRecordIdParamsSchema,
  patientIdParamsSchema,
  prescriptionSchema,
  profileSchema,
  registerSchema,
  resendMfaSchema,
  reviewSchema,
  validateBody,
  validateParams,
  validateQuery,
} from './src/middleware/validation.js';

dotenv.config();
getJwtSecret();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 5000);
const allowedOrigins = (process.env.CORS_ORIGIN || process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Nginx is the single trusted reverse proxy in the Docker deployment.
app.set('trust proxy', 1);

// ==========================================
// 1. SECURITY MIDDLEWARES
// ==========================================

// Enforce HTTP Security Headers (Mitigates XSS, Clickjacking, MIME-sniffing)
app.use(helmet({
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'script-src': ["'self'", 'https://accounts.google.com'],
      'frame-src': ["'self'", 'https://accounts.google.com'],
      'connect-src': ["'self'", 'https://accounts.google.com'],
      'style-src': ["'self'", 'https:', "'unsafe-inline'", 'https://accounts.google.com'],
    },
  },
}));

app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), fullscreen=(self)');
  next();
});

app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  next();
});

// Strict Cross-Origin Resource Sharing (CORS) policy
app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

// Payload size limit to prevent Denial of Service (DoS) attacks
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// Brute-force protection for authentication endpoints (Max 5 attempts per 15 minutes)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: 'Too many authentication attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const mfaVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Too many MFA verification attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const mfaResendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: { error: 'Too many MFA resend requests. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// ==========================================
// 3. APPLICATION ROUTES & ENDPOINTS
// ==========================================

// Public Routes
app.get('/api/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (error) {
    next(error);
  }
});

const validateLoginBody = validateBody(loginSchema, {
  invalidMessage: 'Email or password is invalid',
  includeDetails: false,
});
app.post('/api/auth/login-step1', authLimiter, validateLoginBody, loginStep1);
app.post('/api/auth/login', authLimiter, validateLoginBody, loginStep1);
app.post('/api/auth/verify-mfa', mfaVerifyLimiter, validateBody(mfaSchema), verifyMfa);
app.post('/api/auth/resend-mfa', mfaResendLimiter, validateBody(resendMfaSchema), resendMfa);
app.post('/api/auth/register', authLimiter, validateBody(registerSchema), register);
app.post('/api/auth/google', authLimiter, googleLogin);
app.get('/api/auth/me', authenticate, me);
app.post('/api/auth/logout', logout);
app.get('/api/admin/accounts', authenticate, requireRole('admin'), listAccounts);

app.get('/api/specialties', specialties);
app.get('/api/doctors', doctors);
app.get('/api/doctors/:doctorId/schedules', validateParams(doctorIdParamsSchema), schedules);
app.post('/api/doctors/:doctorId/reviews', authenticate, requireRole('patient'), validateParams(doctorIdParamsSchema), validateBody(reviewSchema), createDoctorReview);
app.patch('/api/doctors/:doctorId/profile', authenticate, requireRole('doctor'), validateParams(doctorIdParamsSchema), validateBody(doctorProfileSchema), updateDoctorProfile);
app.get('/api/doctor/reviews', authenticate, requireRole('doctor'), doctorReviews);

// Protected Patient Routes (Prevents Unauthorized Access & IDOR)
app.patch('/api/patients/:patientId/profile', authenticate, requireRole('patient'), validateParams(patientIdParamsSchema), validateBody(profileSchema), requirePatientAccess, updatePatientProfile);
app.get('/api/patients/:patientId', authenticate, validateParams(patientIdParamsSchema), requirePatientAccess, patientProfile);
app.get('/api/patient/audit-logs', authenticate, requireRole('patient'), auditLogs);

// Appointment Management Routes
app.get('/api/appointments', authenticate, requireRole('patient', 'doctor', 'admin'), validateQuery(appointmentQuerySchema), listAppointments);
app.post('/api/appointments', authenticate, requireRole('patient'), validateBody(appointmentSchema), createAppointment);
app.patch('/api/appointments/:id', authenticate, requireRole('doctor', 'patient', 'admin'), validateParams(appointmentIdParamsSchema), validateBody(appointmentUpdateSchema), updateAppointment);

app.get('/api/chat/conversations', authenticate, requireRole('patient', 'doctor'), getChatConversations);
app.post('/api/chat/conversations', authenticate, requireRole('patient', 'doctor'), validateBody(chatConversationSchema), openAppointmentConversation);
app.get('/api/chat/contacts', authenticate, requireRole('patient', 'doctor'), validateQuery(chatContactsQuerySchema), getChatContacts);
app.get('/api/chat/unread', authenticate, requireRole('patient', 'doctor'), getUnreadChatCounts);
app.post('/api/chat/conversations/:id/read', authenticate, requireRole('patient', 'doctor'), validateParams(chatConversationParamsSchema), markConversationRead);
app.get('/api/chat/messages/:id', authenticate, requireRole('patient', 'doctor'), validateParams(chatConversationParamsSchema), validateQuery(chatMessagesQuerySchema), getConversationMessages);
app.post('/api/chat/messages', authenticate, requireRole('patient', 'doctor'), validateBody(chatMessageSchema), createChatMessage);
app.delete('/api/chat/messages/:messageId', authenticate, requireRole('patient', 'doctor'), validateParams(chatMessageParamsSchema), deleteChatMessage);

// Medical Record Routes (Restricted to authorized users)
app.get('/api/patients/:patientId/medical-records', authenticate, validateParams(patientIdParamsSchema), requirePatientAccess, records);
app.get('/api/patient/booklet/:patientId', authenticate, validateParams(patientIdParamsSchema), requirePatientAccess, booklet);
app.get('/api/patient/booklet/:patientId/pdf', authenticate, validateParams(patientIdParamsSchema), requirePatientAccess, downloadBookletPdf);

// Doctor Operations (Strictly restricted to 'doctor' role)
app.post('/api/medical-records', authenticate, requireRole('doctor'), validateBody(medicalRecordSchema), createMedicalRecord);
app.patch('/api/medical-records/:recordId/recommendations', authenticate, requireRole('doctor'), validateParams(medicalRecordIdParamsSchema), validateBody(medicalRecordRecommendationsSchema), updateMedicalRecordRecommendations);
app.post('/api/prescriptions', authenticate, requireRole('doctor'), validateBody(prescriptionSchema), createPrescription);

const frontendDistPath = path.join(__dirname, '../frontend/dist');
if (existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.get(/^(?!\/api).*/, (req, res, next) => {
    res.sendFile(path.join(frontendDistPath, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}

// ==========================================
// 4. GLOBAL ERROR HANDLING MIDDLEWARE
// ==========================================
app.use((error, req, res, next) => {
  console.error(error);

  if (
    req.method === 'POST' &&
    ['/api/auth/login', '/api/auth/login-step1'].includes(req.path) &&
    error.status === 400
  ) {
    return res.status(400).json({ error: 'Email or password is invalid' });
  }

  // PostgreSQL Unique Constraint Violation Error (e.g., Duplicate Email)
  if (error.code === '23505') {
    return res.status(409).json({ error: 'Email address is already registered' });
  }

  // Database Connection Error Catching
  if (['ECONNREFUSED', 'ENOTFOUND', '28P01', '3D000'].includes(error.code)) {
    return res.status(503).json({ error: 'Database service unavailable. Please check backend connection.' });
  }

  res.status(500).json({ error: 'Internal server error' });
});

// Start Server
await ensureChatSchema();

app.listen(PORT, () => {
  console.log(`Secure application server listening on http://localhost:${PORT}`);
});