import PDFDocument from 'pdfkit';

const formatValue = (value) => {
  if (value === null || value === undefined || value === '') return 'Not recorded';
  return String(value);
};

const formatDate = (value) => {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
};

function renderField(doc, label, value) {
  doc.font('Times-Bold').fontSize(11).text(`${label}: `, { continued: true });
  doc.font('Times-Roman').fontSize(11).text(formatValue(value));
  doc.moveDown(0.35);
}

function renderSectionTitle(doc, title) {
  doc.moveDown(0.7);
  doc.font('Times-Bold').fontSize(15).text(title);
  doc.moveDown(0.35);
}

export function streamMedicalBookletPdf(res, bookletData) {
  const patient = bookletData.patient;
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const patientId = formatValue(patient.id);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="FAFcare_Medical_Booklet_${patientId}.pdf"`
  );
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

  doc.pipe(res);
  doc.font('Times-Bold').fontSize(21).text('FAFcare — Patient Medical Booklet');
  doc.moveDown(0.25);
  doc.font('Times-Roman').fontSize(10).text(`Generated: ${new Date().toLocaleString()}`);

  renderSectionTitle(doc, '1. Patient Profile');
  renderField(doc, 'Full name', patient.full_name);
  renderField(doc, 'Date of birth', formatDate(patient.birth_date));
  renderField(doc, 'Insurance type', patient.insurance_type);
  renderField(doc, 'Allergies', patient.allergies);
  renderField(doc, 'Chronic conditions', patient.chronic_conditions);
  renderField(doc, 'Emergency contact', patient.emergency_contact_name);
  renderField(doc, 'Emergency contact phone', patient.emergency_contact_phone);

  renderSectionTitle(doc, '2. Verified Clinical Records');
  if (bookletData.verified_records.length === 0) {
    doc.font('Times-Roman').fontSize(11).text('No verified clinical records.');
  } else {
    bookletData.verified_records.forEach((record, index) => {
      if (index > 0) doc.moveDown(0.5);
      doc.font('Times-Bold').fontSize(12).text(formatValue(record.diagnosis));
      renderField(doc, 'Diagnosis type', record.diagnosis_type);
      renderField(doc, 'Doctor', record.verified_by_doctor);
      renderField(doc, 'Doctor ID', record.doctor_id);
      renderField(doc, 'Date', formatDate(record.created_at));
      renderField(doc, 'Notes', record.notes);
      renderField(doc, 'Recommendations', record.recommendations);
    });
  }

  renderSectionTitle(doc, '3. Active Prescriptions');
  if (bookletData.active_prescriptions.length === 0) {
    doc.font('Times-Roman').fontSize(11).text('No active prescriptions.');
  } else {
    bookletData.active_prescriptions.forEach((prescription, index) => {
      if (index > 0) doc.moveDown(0.5);
      doc.font('Times-Bold').fontSize(12).text(formatValue(prescription.medication_name));
      renderField(doc, 'Instructions', prescription.dosage_instructions);
      renderField(doc, 'Duration (days)', prescription.duration_days);
      renderField(doc, 'Status', prescription.status);
      renderField(doc, 'Issue date', formatDate(prescription.issued_at));
    });
  }

  doc.end();
}
