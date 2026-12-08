import { query } from '../config/db.js';

export async function ensureChatSchema() {
  await query(`
    ALTER TABLE conversations
      ADD COLUMN IF NOT EXISTS appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE;
    ALTER TABLE messages ADD COLUMN IF NOT EXISTS client_message_id UUID;
    CREATE UNIQUE INDEX IF NOT EXISTS conversations_appointment_id_unique_idx
      ON conversations (appointment_id) WHERE appointment_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS messages_idempotency_idx
      ON messages (conversation_id, sender_id, client_message_id)
      WHERE client_message_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS messages_conversation_created_idx
      ON messages (conversation_id, created_at, id);
    CREATE TABLE IF NOT EXISTS conversation_reads (
      conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      last_read_at TIMESTAMP NOT NULL DEFAULT '-infinity',
      PRIMARY KEY (conversation_id, user_id)
    );
  `);
}

async function findAccessibleConversation(conversationId, user) {
  const role = user.role.toLowerCase();
  const participant = role === 'patient'
    ? { column: 'patient_id', id: user.patientId }
    : role === 'doctor'
      ? { column: 'doctor_id', id: user.doctorId }
      : null;

  if (!participant?.id) return null;

  const { rows } = await query(
    `SELECT id FROM conversations WHERE id = $1 AND ${participant.column} = $2`,
    [conversationId, participant.id]
  );
  return rows[0] || null;
}

export async function openAppointmentConversation(req, res, next) {
  try {
    const role = req.user.role.toLowerCase();
    const participant = role === 'patient'
      ? { column: 'patient_id', id: req.user.patientId }
      : { column: 'doctor_id', id: req.user.doctorId };

    const { rows: appointments } = await query(`
      SELECT id, patient_id, doctor_id
      FROM appointments
      WHERE id = $1 AND ${participant.column} = $2
        AND status IS DISTINCT FROM 'cancelled'
    `, [req.body.appointment_id, participant.id]);
    const appointment = appointments[0];
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    const { rows: inserted } = await query(`
      INSERT INTO conversations (patient_id, doctor_id, appointment_id)
      VALUES ($1, $2, $3)
      ON CONFLICT (appointment_id) WHERE appointment_id IS NOT NULL DO NOTHING
      RETURNING id, patient_id, doctor_id, appointment_id
    `, [appointment.patient_id, appointment.doctor_id, appointment.id]);
    const conversation = inserted[0] || (await query(`
      SELECT id, patient_id, doctor_id, appointment_id
      FROM conversations WHERE appointment_id = $1
    `, [appointment.id])).rows[0];

    res.status(inserted[0] ? 201 : 200).json(conversation);
  } catch (error) { next(error); }
}

export async function getUnreadChatCounts(req, res, next) {
  try {
    const role = req.user.role.toLowerCase();
    const participant = role === 'patient'
      ? { column: 'c.patient_id', id: req.user.patientId }
      : role === 'doctor'
        ? { column: 'c.doctor_id', id: req.user.doctorId }
        : null;

    if (!participant?.id) {
      return res.status(403).json({ error: 'Chat access is unavailable for this account' });
    }

    const { rows } = await query(`
      SELECT c.appointment_id,
             COUNT(m.id) FILTER (
               WHERE m.sender_id <> $2
                 AND m.created_at > COALESCE(cr.last_read_at, '-infinity'::timestamp)
             )::int AS unread_count
      FROM conversations c
      JOIN appointments a ON a.id = c.appointment_id
      LEFT JOIN conversation_reads cr
        ON cr.conversation_id = c.id AND cr.user_id = $2
      LEFT JOIN messages m ON m.conversation_id = c.id
      WHERE ${participant.column} = $1
        AND a.status IS DISTINCT FROM 'cancelled'
      GROUP BY c.id, c.appointment_id
    `, [participant.id, req.user.userId]);

    res.json(rows);
  } catch (error) { next(error); }
}

export async function markConversationRead(req, res, next) {
  try {
    const conversation = await findAccessibleConversation(req.params.id, req.user);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    await query(`
      INSERT INTO conversation_reads (conversation_id, user_id, last_read_at)
      VALUES ($1, $2, CURRENT_TIMESTAMP)
      ON CONFLICT (conversation_id, user_id)
      DO UPDATE SET last_read_at = GREATEST(
        conversation_reads.last_read_at,
        EXCLUDED.last_read_at
      )
    `, [conversation.id, req.user.userId]);

    res.json({ conversation_id: conversation.id, read: true });
  } catch (error) { next(error); }
}

export async function getConversationMessages(req, res, next) {
  try {
    const conversation = await findAccessibleConversation(req.params.id, req.user);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const { before_created_at, before_id, after_created_at, after_id } = req.validatedQuery || {};
    let rows;
    if (before_created_at) {
      ({ rows } = await query(`
        SELECT m.id, m.conversation_id, m.sender_id, m.client_message_id, m.text,
               m.message_type,
               to_char(m.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
               u.full_name AS sender_name
        FROM messages m
        JOIN users u ON u.id = m.sender_id
        WHERE m.conversation_id = $1
          AND (m.created_at, m.id) < ($2::timestamp, $3::uuid)
        ORDER BY m.created_at DESC, m.id DESC
        LIMIT 100
      `, [conversation.id, before_created_at, before_id]));
      rows.reverse();
    } else if (after_created_at) {
      ({ rows } = await query(`
        SELECT m.id, m.conversation_id, m.sender_id, m.client_message_id, m.text,
               m.message_type,
               to_char(m.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
               u.full_name AS sender_name
        FROM messages m
        JOIN users u ON u.id = m.sender_id
        WHERE m.conversation_id = $1
          AND (m.created_at, m.id) > ($2::timestamp, $3::uuid)
        ORDER BY m.created_at ASC, m.id ASC
        LIMIT 100
      `, [conversation.id, after_created_at, after_id]));
    } else {
      ({ rows } = await query(`
        SELECT m.id, m.conversation_id, m.sender_id, m.client_message_id, m.text,
               m.message_type,
               to_char(m.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
               u.full_name AS sender_name
        FROM messages m
        JOIN users u ON u.id = m.sender_id
        WHERE m.conversation_id = $1
        ORDER BY m.created_at DESC, m.id DESC
        LIMIT 100
      `, [conversation.id]));
      rows.reverse();
    }

    res.json(rows);
  } catch (error) { next(error); }
}

export async function createChatMessage(req, res, next) {
  try {
    const { conversation_id, client_message_id, text } = req.body;
    const conversation = await findAccessibleConversation(conversation_id, req.user);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const { rows: inserted } = await query(`
      INSERT INTO messages (conversation_id, sender_id, client_message_id, text)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (conversation_id, sender_id, client_message_id)
        WHERE client_message_id IS NOT NULL
      DO NOTHING
      RETURNING id
    `, [conversation.id, req.user.userId, client_message_id, text]);

    const messageId = inserted[0]?.id;
    const { rows } = await query(`
      SELECT m.id, m.conversation_id, m.sender_id, m.client_message_id, m.text,
             m.message_type,
             to_char(m.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
             u.full_name AS sender_name
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = $1
        AND m.sender_id = $2
        AND ${messageId ? 'm.id = $3' : 'm.client_message_id = $3'}
    `, messageId
      ? [conversation.id, req.user.userId, messageId]
      : [conversation.id, req.user.userId, client_message_id]);

    res.status(messageId ? 201 : 200).json(rows[0]);
  } catch (error) { next(error); }
}
