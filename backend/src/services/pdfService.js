import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

/* ---------------- Settings ---------------- */
const TIME_ZONE = 'Europe/Chisinau';
const LOCALE = 'en-GB';

const FONT_DIR = process.env.PDF_FONT_DIR
  || path.join(path.dirname(fileURLToPath(import.meta.url)), 'fonts');
const FONT_FILES = {
  regular: path.join(FONT_DIR, 'NotoSans-Regular.ttf'),
  bold: path.join(FONT_DIR, 'NotoSans-Bold.ttf'),
};

const COLORS = {
  brand: '#103f42',
  brandLight: '#b8e3dc',
  teal: '#0f766e',
  emerald: '#10b981',
  ink: '#172b2d',
  muted: '#64748b',
  line: '#e2e8f0',
  cardBg: '#f8fafc',
  cardBorder: '#dbe4e5',
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/* ---------------- Formatting ---------------- */
const formatValue = (value) => {
  if (value === null || value === undefined || value === '') return 'Not recorded';
  return String(value);
};

// Date without time (date of birth). No timezone conversion, so the day never shifts.
const formatDateOnly = (value) => {
  if (!value) return 'Not recorded';
  let year;
  let month;
  let day;
  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) return value;
    [, year, month, day] = match.map(Number);
  } else if (value instanceof Date && !Number.isNaN(value.getTime())) {
    // pg parses DATE columns as local midnight, so local getters are correct
    year = value.getFullYear();
    month = value.getMonth() + 1;
    day = value.getDate();
  } else {
    return String(value);
  }
  return `${String(day).padStart(2, '0')} ${MONTHS[month - 1]} ${year}`;
};

// Moment in time -> clinic timezone, date + time (24h)
const formatDateTime = (value) => {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date).replace(' at ', ', ');
};

/* ---------------- Fonts ---------------- */
function setupFonts(doc) {
  const hasCustom = fs.existsSync(FONT_FILES.regular) && fs.existsSync(FONT_FILES.bold);
  if (hasCustom) {
    doc.registerFont('Body', FONT_FILES.regular);
    doc.registerFont('Body-Bold', FONT_FILES.bold);
    return { regular: 'Body', bold: 'Body-Bold' };
  }
  console.warn(`[pdf] Custom fonts not found in ${FONT_DIR}, falling back to Times (no Cyrillic support).`);
  return { regular: 'Times-Roman', bold: 'Times-Bold' };
}

/* ---------------- Layout helpers ---------------- */
const bottomLimit = (doc) => doc.page.height - doc.page.margins.bottom - 20;

function ensureSpace(doc, height) {
  if (doc.y + height > bottomLimit(doc)) doc.addPage();
}

function renderCover(doc, fonts, patient, patientId) {
  const x = doc.page.margins.left;
  const w = doc.page.width - x - doc.page.margins.right;
  const top = doc.y;
  const h = 150;

  doc.save();
  doc.roundedRect(x, top, w, h, 12).fill(COLORS.brand);
  doc.restore();

  doc.fillColor(COLORS.brandLight).font(fonts.bold).fontSize(8)
    .text('REPUBLIC OF MOLDOVA  •  FAFCARE HEALTH SYSTEM', x + 24, top + 20, { characterSpacing: 1.2 });
  doc.fillColor('#ffffff').font(fonts.bold).fontSize(24)
    .text('Individual Medical Booklet', x + 24, top + 38);
  doc.fillColor(COLORS.brandLight).font(fonts.regular).fontSize(9)
    .text('Electronic Health Passport & Record', x + 24, top + 70);

  doc.moveTo(x + 24, top + 92).lineTo(x + w - 24, top + 92)
    .strokeColor('#ffffff').strokeOpacity(0.25).lineWidth(0.7).stroke();
  doc.strokeOpacity(1);

  doc.fillColor(COLORS.brandLight).font(fonts.bold).fontSize(7.5)
    .text('AUTHORIZED HOLDER', x + 24, top + 102, { characterSpacing: 1 });
  doc.fillColor('#ffffff').font(fonts.bold).fontSize(15)
    .text(formatValue(patient.full_name), x + 24, top + 114, { width: w - 200, lineBreak: false, ellipsis: true });
  doc.fillColor(COLORS.brandLight).font(fonts.regular).fontSize(8.5)
    .text(`Patient ID: PAT-${String(patientId).slice(0, 8)}`, x + w - 180, top + 118, { width: 156, align: 'right' });

  doc.fillColor(COLORS.muted).font(fonts.regular).fontSize(9)
    .text(`Generated: ${formatDateTime(new Date())}`, x, top + h + 10);
  doc.y = top + h + 30;
  doc.x = x;
  doc.fillColor(COLORS.ink);
}

function renderSectionTitle(doc, fonts, number, title) {
  ensureSpace(doc, 60);
  const x = doc.page.margins.left;
  const w = doc.page.width - x - doc.page.margins.right;
  doc.moveDown(0.6);
  const y = doc.y;
  doc.moveTo(x, y).lineTo(x + w, y).strokeColor(COLORS.teal).lineWidth(2).stroke();
  doc.fillColor(COLORS.ink).font(fonts.bold).fontSize(15)
    .text(`${number}. ${title}`, x, y + 10);
  doc.moveDown(0.6);
  doc.x = x;
}

// Two-column profile grid
function renderProfileGrid(doc, fonts, items) {
  const x = doc.page.margins.left;
  const w = doc.page.width - x - doc.page.margins.right;
  const gap = 24;
  const colW = (w - gap) / 2;

  const measure = (value, width) => {
    doc.font(fonts.bold).fontSize(11);
    return doc.heightOfString(formatValue(value), { width });
  };

  for (let i = 0; i < items.length; i += 2) {
    const row = items.slice(i, i + 2);
    const rowH = Math.max(...row.map((it) => 14 + measure(it.value, colW))) + 12;
    ensureSpace(doc, rowH);
    const y = doc.y;
    row.forEach((it, idx) => {
      const cx = x + idx * (colW + gap);
      doc.fillColor(COLORS.muted).font(fonts.bold).fontSize(7.5)
        .text(it.label.toUpperCase(), cx, y, { width: colW, characterSpacing: 0.7 });
      doc.fillColor(COLORS.ink).font(fonts.bold).fontSize(11)
        .text(formatValue(it.value), cx, y + 12, { width: colW });
      doc.moveTo(cx, y + rowH - 6).lineTo(cx + colW, y + rowH - 6)
        .strokeColor(COLORS.line).lineWidth(0.7).stroke();
    });
    doc.y = y + rowH;
  }
  doc.x = x;
}

// Card with emerald left bar: title, right-aligned meta, then label/value lines
function renderCard(doc, fonts, { title, meta, lines }) {
  const x = doc.page.margins.left;
  const w = doc.page.width - x - doc.page.margins.right;
  const pad = 14;
  const innerW = w - pad * 2 - 4;

  doc.font(fonts.bold).fontSize(12);
  const titleH = doc.heightOfString(formatValue(title), { width: innerW - 150 });

  const visibleLines = lines.filter((l) => l.value !== null && l.value !== undefined && l.value !== '');
  let linesH = 0;
  visibleLines.forEach((l) => {
    doc.font(fonts.regular).fontSize(10);
    linesH += doc.heightOfString(`${l.label}: ${l.value}`, { width: innerW }) + 4;
  });

  const cardH = pad + Math.max(titleH, 14) + 6 + linesH + pad - 4;
  ensureSpace(doc, Math.min(cardH, 200));

  const y = doc.y;
  doc.save();
  doc.roundedRect(x, y, w, cardH, 8).fillAndStroke(COLORS.cardBg, COLORS.cardBorder);
  doc.rect(x, y + 1, 4, cardH - 2).fill(COLORS.emerald);
  doc.restore();

  const tx = x + pad + 4;
  doc.fillColor(COLORS.ink).font(fonts.bold).fontSize(12)
    .text(formatValue(title), tx, y + pad, { width: innerW - 150 });
  if (meta) {
    doc.fillColor(COLORS.muted).font(fonts.regular).fontSize(8.5)
      .text(meta, x + w - pad - 150, y + pad + 2, { width: 150, align: 'right' });
  }

  let cy = y + pad + Math.max(titleH, 14) + 6;
  visibleLines.forEach((l) => {
    doc.fillColor(COLORS.ink).font(fonts.bold).fontSize(10)
      .text(`${l.label}: `, tx, cy, { width: innerW, continued: true });
    doc.font(fonts.regular).text(String(l.value));
    cy = doc.y + 4;
  });

  doc.y = y + cardH + 10;
  doc.x = x;
}

function renderEmpty(doc, fonts, text) {
  doc.fillColor(COLORS.muted).font(fonts.regular).fontSize(10.5)
    .text(text, doc.page.margins.left, doc.y);
}

function renderFooters(doc, fonts) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    const { left, right, bottom } = doc.page.margins;
    const w = doc.page.width - left - right;
    const y = doc.page.height - bottom + 8;
    doc.page.margins.bottom = 0; // allow drawing in the margin without creating a new page
    doc.fillColor(COLORS.muted).font(fonts.regular).fontSize(8)
      .text('FAFcare  •  Secure electronic medical record', left, y, { width: w / 2, lineBreak: false });
    doc.text(`Page ${i + 1} of ${range.count}`, left + w / 2, y, { width: w / 2, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }
}

/* ---------------- Main ---------------- */
export function streamMedicalBookletPdf(res, bookletData) {
  const patient = bookletData.patient;
  const records = bookletData.verified_records || [];
  const prescriptions = bookletData.active_prescriptions || [];

  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    bufferPages: true,
    info: { Title: 'FAFcare — Patient Medical Booklet', Author: 'FAFcare' },
  });
  const fonts = setupFonts(doc);
  const patientId = formatValue(patient.id);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="FAFcare_Medical_Booklet_${patientId}.pdf"`
  );
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

  doc.pipe(res);

  renderCover(doc, fonts, patient, patientId);

  renderSectionTitle(doc, fonts, 1, 'Patient Profile');
  renderProfileGrid(doc, fonts, [
    { label: 'Full name', value: patient.full_name },
    { label: 'Date of birth', value: formatDateOnly(patient.birth_date) },
    { label: 'Insurance type', value: patient.insurance_type },
    { label: 'Blood type / Rh', value: patient.blood_type },
    { label: 'Allergies', value: patient.allergies },
    { label: 'Chronic conditions', value: patient.chronic_conditions },
    { label: 'Emergency contact', value: patient.emergency_contact_name },
    { label: 'Emergency contact phone', value: patient.emergency_contact_phone },
  ]);

  renderSectionTitle(doc, fonts, 2, 'Verified Clinical Records');
  if (records.length === 0) {
    renderEmpty(doc, fonts, 'No verified clinical records.');
  } else {
    records.forEach((record) => {
      renderCard(doc, fonts, {
        title: record.diagnosis,
        meta: formatDateTime(record.created_at),
        lines: [
          { label: 'Diagnosis type', value: record.diagnosis_type },
          { label: 'Doctor', value: record.verified_by_doctor },
          { label: 'Doctor ID', value: record.doctor_id },
          { label: 'Notes', value: record.notes },
          { label: 'Recommendations', value: record.recommendations },
        ],
      });
    });
  }

  renderSectionTitle(doc, fonts, 3, 'Active Prescriptions');
  if (prescriptions.length === 0) {
    renderEmpty(doc, fonts, 'No active prescriptions.');
  } else {
    prescriptions.forEach((prescription) => {
      renderCard(doc, fonts, {
        title: prescription.medication_name,
        meta: formatDateTime(prescription.issued_at),
        lines: [
          { label: 'Instructions', value: prescription.dosage_instructions },
          { label: 'Duration (days)', value: prescription.duration_days },
          { label: 'Status', value: prescription.status },
        ],
      });
    });
  }

  renderFooters(doc, fonts);
  doc.end();
}