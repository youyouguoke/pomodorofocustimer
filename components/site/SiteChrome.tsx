"use client";

import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { Header, Footer, Brand } from "@/components/Layout";
import { usePathname } from "next/navigation";
import Image from "next/image";

function norm(p: string) { return (p || "/").replace(/\/+$/, "") || "/"; }
type L = { label?: string; href?: string; path?: string };

export function SiteHeader({ config, path, currentPath }: { config: SiteConfig; path?: string; currentPath?: string }) {
  const t = uiStringsFor(config.language);
  const pathname = usePathname();
  const here = norm(currentPath ?? path ?? pathname ?? "/");
  const home = norm(config.routes?.[0]?.path ?? "/");
  const links = ((config.nav ?? []) as L[]).map((item) => {
    const href = item.href ?? "/";
    const h = norm(href);
    const current = h === here || (h !== "/" && here.startsWith(h + "/"));
    return <a key={href} href={href} aria-current={current ? "page" : undefined}>{item.label}</a>;
  });
  const more = (config.navMore ?? []) as L[];
  return (
    <>
      <a className="skip-link" href="#main">{t.skipToContent}</a>
      <Header
        brand={<Brand name={config.brandName} href={home} logo={config.brandLogo ? <img className="brand-logo" src={config.brandLogo} alt="" width="28" height="28" /> : undefined} />}
        links={links}
        group={more.length ? { label: t.navMore, links: more.map((i) => <a key={i.href} href={i.href}>{i.label}</a>) } : undefined}
        menuLabel={t.menuLabel}
        className="site-header"
      />
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <Footer smallprint={config.footerNote} className="site-footer">
      {(config.footerGroups ?? []).map((g) => (
        <div className="footer-group" key={g.title}>
          <h2>{g.title}</h2>
          <ul>{g.links.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul>
        </div>
      ))}
    </Footer>
  );
}
