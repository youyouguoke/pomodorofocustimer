import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections } from "@/components/site/PageSections";
import { HeroTool, Container, Closing } from "@/components/Layout";
import TimerTool from "@/components/site/TimerTool";

export default function StudyTimerPage(props: NativeRouteProps) {
  const { content, config } = props;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} path={props.route.path} />
      <main id="main">
        <HeroTool id="timer" title={content.h1} lead={content.heroText}>
          <TimerTool t={t} single initial={{ focus: 25, short: 5 }} />
        </HeroTool>
        <PageSections content={content} t={t} toolHref="#timer" />
        <Container className="ss-section-related">
          <p>
            Related:{" "}
            <a href="/focus-timer/">Focus Timer</a> ·{" "}
            <a href="/50-10-timer/">50/10 Timer</a> ·{" "}
            <a href="/pomodoro-technique/">The Pomodoro Technique</a>
          </p>
        </Container>
        <Closing
          title="Start your study round"
          line="Press Start above and the study preset runs a 25/5 round while you stay on the page."
          action={<a href="#timer">Start</a>}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
