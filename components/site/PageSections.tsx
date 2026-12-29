import type { PageContent } from "@/lib/content";
import type { UiStrings } from "@/lib/ui-strings";
import { formatMessage } from "@/lib/ui-strings";
import { inline, Section as KitSection, Points, Faq, Closing } from "@/components/Layout";

/** The page's approved sections in array order; each id gets its own markup. */
export function PageSections({ content, t, toolHref = "/", closingId, closingAction, sectionIdMap, faqId }: { content: PageContent; t: UiStrings; toolHref?: string; closingId?: string; closingAction?: string; sectionIdMap?: Record<string, string>; faqId?: string }) {
  const aliases = (content as { aliases?: { id: string; sectionId: string }[] }).aliases ?? [];
  const faqAliases = aliases.filter((al) => al.sectionId === "faq");
  return (
    <>
      {(content as Partial<{ updatedAt: string }>).updatedAt ? <p className="table-checked page-updated"><time dateTime={(content as Partial<{ updatedAt: string }>).updatedAt}>{formatMessage(t.pageUpdated, { date: new Date((content as Partial<{ updatedAt: string }>).updatedAt as string).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) })}</time></p> : null}
      {(content.sections ?? []).map((s) => (
        <KitSection key={s.id} id={(sectionIdMap?.[s.id] as string | undefined) ?? s.id} title={s.title} lead={s.body ? inline(s.body) : undefined}>
          {aliases.filter((al) => al.sectionId === s.id).map((al) => <span key={al.id} id={al.id} className="alias-anchor" />)}
          {s.steps?.length ? <ol className="steps">{s.steps.map((st, i) => <li key={i}>{inline(String(typeof st === "string" ? st : (st as any).text ?? (st as any).title ?? ""))}</li>)}</ol> : null}
          {s.items?.length ? <Points items={s.items.map((it: any) => ({ title: it.title, text: it.body ? inline(it.body) : undefined }))} /> : null}
          {s.table ? <Table table={s.table} t={t} /> : null}
          {s.image ? <figure className="figure"><img src={s.image.src} alt={s.image.alt ?? ""} loading="lazy" />{s.image.caption ? <figcaption>{s.image.caption}</figcaption> : null}</figure> : null}
        </KitSection>
      ))}
      {content.faq?.length ? (
        <KitSection id={faqId ?? "faq"} title={(content as { faqTitle?: string }).faqTitle ?? t.faqTitle}>
          {faqAliases.map((al) => <span key={al.id} id={al.id} className="alias-anchor" />)}
          <Faq items={content.faq.map((f) => ({ question: f.question, answer: inline(f.answer) }))} />
        </KitSection>
      ) : null}
      <Closing id={closingId} title={(content as { closingTitle?: string }).closingTitle ?? content.title ?? "Pomodoro Timer"} line={(content as { closingText?: string }).closingText ? inline((content as { closingText: string }).closingText) : undefined} action={<a className="primary" href={toolHref}>{closingAction ?? t.closingAction}</a>} />
    </>
  );
}

function Table({ table, t }: { table: any; t: UiStrings }) {
  const cols: string[] = table.columns ?? [];
  const rows: { cells: string[] }[] = table.rows ?? [];
  return (
    <div className="table-wrap">
      <table>
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead><tr><th scope="col" aria-label={cols[0] ?? ""}></th>{cols.slice(1).map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}><th scope="row">{inline(r.cells[0] ?? "")}</th>{r.cells.slice(1).map((c, j) => <td key={j}>{inline(c ?? "")}</td>)}</tr>)}</tbody>
      </table>
      {table.lastCheckedAt ? <p className="table-checked"><time dateTime={table.lastCheckedAt}>{formatMessage(t.tableChecked, { date: table.lastCheckedAt })}</time></p> : null}
    </div>
  );
}
