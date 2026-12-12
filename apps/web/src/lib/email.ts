import nodemailer from 'nodemailer';
import { siteConfig } from '@/lib/site-config';

/**
 * Owner-facing email alerts.
 *
 * The product requirement is simple: when a member comments, the site owner
 * should hear about it at hackerscolonynew@gmail.com. Three server-only
 * backends are supported and picked automatically, best first:
 *
 *   RESEND_API_KEY                    → Resend HTTPS API (no extra package)
 *   SMTP_HOST + SMTP_USER + SMTP_PASS → any SMTP server, e.g. a Gmail app
 *                                       password for hackerscolonynew@gmail.com
 *   FormSubmit (default fallback)     → https://formsubmit.co, needs no key;
 *                                       the first delivery asks the owner to
 *                                       click an "Activate Form" link once.
 *                                       Disable with COMMENT_EMAIL_FALLBACK=off.
 *
 * With nothing usable the helper returns quietly: comments keep working and
 * the in-app admin notification is still written. Nothing here is ever
 * rendered to a visitor, and failures are logged without comment content.
 */

/** Where owner alerts go unless COMMENT_NOTIFY_EMAIL overrides it. */
const DEFAULT_RECIPIENT = 'hackerscolonynew@gmail.com';

/** Hard daily cap per Node process, to protect the mailbox/SMTP reputation. */
const DAILY_CAP = 150;

let capDay = '';
let sentToday = 0;

function recipient(): string {
  return (process.env.COMMENT_NOTIFY_EMAIL ?? '').trim() || DEFAULT_RECIPIENT;
}

function resendFrom(): string {
  return (process.env.EMAIL_FROM ?? '').trim() || 'Hackers Colony <onboarding@resend.dev>';
}

function smtpFrom(): string {
  return (process.env.EMAIL_FROM ?? '').trim() || (process.env.SMTP_USER ?? '').trim();
}

function hasResend(): boolean {
  return Boolean((process.env.RESEND_API_KEY ?? '').trim());
}

function hasSmtp(): boolean {
  return Boolean(
    (process.env.SMTP_HOST ?? '').trim() &&
      (process.env.SMTP_USER ?? '').trim() &&
      (process.env.SMTP_PASS ?? '').trim()
  );
}

/**
 * FormSubmit needs no credentials, so it is on unless explicitly turned off.
 * It is the zero-config path: without it the feature would silently do nothing
 * on a fresh deployment.
 */
function hasFormSubmit(): boolean {
  return (process.env.COMMENT_EMAIL_FALLBACK ?? '').trim().toLowerCase() !== 'off';
}

/** True when at least one delivery backend is configured. */
export function ownerEmailConfigured(): boolean {
  return hasResend() || hasSmtp() || hasFormSubmit();
}

function underDailyCap(): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== capDay) {
    capDay = today;
    sentToday = 0;
  }
  if (sentToday >= DAILY_CAP) return false;
  sentToday += 1;
  return true;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface OwnerMail {
  subject: string;
  text: string;
  html: string;
  /** Structured fields for backends that deliver a table (FormSubmit). */
  fields: Record<string, string>;
  /** Commenter address, so the owner can reply straight from the alert. */
  replyTo?: string | null;
}

/** Resend's HTTPS API — preferred: fast, no SMTP handshake, good deliverability. */
async function sendViaResend(to: string, mail: OwnerMail): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${(process.env.RESEND_API_KEY ?? '').trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: resendFrom(),
      to: [to],
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    console.error('[email] resend rejected the alert', res.status);
    return false;
  }
  return true;
}

/** Any SMTP server, e.g. a Gmail app password for the destination mailbox. */
async function sendViaSmtp(to: string, mail: OwnerMail): Promise<boolean> {
  const port = Number(process.env.SMTP_PORT ?? '465');
  const transporter = nodemailer.createTransport({
    host: (process.env.SMTP_HOST ?? '').trim(),
    port: Number.isFinite(port) ? port : 465,
    secure: port === 465,
    auth: {
      user: (process.env.SMTP_USER ?? '').trim(),
      pass: (process.env.SMTP_PASS ?? '').trim(),
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
  });

  await transporter.sendMail({
    from: smtpFrom(),
    to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
  });
  return true;
}

/**
 * Timestamp until which FormSubmit should not be retried. FormSubmit asks the
 * owner to activate the form by clicking a link in the first email; before that
 * click every submission triggers *another* activation email. This latch keeps
 * a busy comment section from flooding the owner's inbox while the link is
 * still unopened.
 */
let formSubmitPausedUntil = 0;
const FORM_SUBMIT_PAUSE_MS = 6 * 60 * 60 * 1000;

/** Zero-config backend: posts the alert to formsubmit.co, which emails it on. */
async function sendViaFormSubmit(to: string, mail: OwnerMail): Promise<boolean> {
  if (Date.now() < formSubmitPausedUntil) return false;

  const origin = siteConfig.url.replace(/\/$/, '');
  const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(to)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      // FormSubmit rejects requests that do not look like they came from a site.
      Origin: origin,
      Referer: `${origin}/`,
    },
    body: JSON.stringify({
      _subject: mail.subject,
      _template: 'table',
      _captcha: 'false',
      ...(mail.replyTo ? { _replyto: mail.replyTo } : {}),
      ...mail.fields,
    }),
    signal: AbortSignal.timeout(10000),
  });

  const raw = await res.text();
  let ok = res.ok;
  let message = '';
  try {
    const parsed = JSON.parse(raw) as { success?: string | boolean; message?: string };
    ok = res.ok && String(parsed.success ?? 'true') === 'true';
    message = parsed.message ?? '';
  } catch {
    // Non-JSON body — trust the status code only.
  }

  if (!ok) {
    if (/activ/i.test(message)) {
      formSubmitPausedUntil = Date.now() + FORM_SUBMIT_PAUSE_MS;
      console.warn(
        '[email] FormSubmit form is not activated yet. Open hackerscolonynew@gmail.com, click "Activate Form", then alerts flow. Paused for 6h.'
      );
    } else {
      console.error('[email] formsubmit rejected the alert', res.status);
    }
    return false;
  }
  return true;
}

/**
 * Logs a delivery result. Only the backend name is written — never the
 * recipient, the comment, or credentials.
 */
function logResult(ok: boolean, backend: string): boolean {
  if (ok) console.log(`[email] owner alert accepted by ${backend}`);
  return ok;
}

/**
 * Sends one owner alert. Returns true when a backend accepted the message.
 * Never throws: callers are request handlers that must not fail because mail
 * is unavailable.
 */
async function sendOwnerMail(mail: OwnerMail): Promise<boolean> {
  if (!ownerEmailConfigured()) return false;
  if (!underDailyCap()) {
    console.warn('[email] daily owner-alert cap reached; skipping');
    return false;
  }

  const to = recipient();

  try {
    if (hasResend()) return logResult(await sendViaResend(to, mail), 'resend');
    if (hasSmtp()) return logResult(await sendViaSmtp(to, mail), 'smtp');
    if (hasFormSubmit()) return logResult(await sendViaFormSubmit(to, mail), 'formsubmit');
    return false;
  } catch (error) {
    // Never log the message body or credentials.
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : 'unknown';
    console.error('[email] owner alert failed', code);
    return false;
  }
}


/** Fields needed for a new-comment alert. */
export interface CommentAlertInput {
  postSlug: string;
  postTitle: string;
  authorName: string;
  authorEmail: string | null;
  /** ISO timestamp of the commenter's account creation, when known. */
  authorCreatedAt?: string | null;
  body: string;
}

function isNewMember(createdAt?: string | null): boolean {
  if (!createdAt) return false;
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return false;
  return Date.now() - created < 24 * 60 * 60 * 1000;
}

/**
 * Queues a "new comment" alert for the owner. Fire-and-forget by design: the
 * comment response must not wait on (or fail with) an email provider.
 */
export function sendCommentAlert(input: CommentAlertInput): void {
  if (!ownerEmailConfigured()) return;

  const postUrl = `${siteConfig.url}/blog/${input.postSlug}#comments`;
  const safeTitle = input.postTitle.trim() || input.postSlug;
  const newMember = isNewMember(input.authorCreatedAt);
  const excerpt =
    input.body.length > 1200 ? `${input.body.slice(0, 1200)}\n… (truncated)` : input.body;
  const authorLine = input.authorEmail
    ? `${input.authorName} <${input.authorEmail}>`
    : input.authorName;
  const badge = newMember ? ' (new member — joined in the last 24h)' : '';

  const subject = `New comment on “${safeTitle}” — ${input.authorName}`;

  const text = [
    'New comment on Hackers Colony',
    '',
    `Post:    ${safeTitle}`,
    `Link:    ${postUrl}`,
    `Author:  ${authorLine}${badge}`,
    '',
    'Comment:',
    excerpt,
    '',
    '—',
    'Automatic alert from hackerscolony.com. Reply to this address to answer the member.',
  ].join('\n');

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#18181b">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden">
    <div style="background:#0b0d0c;padding:16px 20px;color:#c6ff3b;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;letter-spacing:.14em;text-transform:uppercase">Hackers Colony · new comment</div>
    <div style="padding:20px">
      <h1 style="margin:0 0 6px;font-size:18px;line-height:1.35">${escapeHtml(safeTitle)}</h1>
      <p style="margin:0 0 16px;font-size:13px;color:#52525b">
        <strong>${escapeHtml(input.authorName)}</strong>${
          input.authorEmail ? ` &lt;${escapeHtml(input.authorEmail)}&gt;` : ''
        }${newMember ? ' · <span style="color:#15803d">new member</span>' : ''}
      </p>
      <blockquote style="margin:0 0 18px;padding:12px 14px;border-left:3px solid #c6ff3b;background:#fafafa;font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeHtml(
        excerpt
      )}</blockquote>
      <a href="${escapeHtml(postUrl)}" style="display:inline-block;background:#0b0d0c;color:#c6ff3b;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:13px;font-weight:600">Open the discussion</a>
    </div>
    <div style="padding:12px 20px;border-top:1px solid #e4e4e7;font-size:11px;color:#71717a">
      Automatic alert from hackerscolony.com — do not reply to the commenter from this address.
    </div>
  </div>
</body></html>`;

  const fields: Record<string, string> = {
    Post: safeTitle,
    Link: postUrl,
    Author: authorLine,
    Member: newMember ? 'new member (joined in the last 24h)' : 'existing member',
    Comment: excerpt,
    Sent: new Date().toISOString(),
  };

  void sendOwnerMail({
    subject,
    text,
    html,
    fields,
    replyTo: input.authorEmail ?? null,
  }).catch(() => false);
}
