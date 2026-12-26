import { z } from 'zod';

const uuid = z.string().uuid();
const nonEmptyText = (max) => z.string().trim().min(1).max(max);
const isoDateTime = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date and time');

export const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
}).strict();

export const mfaSchema = z.object({
  challengeId: z.string().min(40).max(100),
  otp: z.string().regex(/^\d{6}$/, 'OTP must contain exactly 6 digits'),
}).strict();

export const resendMfaSchema = z.object({
  challengeId: z.string().min(40).max(100),
}).strict();

export const registerSchema = z.object({
  fullName: nonEmptyText(100),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(1).max(128).optional(),
}).strict().refine((body) => !body.confirmPassword || body.password === body.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const patientIdParamsSchema = z.object({ patientId: uuid }).strict();
export const doctorIdParamsSchema = z.object({ doctorId: uuid }).strict();
export const appointmentIdParamsSchema = z.object({ id: uuid }).strict();
export const chatConversationParamsSchema = z.object({ id: uuid }).strict();
export const chatMessageParamsSchema = z.object({ messageId: uuid }).strict();
export const chatConversationSchema = z.object({ appointment_id: uuid }).strict();
export const chatContactsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
}).strict();
export const chatMessageSchema = z.object({
  conversation_id: uuid,
  client_message_id: uuid,
  text: nonEmptyText(4000),
}).strict();
export const chatMessagesQuerySchema = z.object({
  before_created_at: z.string().datetime({ offset: true }).optional(),
  before_id: uuid.optional(),
  after_created_at: z.string().datetime({ offset: true }).optional(),
  after_id: uuid.optional(),
}).strict().refine((query) => (
  Boolean(query.before_created_at) === Boolean(query.before_id)
  && Boolean(query.after_created_at) === Boolean(query.after_id)
  && !(query.before_created_at && query.after_created_at)
), 'Message cursors must be provided as complete before/after pairs');
export const medicalRecordIdParamsSchema = z.object({ recordId: uuid }).strict();
export const reviewSchema = z.object({
  appointment_id: uuid,
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional().or(z.literal('')),
}).strict();

export const profileSchema = z.object({
  fullName: nonEmptyText(100),
  birthDate: z.string().date(),
  gender: z.string().trim().max(10).optional(),
  address: z.string().trim().max(1000).optional(),
  insuranceType: nonEmptyText(50),
  bloodType: nonEmptyText(10),
  allergies: nonEmptyText(5000),
  chronicConditions: nonEmptyText(5000),
  phone: z.string().trim().max(20).optional(),
  emergencyContactName: z.string().trim().max(100).optional(),
  emergencyContactPhone: z.string().trim().max(20).optional(),
}).strict();

export const doctorProfileSchema = z.object({
  fullName: nonEmptyText(100),
  phone: z.string().trim().max(20).optional(),
  specialtyId: z.number().int().positive().nullable(),
  officeRoom: z.string().trim().max(255),
}).strict();

export const appointmentQuerySchema = z.object({
  patient_id: uuid.optional(),
  doctor_id: uuid.optional(),
}).strict();

export const appointmentSchema = z.object({
  patient_id: uuid.optional(),
  doctor_id: uuid,
  schedule_slot_id: uuid,
  appointment_type: z.enum(['offline', 'online']).default('offline'),
  scheduled_at: isoDateTime,
}).strict();

export const appointmentUpdateSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed', 'no_show']),
  diagnosis: z.string().trim().max(10000).optional().or(z.literal('')),
  prescription: z.string().trim().max(10000).optional().or(z.literal('')),
  notes: z.string().trim().max(10000).optional().or(z.literal('')),
}).strict();

export const medicalRecordSchema = z.object({
  patient_id: uuid,
  doctor_id: uuid.optional(),
  diagnosis: nonEmptyText(10000),
  diagnosis_type: z.enum(['chronic', 'acute', 'other']).default('other'),
  notes: z.string().trim().max(10000).optional().or(z.literal('')),
  recommendations: z.string().trim().max(10000).optional().or(z.literal('')),
}).strict();

export const medicalRecordRecommendationsSchema = z.object({
  recommendations: z.string().trim().max(10000).optional().or(z.literal('')),
}).strict();

export const prescriptionSchema = z.object({
  patient_id: uuid,
  doctor_id: uuid.optional(),
  medication_name: nonEmptyText(255),
  dosage_instructions: nonEmptyText(10000),
  duration_days: z.coerce.number().int().positive().max(3650).optional(),
  confirmOverride: z.boolean().optional(),
}).strict();

export const validateBody = (schema, { invalidMessage = 'Invalid request body', includeDetails = true } = {}) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error: invalidMessage,
      ...(includeDetails ? { details: result.error.issues } : {}),
    });
  }
  req.body = result.data;
  next();
};

export const validateParams = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.params);
  if (!result.success) {
    return res.status(400).json({ error: 'Invalid route parameters', details: result.error.issues });
  }
  req.params = result.data;
  next();
};

export const validateQuery = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    return res.status(400).json({ error: 'Invalid query parameters', details: result.error.issues });
  }
  req.validatedQuery = result.data;
  next();
};
