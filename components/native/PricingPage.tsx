import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections } from "@/components/site/PageSections";
import { HeroTool } from "@/components/Layout";
import TimerTool from "@/components/site/TimerTool";

export default function PricingPage(props: NativeRouteProps) {
  const { content, config } = props;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} path={props.route.path} />
      <main id="main">
        <HeroTool id="plans" title={content.h1} lead={content.heroText}>{null}</HeroTool>
        <PageSections content={content} t={t} toolHref="/" sectionIdMap={{ plans: "plans-list" }} faqId="pricing-questions" />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
