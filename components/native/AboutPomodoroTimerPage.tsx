// The /about-pomodoro-timer/ guide: the same header, hero, reading sections and footer as
// /pomodoro-technique/, with the site's own timer at the top so the round can be run on the page.
import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections } from "@/components/site/PageSections";
import { HeroTool } from "@/components/Layout";
import TimerTool from "@/components/site/TimerTool";

export default function AboutPomodoroTimerPage(props: NativeRouteProps) {
  const { content, config } = props;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} path={props.route.path} />
      <main id="main">
        <HeroTool id="timer" title={content.h1} lead={content.heroText}>
          <TimerTool t={t} />
        </HeroTool>
        <PageSections content={content} t={t} toolHref="/" closingId="about-pomodoro-timer-start" />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
