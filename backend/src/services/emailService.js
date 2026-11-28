import nodemailer from 'nodemailer';

const getPort = () => Number(process.env.SMTP_PORT || 587);

export const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_HOST.trim());

export async function sendMfaOtpEmail({ email, otpCode, expiresInMinutes = 5 }) {
  if (!isSmtpConfigured()) {
    throw new Error('SMTP_HOST is not configured');
  }

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: getPort(),
    secure: (process.env.SMTP_SECURE || '').toLowerCase() === 'true',
    auth: process.env.SMTP_USER
      ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        }
      : undefined,
  });

  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: 'Your FAFCare verification code',
      text: `Your FAFCare verification code is ${otpCode}. It expires in ${expiresInMinutes} minutes.`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.5;">
          <h2>FAFCare verification</h2>
          <p>Your verification code is:</p>
          <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">${otpCode}</p>
          <p>This code expires in ${expiresInMinutes} minutes.</p>
        </div>
      `,
    });
  } catch (error) {
    console.error('[MFA SMTP delivery failed]', {
      code: error.code,
      command: error.command,
      response: error.response,
      message: error.message,
    });
    throw error;
  }
}
