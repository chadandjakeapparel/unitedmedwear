import Link from "next/link";
import { ButtonMark } from "@/components/button-mark";
import { business, navLinks } from "@/content/site";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link aria-label={`${business.name} home`} className="wordmark" href="/">
          <ButtonMark className="wordmark-mark" />
          <span>
            United <em>Medwear</em>
          </span>
        </Link>
        <nav aria-label="Primary" className="header-nav">
          {navLinks.map((link) => (
            <Link href={link.href} key={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <Link className="button button-small" href="/#quote">
          Request a quote
        </Link>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="care-label">
          <ButtonMark className="care-label-mark" />
          <p className="mono">
            {business.legalName}
            <br />
            Lab coats · Scrubs · Embroidery
            <br />
            Wear with pride. Launder often.
          </p>
        </div>
        <nav aria-label="Footer" className="footer-nav">
          {navLinks.map((link) => (
            <Link href={link.href} key={link.href}>
              {link.label}
            </Link>
          ))}
          <Link href="/#quote">Request a quote</Link>
        </nav>
        <p className="footer-copy mono">
          © {new Date().getFullYear()} {business.legalName}
        </p>
      </div>
    </footer>
  );
}
