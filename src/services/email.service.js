const RESEND_API_URL = 'https://api.resend.com/emails';

export async function sendEmail({ to, subject, text }) {
  if (!to || !subject || !text) {
    throw new Error('Email recipient, subject, and text are required.');
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    throw new Error(
      'Email service is not configured. Set RESEND_API_KEY and EMAIL_FROM.'
    );
  }

  const response = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text,
    }),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result?.message || result?.error || `Email provider returned HTTP ${response.status}.`
    );
  }

  return true;
}
