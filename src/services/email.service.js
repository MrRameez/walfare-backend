
export async function sendEmail({ to, subject, text }) {
  if (!to || !subject || !text) {
    throw new Error('Email recipient, subject, and text are required.');
  }

  console.warn(
    `[Email not sent] Email service is not configured. Recipient: ${to}, Subject: ${subject}`
  );

  return false;
}
