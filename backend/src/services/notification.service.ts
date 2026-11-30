import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { env } from '../config/env';
import { Notification, NotificationType } from '../models/Notification';
import { User } from '../models/User';

interface NotifyInput {
  userIds: string[];
  clientId?: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  sendEmail?: boolean;
  sendWhatsApp?: boolean;
}

export async function sendEmailNotification(to: string, subject: string, html: string): Promise<void> {
  try {
    if (env.email.provider === 'resend' && env.email.resendApiKey) {
      const resend = new Resend(env.email.resendApiKey);
      await resend.emails.send({
        from: env.email.from,
        to,
        subject,
        html,
      });
      return;
    }

    if (env.email.smtpHost && env.email.smtpUser && env.email.smtpPass) {
      const transporter = nodemailer.createTransport({
        host: env.email.smtpHost,
        port: env.email.smtpPort,
        secure: env.email.smtpPort === 465,
        auth: {
          user: env.email.smtpUser,
          pass: env.email.smtpPass,
        },
      });
      await transporter.sendMail({
        from: env.email.from,
        to,
        subject,
        html,
      });
      return;
    }

    if (env.nodeEnv !== 'test') {
      console.log(`[Email Stub] To: ${to} | Subject: ${subject}`);
    }
  } catch (err) {
    console.error('[Email] Failed to send email:', err);
  }
}

export async function sendWhatsAppNotification(phone: string, text: string): Promise<void> {
  if (!env.whatsapp.enabled || !env.whatsapp.accessToken || !env.whatsapp.phoneNumberId) {
    return;
  }

  try {
    const url = `https://graph.facebook.com/${env.whatsapp.apiVersion}/${env.whatsapp.phoneNumberId}/messages`;
    await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.whatsapp.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: phone.replace(/[^0-9]/g, ''),
        type: 'text',
        text: { body: text },
      }),
    });
  } catch (err) {
    console.error('[WhatsApp] Failed to send message:', err);
  }
}

export async function createNotifications(input: NotifyInput): Promise<void> {
  const uniqueIds = Array.from(new Set(input.userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const docs = uniqueIds.map((uid) => ({
    userId: new mongoose.Types.ObjectId(uid),
    clientId: input.clientId ? new mongoose.Types.ObjectId(input.clientId) : undefined,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link,
    isRead: false,
  }));

  await Notification.insertMany(docs);

  if (input.sendEmail || input.sendWhatsApp) {
    const users = await User.find({ _id: { $in: uniqueIds } }).select('email phone name');
    for (const u of users) {
      if (input.sendEmail && u.email) {
        await sendEmailNotification(
          u.email,
          `[ROXFLOW] ${input.title}`,
          `<p>Hello ${u.name},</p><p>${input.message}</p><p>— ROXFLOW by Userox Innovations</p>`
        );
      }
      if (input.sendWhatsApp && u.phone) {
        await sendWhatsAppNotification(u.phone, `${input.title}: ${input.message}`);
      }
    }
  }
}
