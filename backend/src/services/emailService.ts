import nodemailer, { Transporter } from "nodemailer";

interface SenderCreds {
  id: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  fromEmail: string;
}

// Cache one transporter per sender so we're not reconnecting per email.
const transporterCache = new Map<string, Transporter>();

function getTransporter(sender: SenderCreds): Transporter {
  const cached = transporterCache.get(sender.id);
  if (cached) return cached;

  const transporter = nodemailer.createTransport({
    host: sender.smtpHost,
    port: sender.smtpPort,
    secure: false, // Ethereal uses STARTTLS on 587
    auth: { user: sender.smtpUser, pass: sender.smtpPass },
  });
  transporterCache.set(sender.id, transporter);
  return transporter;
}

export async function sendEmail(
  sender: SenderCreds,
  to: string,
  subject: string,
  html: string
): Promise<{ messageId: string; previewUrl: string | false }> {
  const transporter = getTransporter(sender);
  const info = await transporter.sendMail({
    from: sender.fromEmail,
    to,
    subject,
    html,
  });
  return {
    messageId: info.messageId,
    previewUrl: nodemailer.getTestMessageUrl(info),
  };
}
