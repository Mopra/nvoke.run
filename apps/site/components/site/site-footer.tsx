import Link from 'next/link';
import { CookieSettingsLink } from '@/components/site/cookie-settings-link';
import { Logo } from '@/components/site/logo';
import { Container } from '@/components/site/section';
import { footerNav, site } from '@/lib/site';

const family = [
  { name: 'exit1', href: 'https://exit1.dev/?ref=nvoke-footer' },
  { name: 'Day3', href: 'https://day3.app/?ref=nvoke-footer' },
] as const;

const familyLink = 'text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline';

const row = 'cap flex h-10 items-center border-t text-foreground/80 transition-colors hover:text-foreground';

/** The foot of the sheet: the name plate line, then the links as hairline rows in mono capitals. */
export function SiteFooter() {
  return (
    <footer className="border-t">
      <Container className="grid gap-10 pt-12 pb-10 md:grid-cols-[1fr_2fr] md:gap-16">
        <div className="flex flex-col gap-3">
          <Logo />
          <p className="cap text-primary">Find &#183; Crawl &#183; Verify</p>
          <p className="max-w-xs text-[15px] text-muted-foreground">
            Companies and emails that work. In the browser, and on Windows, macOS and Linux.
          </p>
          <a
            href={`mailto:${site.email.hello}`}
            className="w-fit font-mono text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {site.email.hello}
          </a>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-1 gap-8 min-[480px]:grid-cols-3 min-[480px]:gap-6">
          {footerNav.map((group) => (
            <div key={group.label}>
              <h2 className="cap pb-3 text-muted-foreground">{group.label}</h2>
              <ul className="border-b">
                {group.links.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={row}>
                      {item.label}
                    </Link>
                  </li>
                ))}
                {group.label === 'Legal' ? <CookieSettingsLink /> : null}
              </ul>
            </div>
          ))}
        </nav>
      </Container>
      <Container>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t py-5">
          <span className="cap text-muted-foreground">
            &#169; {new Date().getFullYear()} {site.name}
          </span>
          <p className="cap text-muted-foreground">
            Made by Pradsgaard Labs:{' '}
            {family.map((app) => (
              <span key={app.name}>
                <a href={app.href} className={familyLink}>
                  {app.name}
                </a>
                {', '}
              </span>
            ))}
            <Link href="/" className={familyLink}>
              {site.name}
            </Link>
          </p>
          <span className="cap text-muted-foreground">NV-1</span>
        </div>
      </Container>
    </footer>
  );
}
