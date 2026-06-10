import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const templatePath = path.join(process.cwd(), 'src/templates/contact_template.html');
    if (!fs.existsSync(templatePath)) {
      return new Response('Contact template not found', { status: 404 });
    }

    const templateHtml = fs.readFileSync(templatePath, 'utf8');
    const $ = cheerio.load(templateHtml);

    // Update browser title
    $('title').text('Contact – Concious Finds Store');

    const contactPageStyles = `
      <style id="contact-page-custom-styles">
        body {
          background:
            radial-gradient(circle at top left, rgba(205, 160, 122, 0.12), transparent 34%),
            radial-gradient(circle at 85% 12%, rgba(37, 99, 235, 0.08), transparent 28%),
            linear-gradient(180deg, #f8f3ec 0%, #fdfaf6 26%, #fffdf9 100%);
        }

        main {
          padding-top: 2rem;
          padding-bottom: 4rem;
        }

        .contact-form {
          width: min(100%, 760px) !important;
          margin: 0 auto;
          margin-top: 0.25rem;
          padding: clamp(1.25rem, 2.4vw, 2rem);
          border-radius: 28px;
          background: rgba(255, 255, 255, 0.86);
          border: 1px solid rgba(17, 17, 17, 0.08);
          box-shadow: 0 20px 50px rgba(17, 17, 17, 0.08);
          backdrop-filter: blur(18px);
        }

        .contact-form__form {
          display: grid;
          gap: 1rem;
        }

        .contact-form__form-row {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1rem;
        }

        .contact-form__input {
          width: 100%;
          min-height: 3.2rem;
          padding: 0.95rem 1rem;
          border-radius: 16px;
          border: 1px solid rgba(17, 17, 17, 0.12);
          background: rgba(255, 255, 255, 0.92);
          color: #171717;
          font-family: var(--font-body--family), sans-serif;
          font-size: 0.98rem;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
          transition: border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease;
        }

        .contact-form__input::placeholder {
          color: rgba(23, 23, 23, 0.44);
        }

        .contact-form__input:focus {
          outline: none;
          border-color: rgba(23, 23, 23, 0.45);
          box-shadow: 0 0 0 4px rgba(23, 23, 23, 0.08);
          transform: translateY(-1px);
        }

        .contact-form__input--textarea {
          min-height: 180px;
          resize: vertical;
          line-height: 1.65;
        }

        .contact-form .submit-button {
          justify-self: start;
          min-width: 11.5rem;
          padding: 0.95rem 1.4rem;
          border-radius: 999px;
          background: linear-gradient(135deg, #171717 0%, #3a322b 100%);
          color: #fff;
          box-shadow: 0 14px 30px rgba(23, 23, 23, 0.18);
          transition: transform 160ms ease, box-shadow 160ms ease, opacity 160ms ease;
        }

        .contact-form .submit-button:hover {
          transform: translateY(-1px);
          box-shadow: 0 18px 34px rgba(23, 23, 23, 0.22);
        }

        .contact-form .submit-button:focus-visible {
          outline: 3px solid rgba(23, 23, 23, 0.2);
          outline-offset: 3px;
        }

        .contact-form-success {
          border-radius: 18px;
          box-shadow: 0 10px 24px rgba(22, 101, 52, 0.08);
        }

        @media (max-width: 749px) {
          main {
            padding-top: 1.25rem;
            padding-bottom: 3rem;
          }

          .contact-form {
            border-radius: 22px;
          }

          .contact-form__form-row {
            grid-template-columns: 1fr;
          }

          .contact-form .submit-button {
            width: 100%;
            justify-self: stretch;
          }
        }
      </style>
    `;

    $('head').append(contactPageStyles);

    // Check if form was submitted successfully (via posted query parameter)
    const { searchParams } = new URL(request.url);
    if (searchParams.get('posted') === 'true') {
      const successBanner = `
        <div class="contact-form-success" style="background-color: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; padding: 16px; border-radius: 8px; margin-bottom: 24px; font-family: var(--font-body--family), sans-serif; text-align: center;">
          <p style="margin: 0; font-weight: 600; font-size: 14px;">✓ Message sent successfully!</p>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #15803d;">Thank you for contacting us. We will get back to you shortly.</p>
        </div>
      `;
      // Insert right before the contact form inside .contact-form container
      const $form = $('.contact-form__form, #contact_form').first();
      if ($form.length > 0) {
        $form.before(successBanner);
      }
    }

    $('body').append('<script src="/custom-storefront.js" defer></script>');

    return new Response($.html(), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
      }
    });
  } catch (err: any) {
    return new Response(`Error: ${err.message}`, { status: 500 });
  }
}
