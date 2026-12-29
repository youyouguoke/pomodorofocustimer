import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections } from "@/components/site/PageSections";
import { HeroTool, Container, Closing } from "@/components/Layout";
import TimerTool from "@/components/site/TimerTool";

export default function FocusTimerPage(props: NativeRouteProps) {
  const { content, config } = props;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} path={props.route.path} />
      <main id="main">
        <HeroTool id="timer" title={content.h1} lead={content.heroText}>
          <TimerTool t={t} single />
        </HeroTool>
        <PageSections content={content} t={t} toolHref="#timer" />
        <Container className="ss-section-related">
          <p>
            Studying for an exam? The <a href="/study-timer/">Pomodoro Timer for Studying</a> runs the classic 25/5 round with study-specific guidance.
          </p>
        </Container>
        <Closing
          title="Start your 25/5 round"
          line="Set your lengths above, press Start, and the timer runs the classic round for you."
          action={<a href="#timer">Start</a>}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
