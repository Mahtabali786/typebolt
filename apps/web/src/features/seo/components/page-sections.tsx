import type { LandingSection } from "../landing-pages";
import { GuideFigure } from "./guide-figure";
import { RichText } from "./rich-text";

/** A section's address on its page. */
export const sectionId = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** The explanatory sections of a landing page or guide: an h2 each, then text, list, table. */
export function PageSections({ sections }: { sections: readonly LandingSection[] }) {
  return sections.map((section) => (
    <section key={section.heading} id={sectionId(section.heading)} className="scroll-mt-8">
      <h2 className="text-xl font-semibold tracking-tight text-balance">{section.heading}</h2>
      <SectionBody section={section} />
    </section>
  ));
}

/** What follows a section's heading. */
function SectionBody({ section }: { section: LandingSection }) {
  return (
    <>
      {section.paragraphs.map((text) => (
        <p key={text.slice(0, 40)} className="mt-3 leading-relaxed text-fg-muted">
          <RichText copy={text} />
        </p>
      ))}
      {section.figure && <GuideFigure id={section.figure} />}
      {section.points && (
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-fg-muted">
          {section.points.map((point) => (
            <li key={point}>
              <RichText copy={point} />
            </li>
          ))}
        </ul>
      )}
      {section.table && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-start text-sm">
            <caption className="sr-only">{section.table.caption}</caption>
            <thead className="border-b border-border">
              <tr>
                {section.table.head.map((cell) => (
                  <th key={cell} scope="col" className="py-2 pe-4 text-start font-semibold">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-fg-muted">
              {section.table.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, index) =>
                    index === 0 ? (
                      <th
                        key={index}
                        scope="row"
                        className="py-2 pe-4 text-start font-medium text-fg"
                      >
                        {cell}
                      </th>
                    ) : (
                      <td key={index} className="py-2 pe-4 align-top tabular-nums">
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
