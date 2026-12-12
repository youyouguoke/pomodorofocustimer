// The /pomodoro-technique/ guide: the same header, hero, reading sections and footer as
// /focus-timer/ and /updates/, without a tool (it is content, and links to the timers).
import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections } from "@/components/site/PageSections";
import { HeroTool } from "@/components/Layout";

export default function PomodoroTechniquePage(props: NativeRouteProps) {
  const { content, config } = props;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} path={props.route.path} />
      <main id="main">
        <HeroTool id="lead" title={content.h1} lead={content.heroText}>{null}</HeroTool>
        <PageSections content={content} t={t} />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
