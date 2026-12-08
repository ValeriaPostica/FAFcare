import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = path.join(__dirname, '../assets/fonts');

// Inter ships with the backend so Romanian characters (ă â î ș ț) render correctly;
// the built-in PDF fonts (Times/Helvetica) cannot display them.
const FONTS = {
  regular: path.join(FONT_DIR, 'Inter-Regular.otf'),
  semibold: path.join(FONT_DIR, 'Inter-SemiBold.otf'),
  bold: path.join(FONT_DIR, 'Inter-Bold.otf'),
};

const COLORS = {
  brand: '#103f42',
  teal: '#0f766e',
  emerald: '#10b981',
  mint: '#b8e3dc',
  ink: '#172b2d',
  body: '#334155',
  muted: '#64748b',
  border: '#dbe4e5',
  hairline: '#e2e8f0',
  cardBg: '#f8fafc',
  white: '#ffffff',
};

const PAGE = { width: 595.28, height: 841.89, margin: 40 };
const CONTENT_W = PAGE.width - PAGE.margin * 2;
const CONTENT_TOP = 56; // y where content starts on pages after the first
const CONTENT_BOTTOM = PAGE.height - 64; // keep clear of the footer

const NOT_RECORDED = 'Not recorded';

const isEmpty = (value) => value === null || value === undefined || String(value).trim() === '';
const text = (value, fallback = NOT_RECORDED) => (isEmpty(value) ? fallback : String(value).trim());

const formatDate = (value) => {
  if (isEmpty(value)) return NOT_RECORDED;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

const capitalize = (value) => {
  const s = String(value).trim();
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
};

/* ------------------------------ helpers ------------------------------ */

function setFont(doc, weight, size, color = COLORS.ink) {
  return doc.font(weight).fontSize(size).fillColor(color);
}

function measure(doc, str, weight, size, width, options = {}) {
  doc.font(weight).fontSize(size);
  return doc.heightOfString(str, { width, ...options });
}

function ensureSpace(doc, height) {
  if (doc.y + height > CONTENT_BOTTOM) {
    doc.addPage();
    doc.y = CONTENT_TOP;
  }
}

function drawPill(doc, label, x, y, { fg, bg, size = 6.5 }) {
  doc.font('bold').fontSize(size);
  const width = doc.widthOfString(label, { characterSpacing: 0.6 }) + 12;
  doc.roundedRect(x, y, width, 14, 7).fill(bg);
  doc.fillColor(fg).text(label, x + 6, y + 4.2, { characterSpacing: 0.6, lineBreak: false });
  return width;
}

/* ------------------------------ sections ------------------------------ */

function drawCover(doc, patient) {
  const x = PAGE.margin;
  const top = PAGE.margin;
  const height = 160;
  const pad = 24;

  doc.roundedRect(x, top, CONTENT_W, height, 12).fill(COLORS.brand);

  // subtle decorative circles, clipped to the banner
  doc.save();
  doc.roundedRect(x, top, CONTENT_W, height, 12).clip();
  doc.opacity(0.06).fillColor(COLORS.white);
  doc.circle(x + CONTENT_W - 30, top + 10, 90).fill();
  doc.circle(x + CONTENT_W - 110, top + height + 20, 60).fill();
  doc.restore();

  setFont(doc, 'bold', 7.5, COLORS.mint).text('REPUBLIC OF MOLDOVA   •   FAFCARE HEALTH SYSTEM', x + pad, top + 20, {
    characterSpacing: 1.6, lineBreak: false,
  });
  setFont(doc, 'bold', 7.5, '#8fd3c6').text('ELECTRONIC HEALTH PASSPORT & RECORD', x + pad, top + 44, {
    characterSpacing: 1.4, lineBreak: false,
  });
  setFont(doc, 'bold', 27, COLORS.white).text('Individual Medical Booklet', x + pad, top + 58, { lineBreak: false });

  doc.save().opacity(0.25).strokeColor(COLORS.white).lineWidth(0.7)
    .moveTo(x + pad, top + 102).lineTo(x + CONTENT_W - pad, top + 102).stroke().restore();

  setFont(doc, 'bold', 7, COLORS.mint).text('AUTHORIZED HOLDER', x + pad, top + 115, { characterSpacing: 1.2, lineBreak: false });
  setFont(doc, 'bold', 16, COLORS.white).text(text(patient.full_name, 'Unknown patient'), x + pad, top + 127, {
    width: CONTENT_W - pad * 2 - 150, lineBreak: false, ellipsis: true,
  });

  // right-hand ID pills
  const idLabel = `ID: PAT-${String(patient.id || '').slice(0, 8)}`;
  doc.font('bold').fontSize(8);
  const idW = doc.widthOfString(idLabel) + 20;
  const idX = x + CONTENT_W - pad - idW;
  doc.save().opacity(0.14).roundedRect(idX, top + 114, idW, 22, 6).fill(COLORS.white).restore();
  setFont(doc, 'bold', 8, COLORS.white).text(idLabel, idX + 10, top + 121, { lineBreak: false });

  setFont(doc, 'regular', 7.5, COLORS.mint).text('Signed & secured', idX, top + 140, {
    width: idW, align: 'right', lineBreak: false,
  });

  doc.y = top + height + 10;
  setFont(doc, 'regular', 8, COLORS.muted).text(
    `Generated ${new Date().toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}`,
    PAGE.margin, doc.y, { width: CONTENT_W, align: 'right', lineBreak: false },
  );
  doc.y += 26;
}

function drawSectionTitle(doc, title, count) {
  ensureSpace(doc, 70);
  const y = doc.y;
  doc.rect(PAGE.margin, y, CONTENT_W, 2).fill(COLORS.teal);
  setFont(doc, 'bold', 14, COLORS.brand).text(title, PAGE.margin, y + 12, { lineBreak: false });
  if (count !== undefined) {
    setFont(doc, 'semibold', 8.5, COLORS.muted).text(
      `${count} ${count === 1 ? 'entry' : 'entries'}`, PAGE.margin, y + 15, {
        width: CONTENT_W, align: 'right', lineBreak: false,
      },
    );
  }
  doc.y = y + 40;
}

function drawFieldGrid(doc, fields) {
  const gap = 24;
  const colW = (CONTENT_W - gap) / 2;

  for (let i = 0; i < fields.length; i += 2) {
    const row = fields.slice(i, i + 2);
    const heights = row.map((f) => measure(doc, text(f.value), 'semibold', 10.5, colW));
    const rowH = 12 + Math.max(...heights) + 10;
    ensureSpace(doc, rowH + 6);
    const y = doc.y;

    row.forEach((field, col) => {
      const x = PAGE.margin + col * (colW + gap);
      setFont(doc, 'bold', 6.8, COLORS.muted).text(field.label.toUpperCase(), x, y, {
        characterSpacing: 0.9, width: colW, lineBreak: false,
      });
      setFont(doc, 'semibold', 10.5, isEmpty(field.value) ? COLORS.muted : COLORS.ink)
        .text(text(field.value), x, y + 12, { width: colW });
      doc.moveTo(x, y + rowH - 4).lineTo(x + colW, y + rowH - 4)
        .lineWidth(0.6).strokeColor(COLORS.hairline).stroke();
    });
    doc.y = y + rowH + 6;
  }
  doc.y += 6;
}

function drawEmptyState(doc, message) {
  ensureSpace(doc, 50);
  const y = doc.y;
  doc.save().dash(3, { space: 3 }).lineWidth(0.8).strokeColor(COLORS.border)
    .roundedRect(PAGE.margin, y, CONTENT_W, 40, 8).stroke().undash().restore();
  setFont(doc, 'regular', 9.5, COLORS.muted).text(message, PAGE.margin, y + 14, {
    width: CONTENT_W, align: 'center', lineBreak: false,
  });
  doc.y = y + 52;
}

/**
 * Generic card: accent bar + header (title / right label) + optional pills + labeled text blocks.
 * Measures first so the whole card stays on one page whenever it fits.
 */
function drawCard(doc, { accent, title, rightLabel, pills = [], meta, blocks = [], footnote }) {
  const padX = 16;
  const padY = 12;
  const innerX = PAGE.margin + padX + 4;
  const innerW = CONTENT_W - padX * 2 - 4;
  const rightW = rightLabel ? 120 : 0;
  const titleW = innerW - (rightW ? rightW + 10 : 0);

  const visiblePills = pills.filter((p) => p && p.label);
  const pillsH = visiblePills.length ? 20 : 0;
  const titleH = measure(doc, text(title, 'Untitled'), 'bold', 11.5, titleW);
  const metaH = meta ? measure(doc, meta, 'regular', 8.5, innerW) + 4 : 0;
  const blockHs = blocks.map((b) => 8 + 9 + measure(doc, b.value, 'regular', 9.5, innerW, { lineGap: 1.5 }));
  const footH = footnote ? 16 : 0;
  const height = padY * 2 + pillsH + titleH + metaH + blockHs.reduce((a, b) => a + b, 0) + footH;

  const fits = height <= CONTENT_BOTTOM - CONTENT_TOP;
  ensureSpace(doc, fits ? height : 120);
  let y = doc.y;

  if (fits) {
    doc.roundedRect(PAGE.margin, y, CONTENT_W, height, 8).fillAndStroke(COLORS.cardBg, COLORS.border);
    doc.roundedRect(PAGE.margin, y, 4, height, 2).fill(accent);
  }

  let cursor = y + padY;
  if (visiblePills.length) {
    let px = innerX;
    visiblePills.forEach((p) => { px += drawPill(doc, p.label, px, cursor, p) + 5; });
    cursor += pillsH;
  }

  setFont(doc, 'bold', 11.5, COLORS.ink).text(text(title, 'Untitled'), innerX, cursor, { width: titleW });
  if (rightLabel) {
    setFont(doc, 'semibold', 8.5, COLORS.muted).text(rightLabel, innerX + innerW - rightW, cursor + 2, {
      width: rightW, align: 'right', lineBreak: false,
    });
  }
  cursor += titleH;

  if (meta) {
    setFont(doc, 'regular', 8.5, COLORS.muted).text(meta, innerX, cursor + 2, { width: innerW });
    cursor += metaH;
  }

  blocks.forEach((block, idx) => {
    cursor += 8;
    setFont(doc, 'bold', 6.8, COLORS.teal).text(block.label.toUpperCase(), innerX, cursor, {
      characterSpacing: 0.9, lineBreak: false,
    });
    setFont(doc, 'regular', 9.5, COLORS.body).text(block.value, innerX, cursor + 9, { width: innerW, lineGap: 1.5 });
    cursor += blockHs[idx] - 8;
  });

  if (footnote) {
    setFont(doc, 'regular', 7, COLORS.muted).text(footnote, innerX, cursor + 6, { width: innerW, lineBreak: false });
  }

  doc.y = fits ? y + height + 10 : Math.max(doc.y, cursor) + 14;
}

function drawFooters(doc, patient) {
  const range = doc.bufferedPageRange();
  const label = text(patient.full_name, 'Patient');

  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    // Footer sits inside the bottom margin; zero it so PDFKit doesn't add a page.
    doc.page.margins.bottom = 0;

    if (i > range.start) {
      setFont(doc, 'semibold', 7.5, COLORS.muted).text(`FAFcare  •  Medical booklet  •  ${label}`, PAGE.margin, 24, {
        width: CONTENT_W, lineBreak: false, ellipsis: true,
      });
    }

    const y = PAGE.height - 38;
    doc.moveTo(PAGE.margin, y).lineTo(PAGE.width - PAGE.margin, y).lineWidth(0.6).strokeColor(COLORS.border).stroke();
    setFont(doc, 'regular', 7.5, COLORS.muted).text(
      'Confidential medical document — intended for the patient and treating physicians only.',
      PAGE.margin, y + 9, { width: CONTENT_W - 90, lineBreak: false },
    );
    setFont(doc, 'semibold', 7.5, COLORS.muted).text(
      `Page ${i - range.start + 1} of ${range.count}`, PAGE.width - PAGE.margin - 90, y + 9, {
        width: 90, align: 'right', lineBreak: false,
      },
    );
  }
}

/* ------------------------------ public API ------------------------------ */

export function streamMedicalBookletPdf(res, bookletData) {
  const patient = bookletData.patient;
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: PAGE.margin, bottom: PAGE.margin, left: PAGE.margin, right: PAGE.margin },
    bufferPages: true,
    info: {
      Title: `FAFcare Medical Booklet - ${text(patient.full_name, 'Patient')}`,
      Author: 'FAFcare Health System',
      Subject: 'Individual Medical Booklet',
    },
  });
  doc.registerFont('regular', FONTS.regular);
  doc.registerFont('semibold', FONTS.semibold);
  doc.registerFont('bold', FONTS.bold);

  const patientId = String(patient.id ?? 'unknown').replace(/[^a-zA-Z0-9-]/g, '');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="FAFcare_Medical_Booklet_${patientId}.pdf"`);
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

  doc.pipe(res);

  drawCover(doc, patient);

  drawSectionTitle(doc, 'Patient Personal Record');
  drawFieldGrid(doc, [
    { label: 'Full name', value: patient.full_name },
    { label: 'Date of birth', value: isEmpty(patient.birth_date) ? null : formatDate(patient.birth_date) },
    { label: 'Gender', value: patient.gender },
    { label: 'Medical insurance', value: patient.insurance_type },
    { label: 'Blood type / Rh', value: patient.blood_type },
    { label: 'Known allergies', value: isEmpty(patient.allergies) ? 'None recorded' : patient.allergies },
    { label: 'Chronic conditions', value: isEmpty(patient.chronic_conditions) ? 'None recorded' : patient.chronic_conditions },
    { label: 'Emergency contact', value: patient.emergency_contact_name },
    { label: 'Emergency contact phone', value: patient.emergency_contact_phone },
  ]);

  const records = bookletData.verified_records || [];
  drawSectionTitle(doc, 'Illness History & Diagnoses', records.length);
  if (records.length === 0) {
    drawEmptyState(doc, 'No verified clinical records.');
  } else {
    records.forEach((record) => {
      const doctorLine = record.verified_by_doctor
        ? `${record.verified_by_doctor}${record.doctor_specialty ? `  •  ${record.doctor_specialty}` : ''}`
        : null;
      const blocks = [];
      if (!isEmpty(record.notes)) blocks.push({ label: 'Notes', value: String(record.notes).trim() });
      if (!isEmpty(record.recommendations)) blocks.push({ label: 'Recommendations', value: String(record.recommendations).trim() });

      drawCard(doc, {
        accent: COLORS.emerald,
        title: record.diagnosis,
        rightLabel: formatDate(record.created_at),
        pills: [
          record.diagnosis_type ? { label: String(record.diagnosis_type).toUpperCase(), fg: COLORS.teal, bg: '#d1fae5' } : null,
          { label: 'VERIFIED', fg: COLORS.white, bg: COLORS.teal },
        ],
        meta: doctorLine ? `Verified by ${doctorLine}` : null,
        blocks,
        footnote: record.digital_signature_hash
          ? `Digital signature: ${String(record.digital_signature_hash).slice(0, 24)}…`
          : null,
      });
    });
  }

  const prescriptions = bookletData.active_prescriptions || [];
  doc.y += 6;
  drawSectionTitle(doc, 'Active Prescriptions', prescriptions.length);
  if (prescriptions.length === 0) {
    drawEmptyState(doc, 'No active prescriptions.');
  } else {
    prescriptions.forEach((rx) => {
      const duration = rx.duration_days ? `${rx.duration_days} days` : 'Continuous';
      const meta = [
        duration,
        rx.doctor_name ? `Issued by ${rx.doctor_name}` : null,
        rx.issued_at ? formatDate(rx.issued_at) : null,
      ].filter(Boolean).join('  •  ');

      drawCard(doc, {
        accent: COLORS.teal,
        title: rx.medication_name,
        pills: [{ label: capitalize(rx.status || 'active').toUpperCase(), fg: COLORS.teal, bg: '#d1fae5' }],
        meta,
        blocks: [{ label: 'Instructions', value: text(rx.dosage_instructions) }],
      });
    });
  }

  drawFooters(doc, patient);
  doc.end();
}
