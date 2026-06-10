import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export const dynamic = 'force-dynamic';

const CONTACT_RECIPIENT = 'pradhandd55@gmail.com';

function getMailTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: {
      user,
      pass,
    },
  });
}

async function sendMail(options: {
  subject: string;
  text: string;
  replyTo?: string;
}) {
  const transport = getMailTransport();
  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;

  if (!transport || !fromAddress) {
    console.warn('[Contact API] SMTP is not configured. Email was not sent.');
    return false;
  }

  await transport.sendMail({
    from: fromAddress,
    to: CONTACT_RECIPIENT,
    subject: options.subject,
    text: options.text,
    replyTo: options.replyTo,
  });

  return true;
}

// GET /contact -> redirect to /pages/contact
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  return NextResponse.redirect(new URL('/pages/contact', url.origin));
}

// POST /contact -> handle contact form and newsletter signup
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const formType = formData.get('form_type') || '';

    const referer = request.headers.get('referer') || '/';
    const refererUrl = new URL(referer, request.url);

    if (formType === 'contact') {
      // Extract contact message details
      const name = formData.get('contact[name]') || '';
      const email = formData.get('contact[email]') || '';
      const phone = formData.get('contact[phone]') || '';
      const body = formData.get('contact[body]') || '';

      const contactMessage = [
        'New Contact Form Submission',
        '',
        `Name: ${name.toString()}`,
        `Email: ${email.toString()}`,
        `Phone: ${phone.toString()}`,
        '',
        'Message:',
        body.toString(),
      ].join('\n');

      console.log('====================================');
      printField('New Contact Form Submission', '');
      printField('Name', name.toString());
      printField('Email', email.toString());
      printField('Phone', phone.toString());
      printField('Message', body.toString());
      console.log('====================================');

      await sendMail({
        subject: `New contact message from ${name.toString() || 'website visitor'}`,
        text: contactMessage,
        replyTo: email.toString() || undefined,
      });

      // Redirect back to contact page with success state
      const redirectUrl = new URL('/pages/contact', request.url);
      redirectUrl.searchParams.set('posted', 'true');
      return NextResponse.redirect(redirectUrl);
    } else if (formType === 'customer') {
      // Extract newsletter subscription email
      const email = formData.get('contact[email]') || '';

      const newsletterMessage = [
        'New Newsletter Subscription',
        '',
        `Email: ${email.toString()}`,
      ].join('\n');

      console.log('====================================');
      printField('New Newsletter Subscription', '');
      printField('Email', email.toString());
      console.log('====================================');

      await sendMail({
        subject: 'New newsletter signup from website footer',
        text: newsletterMessage,
        replyTo: email.toString() || undefined,
      });

      // Redirect back to referer page with newsletter success
      refererUrl.searchParams.set('posted_newsletter', 'true');
      return NextResponse.redirect(refererUrl);
    }

    return NextResponse.redirect(refererUrl);
  } catch (err: any) {
    return new Response(`Submission Error: ${err.message}`, { status: 500 });
  }
}

function printField(label: string, value: string) {
  console.log(`[Contact API] ${label.padEnd(15)}: ${value}`);
}
