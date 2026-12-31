# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-13 · 网站正式域名是 pomodorofocustimer.app（本人已购买），要把它接到网站上；pomodorofocustimer.io 作废，不再使用。 — owner's words: "你搞错了，关闭的是pomodorofocustimer.io，pomodorofocustimer.app域名我已购买，请切换这个正式域名" — why: 上一轮把换域名理解反了，记成了 .io；本人纠正。 (from dijiang:turn_11ccda847e92457db0be)

## Never do
- 2026-12-12 · Never connect pomodoro-focus-timer.io to this site: it is a competitor's domain. The owner's real domain is pomodorofocustimer.app. (from dijiang:turn_a9e93323317a41589834)

## Product decisions
- 2026-12-11 · 番茄钟站点的首屏是一枚代码绘制的刻度表盘（深青绿底、番茄红刻度、奶油色主按钮），不请求任何图片或绘图密钥；手机上 Start 必须在首屏上半部，表盘 280px。 — why: 本工作区没有绘图密钥也没有官方媒体；首屏渲染实测手机上表盘过大把 Start 压到中线以下。 (from run_3813362f-4df-design)

## Open issues
- 2026-12-16 · Acceptance sample one-session-lands-on-today (cycle-and-stats): [data-phase-label] renders through text-transform uppercase, so its expected values are "FOCUS" and "SHORT BREAK", with waits of 5000 ms then 60000 ms (a 1- — why: QA's sample read the rendered upper-case label and waited only 10 s, so the release check failed twice on a correct timer (run_3813362f memory entry, repaired 2026-12-13). (from run_dead2677-b09)
- 2026-12-11 · Acceptance sample "one-session-lands-on-today" (pfocus=1, waits 10 s) expects a break after 10 s; a 1-minute focus needs 60 s, so the tool is correct and that ruler line is answered in self_review, not fixed. — why: Measured on the built site: Start with 1 min focus reads SHORT BREAK at 60.4 s with the session on today. (from run_f7fa8494-5f2)

## Lessons
- 2026-12-31 · focus-countdown must stay on div.timer-stack with Start inside it; the cycle sample's @primary click cannot see that Start because samplePrimarySelector excludes buttons inside any [data-capability][data-operation] surfa — why: QA probe samplePrimarySelector uses :not(:scope :is([data-capability][data-operation]) *), so the required focus surface and the passing cycle sample cannot share one visible Start. (from run_2087a45b-d08)
- 2026-12-13 · The formal domain is pomodorofocustimer.app. A build whose NEXT_PUBLIC_SITE_URL is a workers.dev or shipsite-preview.dev host still bakes canonical, robots and sitemap on that temporary host: siteOrigin() falls back to t — why: The live production build carried the workers.dev origin in every canonical, robots.txt and sitemap.xml, so Google indexed the temporary address (owner request 2026-12-12). (from run_e7cb9dca-9de)
- 2026-12-12 · A skip link parked with left:-999px makes QA report "elements extend past the viewport"; park it at left:8px; top:-100px instead (focus brings it to top:8px). — why: Post-launch finding 1 on this site: the off-screen-left skip link widened the page in QA's overflow probe. (from run_69d056bb-ed7)
- 2026-12-11 · 退款规则必须写进产品方案的 /refund/ 页规格（eligibility、process、timing 齐全）：定价合同 monetization/1.3 没有退款字段，文案冻结拿不到退款条款就会停。 — why: 2026-12-11 文案冻结因无退款条款停摆，定价环节无法承载该规则。 (from dijiang:turn_2dd6ba36d2fd4b548c3f)
