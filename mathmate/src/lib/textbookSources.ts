export interface TextbookSource {
  id: string;
  name: string;
  url: string;
  host: string;
  description: string;
}

/**
 * External catalogues and curated lists of free / open-access mathematics
 * textbooks. Shown in the Open textbooks page and the settings catalog modal.
 * All URLs verified 2026-12-29.
 */
export const TEXTBOOK_SOURCES: TextbookSource[] = [
  {
    id: "abakcus",
    name: "Abakcus — Free Math Textbooks from University Mathematicians",
    url: "https://abakcus.com/book-lists/free-math-textbooks",
    host: "abakcus.com",
    description:
      "124 hand-checked free textbooks sorted by subject, each linking to the author's or university's own page.",
  },
  {
    id: "aim-oti",
    name: "AIM Open Textbook Initiative — Approved Textbooks",
    url: "https://textbooks.aimath.org/textbooks/approved-textbooks",
    host: "textbooks.aimath.org",
    description:
      "Open textbooks approved by the American Institute of Mathematics editorial board, grouped by course.",
  },
  {
    id: "open-textbook-library",
    name: "Open Textbook Library — Mathematics",
    url: "https://open.umn.edu/opentextbooks/subjects/mathematics",
    host: "open.umn.edu",
    description:
      "Peer-reviewed open textbooks from the University of Minnesota's Open Textbook Library.",
  },
  {
    id: "open-access-texts",
    name: "Open Access Texts — Mathematics",
    url: "https://openaccesstexts.com/math",
    host: "openaccesstexts.com",
    description:
      "Open textbooks for undergraduate mathematics, organised by subject.",
  },
  {
    id: "pretext-catalog",
    name: "PreTeXt Catalog",
    url: "https://pretextbook.org/catalog.html",
    host: "pretextbook.org",
    description:
      "Catalog of open textbooks and course materials authored with PreTeXt.",
  },
  {
    id: "libretexts-math",
    name: "LibreTexts Mathematics",
    url: "https://math.libretexts.org/",
    host: "math.libretexts.org",
    description:
      "Free online textbooks, course libraries and homework sets from the LibreTexts project.",
  },
  {
    id: "openstax-math",
    name: "OpenStax — Math",
    url: "https://openstax.org/subjects/math",
    host: "openstax.org",
    description:
      "Peer-reviewed, openly licensed college mathematics textbooks from Rice University.",
  },
  {
    id: "uot-initiative",
    name: "Universal Open Textbook Initiative — Mathematics",
    url: "https://uotinitiative.org/mathematics-textbooks",
    host: "uotinitiative.org",
    description:
      "Openly licensed mathematics textbooks to read online or download as PDF.",
  },
];
