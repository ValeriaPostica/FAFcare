import { query } from '../config/db.js';

export async function ensureChatSchema() {
  await query(`
    ALTER TABLE conversations
      ADD COLUMN IF NOT EXISTS appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE;
    ALTER TABLE messages ADD COLUMN IF NOT EXISTS client_message_id UUID;
    ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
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

function getChatParticipant(user) {
  const role = user.role.toLowerCase();
  if (role === 'patient' && user.patientId) {
    return { column: 'patient_id', id: user.patientId };
  }
  if (role === 'doctor' && user.doctorId) {
    return { column: 'doctor_id', id: user.doctorId };
  }
  return null;
}

async function findAccessibleConversation(conversationId, user) {
  const participant = getChatParticipant(user);
  if (!participant?.id) return null;

  const { rows } = await query(
    `SELECT id FROM conversations WHERE id = $1 AND ${participant.column} = $2`,
    [conversationId, participant.id]
  );
  return rows[0] || null;
}

export async function getChatConversations(req, res, next) {
  try {
    const role = req.user.role.toLowerCase();
    const participant = getChatParticipant(req.user);
    if (!participant) {
      return res.status(403).json({ error: 'Chat access is unavailable for this account' });
    }

    const contactJoin = role === 'patient'
      ? `
        JOIN doctors d ON d.id = c.doctor_id
        JOIN users contact ON contact.id = d.user_id
        LEFT JOIN specialties s ON s.id = d.specialty_id
      `
      : `
        JOIN patients p ON p.id = c.patient_id
        JOIN users contact ON contact.id = p.user_id
      `;
    const contactFields = role === 'patient'
      ? `d.id AS contact_id, contact.id AS contact_user_id,
         contact.full_name AS contact_name, 'Doctor' AS contact_role,
         s.name AS specialty, d.office_room, d.rating_average, d.experience_years,
         NULL::date AS birth_date, NULL::varchar AS blood_type, NULL::text AS allergies,
         NULL::text AS chronic_conditions, NULL::varchar AS phone`
      : `p.id AS contact_id, contact.id AS contact_user_id,
         COALESCE(p.full_name, contact.full_name) AS contact_name, 'Patient' AS contact_role,
         NULL::varchar AS specialty, NULL::varchar AS office_room,
         NULL::numeric AS rating_average, NULL::integer AS experience_years,
         p.birth_date, p.blood_type, p.allergies, p.chronic_conditions, contact.phone`;

    const { rows } = await query(`
      WITH conversations_with_messages AS (
        SELECT c.id, c.appointment_id, c.patient_id, c.doctor_id,
               ${contactFields},
               to_char(a.scheduled_at, 'YYYY-MM-DD') AS appointment_date,
               to_char(a.scheduled_at, 'HH24:MI') AS appointment_time,
               last_message.id AS last_message_id,
               last_message.sender_id AS last_message_sender_id,
               CASE WHEN last_message.deleted_at IS NOT NULL
                 THEN 'This message was deleted'
                 ELSE last_message.text
               END AS last_message_text,
               to_char(last_message.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS last_message_created_at,
               last_message.created_at AS last_message_sort_at,
               to_char(peer_read.last_read_at, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS peer_last_read_at,
               COALESCE(unread.unread_count, 0) AS conversation_unread_count
        FROM conversations c
        ${contactJoin}
        LEFT JOIN appointments a ON a.id = c.appointment_id
        LEFT JOIN LATERAL (
          SELECT m.id, m.sender_id, m.text, m.created_at, m.deleted_at
          FROM messages m
          WHERE m.conversation_id = c.id
          ORDER BY m.created_at DESC, m.id DESC
          LIMIT 1
        ) last_message ON TRUE
        LEFT JOIN conversation_reads peer_read
          ON peer_read.conversation_id = c.id AND peer_read.user_id = contact.id
        LEFT JOIN conversation_reads own_read
          ON own_read.conversation_id = c.id AND own_read.user_id = $2
        LEFT JOIN LATERAL (
          SELECT COUNT(*)::int AS unread_count
          FROM messages m
          WHERE m.conversation_id = c.id
            AND m.sender_id <> $2
            AND m.created_at > COALESCE(own_read.last_read_at, '-infinity'::timestamp)
        ) unread ON TRUE
        WHERE c.${participant.column} = $1
          AND (a.id IS NULL OR a.status IS DISTINCT FROM 'cancelled')
          AND last_message.id IS NOT NULL
      ),
      ranked_conversations AS (
        SELECT conversations_with_messages.*,
               ROW_NUMBER() OVER (
                 PARTITION BY contact_id
                 ORDER BY last_message_sort_at DESC, last_message_id DESC
               ) AS contact_rank,
               SUM(conversation_unread_count) OVER (PARTITION BY contact_id) AS unread_count
        FROM conversations_with_messages
      )
      SELECT id, appointment_id, patient_id, doctor_id, contact_id, contact_user_id,
             contact_name, contact_role, specialty, office_room, rating_average, experience_years,
             birth_date, blood_type, allergies, chronic_conditions, phone, appointment_date, appointment_time,
             last_message_id, last_message_sender_id, last_message_text,
             last_message_created_at, peer_last_read_at, unread_count
      FROM ranked_conversations
      WHERE contact_rank = 1
      ORDER BY last_message_sort_at DESC, last_message_id DESC
    `, [participant.id, req.user.userId]);

    res.json(rows);
  } catch (error) { next(error); }
}

export async function getChatContacts(req, res, next) {
  try {
    const role = req.user.role.toLowerCase();
    const participant = getChatParticipant(req.user);
    const search = req.validatedQuery?.search?.trim();
    if (!participant) {
      return res.status(403).json({ error: 'Chat access is unavailable for this account' });
    }
    if (!search) return res.json([]);

    const { rows } = role === 'patient'
      ? await query(`
        WITH matched_contacts AS (
          SELECT DISTINCT ON (d.id)
                 d.id AS contact_id, contact.id AS contact_user_id,
                 contact.full_name AS contact_name, 'Doctor' AS contact_role,
                 s.name AS specialty, d.office_room, d.rating_average, d.experience_years,
                 NULL::date AS birth_date, NULL::varchar AS blood_type, NULL::text AS allergies,
                 NULL::text AS chronic_conditions, NULL::varchar AS phone,
                 a.id AS appointment_id,
                 to_char(a.scheduled_at, 'YYYY-MM-DD') AS appointment_date,
                 to_char(a.scheduled_at, 'HH24:MI') AS appointment_time,
                 a.scheduled_at AS appointment_sort_at
          FROM appointments a
          JOIN doctors d ON d.id = a.doctor_id
          JOIN users contact ON contact.id = d.user_id
          LEFT JOIN specialties s ON s.id = d.specialty_id
          WHERE a.patient_id = $1
            AND a.status IS DISTINCT FROM 'cancelled'
            AND (contact.full_name ILIKE $2 OR s.name ILIKE $2)
          ORDER BY d.id, a.scheduled_at DESC, a.id DESC
        )
        SELECT * FROM matched_contacts ORDER BY appointment_sort_at DESC LIMIT 50
      `, [participant.id, `%${search}%`])
      : await query(`
        WITH matched_contacts AS (
          SELECT DISTINCT ON (p.id)
                 p.id AS contact_id, contact.id AS contact_user_id,
                 COALESCE(p.full_name, contact.full_name) AS contact_name, 'Patient' AS contact_role,
                 NULL::varchar AS specialty, NULL::varchar AS office_room,
                 NULL::numeric AS rating_average, NULL::integer AS experience_years,
                 p.birth_date, p.blood_type, p.allergies, p.chronic_conditions, contact.phone,
                 a.id AS appointment_id,
                 to_char(a.scheduled_at, 'YYYY-MM-DD') AS appointment_date,
                 to_char(a.scheduled_at, 'HH24:MI') AS appointment_time,
                 a.scheduled_at AS appointment_sort_at
          FROM appointments a
          JOIN patients p ON p.id = a.patient_id
          JOIN users contact ON contact.id = p.user_id
          WHERE a.doctor_id = $1
            AND a.status IS DISTINCT FROM 'cancelled'
            AND COALESCE(p.full_name, contact.full_name) ILIKE $2
          ORDER BY p.id, a.scheduled_at DESC, a.id DESC
        )
        SELECT * FROM matched_contacts ORDER BY appointment_sort_at DESC LIMIT 50
      `, [participant.id, `%${search}%`]);

    res.json(rows);
  } catch (error) { next(error); }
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
    const values = [conversation.id, req.user.userId];
    let cursor = '';
    let order = 'DESC';
    if (before_created_at) {
      values.push(before_created_at, before_id);
      cursor = 'AND (m.created_at, m.id) < ($3::timestamp, $4::uuid)';
    } else if (after_created_at) {
      values.push(after_created_at, after_id);
      cursor = 'AND (m.created_at, m.id) > ($3::timestamp, $4::uuid)';
      order = 'ASC';
    }

    const { rows } = await query(`
      SELECT m.id, m.conversation_id, m.sender_id, m.client_message_id,
             CASE WHEN m.deleted_at IS NOT NULL THEN 'This message was deleted' ELSE m.text END AS text,
             m.deleted_at, m.message_type,
             CASE WHEN m.sender_id = $2 AND EXISTS (
               SELECT 1 FROM conversation_reads cr
               WHERE cr.conversation_id = m.conversation_id
                 AND cr.user_id <> $2
                 AND cr.last_read_at >= m.created_at
             ) THEN TRUE ELSE FALSE END AS seen,
             to_char(m.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
             u.full_name AS sender_name
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = $1 ${cursor}
      ORDER BY m.created_at ${order}, m.id ${order}
      LIMIT 100
    `, values);
    if (order === 'DESC') {
      rows.reverse();
    }

    res.json(rows);
  } catch (error) { next(error); }
}

export async function deleteChatMessage(req, res, next) {
  try {
    const participant = getChatParticipant(req.user);
    if (!participant) {
      return res.status(403).json({ error: 'Chat access is unavailable for this account' });
    }

    const { rows } = await query(`
      UPDATE messages m
      SET deleted_at = COALESCE(m.deleted_at, CURRENT_TIMESTAMP)
      FROM conversations c
      WHERE m.id = $1
        AND m.sender_id = $2
        AND m.conversation_id = c.id
        AND c.${participant.column} = $3
      RETURNING m.id, m.deleted_at
    `, [req.params.messageId, req.user.userId, participant.id]);

    if (!rows[0]) return res.status(404).json({ error: 'Message not found' });
    res.json({ id: rows[0].id, text: 'This message was deleted', deleted_at: rows[0].deleted_at });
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
             m.deleted_at, m.message_type, FALSE AS seen,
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
