import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections } from "@/components/site/PageSections";
import { HeroTool, Container, Closing } from "@/components/Layout";
import TimerTool from "@/components/site/TimerTool";

export default function Page5010TimerPage(props: NativeRouteProps) {
  const { content, config } = props;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} path={props.route.path} />
      <main id="main">
        <HeroTool id="timer" title={content.h1} lead={content.heroText}>
          <TimerTool t={t} initial={{ focus: 50, short: 10, long: 25 }} />
        </HeroTool>
        <PageSections content={content} t={t} toolHref="#timer" closingId="start-a-session" closingAction="Start the 50/10 timer" />
        <Container className="ss-section-related">
          <p>
            Prefer the classic rhythm for revision? The <a href="/study-timer/">Pomodoro Timer for Studying</a> runs 25/5 with study-specific guidance.
          </p>
        </Container>
        <Closing
          title="Start your 50/10 round"
          line="Press Start above and the timer runs one 50/10 round from where you are."
          action={<a href="#timer">Start</a>}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
