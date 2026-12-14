// The /pomodoro-technique/ guide: the same header, hero, reading sections and footer as
// /focus-timer/ and /updates/, with the site's own timer at the top so the method can be used
// the moment it is read.
import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections } from "@/components/site/PageSections";
import { HeroTool } from "@/components/Layout";
import TimerTool from "@/components/site/TimerTool";

export default function PomodoroTechniquePage(props: NativeRouteProps) {
  const { content, config } = props;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} path={props.route.path} />
      <main id="main">
        <HeroTool id="timer" title={content.h1} lead={content.heroText}>
          <TimerTool t={t} />
        </HeroTool>
        <PageSections content={content} t={t} toolHref="/" closingId="pomodoro-technique-start" />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
