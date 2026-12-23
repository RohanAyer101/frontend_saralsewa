import nodemailer from 'nodemailer';
import { env } from '../src/config/env.js';

if (env.MAIL_TRANSPORT !== 'smtp') {
  console.error('MAIL_TRANSPORT must be "smtp" in server/.env to verify mail delivery.');
  process.exit(1);
}

if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
  console.error('SMTP_HOST, SMTP_USER and SMTP_PASS must be set in server/.env.');
  process.exit(1);
}

const transport = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT || 587,
  secure: env.SMTP_SECURE === 'true',
  auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }
});

try {
  await transport.verify();
  console.log(`SMTP connection and login succeeded for ${env.SMTP_USER} at ${env.SMTP_HOST}.`);

  const recipient = process.argv[2];
  if (recipient) {
    await transport.sendMail({
      from: env.MAIL_FROM,
      to: recipient,
      subject: 'Saral Sewa SMTP test',
      text: 'Your Saral Sewa Gmail SMTP configuration is working correctly.'
    });
    console.log(`Test email sent to ${recipient}.`);
  } else {
    console.log('Run "npm run mail:verify -- your-email@example.com" to send a test email.');
  }
} catch (error) {
  console.error(`SMTP verification failed: ${error.message}`);
  if (/Invalid login|Username and Password not accepted|535/i.test(error.message)) {
    console.error('For Gmail, enable 2-Step Verification and use a 16-character App Password, not your normal password.');
  }
  process.exitCode = 1;
} finally {
  transport.close();
}
