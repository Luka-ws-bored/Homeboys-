import { Link } from 'react-router-dom';
import { SOCIAL_LINKS, SUPPORT_EMAIL } from '../lib/constants';
import { NewsletterForm } from './NewsletterForm';
import { Wordmark } from './Wordmark';

const MENU_LINKS = [
  { label: 'New in', to: '/collection?filter=new' },
  { label: 'Babes', to: '/collection/woman' },
  { label: 'Guys', to: '/collection/man' },
  { label: 'Shop all', to: '/collection' },
  { label: 'Wishlist', to: '/wishlist' },
  { label: 'Support', to: '/support' },
  { label: 'Admin', to: '/admin' },
] as const;

const OFFICIAL_LINKS = [
  { label: 'Accessibility statement', to: '/accessibility' },
  { label: 'Privacy policy', to: '/privacy-policy' },
  { label: 'Terms & conditions', to: '/terms' },
  { label: 'Shipping policy', to: '/shipping-policy' },
  { label: 'Refund policy', to: '/refund-policy' },
] as const;

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-footer-bg text-footer-text">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <h2 className="text-sm font-medium text-footer-text leading-[1.1]">
              Join Homeboys*
            </h2>
            <p className="text-xs leading-[1.5] text-footer-muted max-w-sm text-left">
              First word on curated Lagos archive drops and lookbooks. By
              signing up, you agree to our{' '}
              <Link
                to="/privacy-policy"
                className="inline-flex min-h-11 items-center text-footer-text underline underline-offset-4 hover:opacity-80"
              >
                Privacy policy
              </Link>
              .
            </p>
            <div className="max-w-md pt-2">
              <NewsletterForm tone="dark" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="text-xs font-medium text-footer-muted leading-[1.1]">
                Menu
              </h3>
              <ul className="mt-3 space-y-0.5 text-xs">
                {MENU_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="inline-flex min-h-11 items-center text-footer-text transition-opacity duration-150 hover:opacity-75"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-medium text-footer-muted leading-[1.1]">
                Official
              </h3>
              <ul className="mt-3 space-y-0.5 text-xs">
                {OFFICIAL_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="inline-flex min-h-11 items-center text-footer-text transition-opacity duration-150 hover:opacity-75"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-xs font-medium text-footer-muted leading-[1.1]">
                Social media
              </h3>
              <ul className="mt-3 space-y-0.5 text-xs">
                {SOCIAL_LINKS.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.href}
                      onClick={(e) => e.preventDefault()}
                      aria-label={`${social.label} (${social.placeholder})`}
                      title={social.placeholder}
                      className="inline-flex min-h-11 items-center text-footer-text transition-opacity duration-150 hover:opacity-75"
                    >
                      {social.label}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-4">
                {SUPPORT_EMAIL.includes('@') ? (
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="inline-flex min-h-11 items-center text-xs font-normal text-footer-muted transition-opacity duration-150 hover:text-footer-text whitespace-nowrap"
                  >
                    {`Support: ${SUPPORT_EMAIL}`}
                  </a>
                ) : (
                  <span className="inline-flex min-h-11 items-center text-xs font-normal text-footer-muted whitespace-nowrap">
                    {`Support: ${SUPPORT_EMAIL}`}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-14 border-t border-hairline-dark pt-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <Wordmark variant="footer" tone="light" />
          <p className="text-xs text-footer-muted">
            © {currentYear} Homeboys*. Built by{' '}
            <a
              href="https://www.instagram.com/luka_ws_bored?lqvp=MXJxdDFnZGpzdXRk&utm_source=qr"
              target="_blank"
              rel="noopener noreferrer"
              className="text-footer-text underline underline-offset-4 transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-footer-text"
            >
              Luka_ws_Bored
            </a>
            .
          </p>
        </div>
      </div>
    </footer>
  );
}
