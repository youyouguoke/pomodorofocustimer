import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import Page5010TimerPage from "./Page5010TimerPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import FocusTimerPage from "./FocusTimerPage";
import FiveMinuteTimerPage from "./FiveMinuteTimerPage";
import PricingPage from "./PricingPage";
import PomodoroTechniquePage from "./PomodoroTechniquePage";
import StudyTimerPage from "./StudyTimerPage";
import BestPomodoroIntervalPage from "./BestPomodoroIntervalPage";
import AboutPomodoroTimerPage from "./AboutPomodoroTimerPage";
import AdhdTimerPage from "./AdhdTimerPage";
import PomodoroTimerAppPage from "./PomodoroTimerAppPage";
import PrivacyPage from "./PrivacyPage";
import RefundPage from "./RefundPage";
import TermsPage from "./TermsPage";
import UpdatesPage from "./UpdatesPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/50-10-timer/": Page5010TimerPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/focus-timer/": FocusTimerPage,
  "/pricing/": PricingPage,
  "/pomodoro-technique/": PomodoroTechniquePage,
  "/study-timer/": StudyTimerPage,
  "/best-pomodoro-interval/": BestPomodoroIntervalPage,
  "/about-pomodoro-timer/": AboutPomodoroTimerPage,
  "/pomodoro-timer-for-adhd/": AdhdTimerPage,
  "/5-minute-timer/": FiveMinuteTimerPage,
  "/pomodoro-timer-app/": PomodoroTimerAppPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
  "/updates/": UpdatesPage,
};

