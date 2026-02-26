/**
 * Markdown heading parser.
 * Splits a markdown document into sections at ## and ### heading boundaries.
 * H1 headings are treated as document titles and skipped (not split points).
 */

export interface ParsedSection {
  heading: string;    // Heading text without # marks. Empty string for content before first heading.
  level: number;      // 2 for ##, 3 for ###. 0 for preamble content.
  content: string;    // Body text under this heading (trimmed).
  startLine: number;  // 0-based line index of the heading line.
}

const SPLIT_HEADING_REGEX = /^(#{2,3})\s+(.+)$/;

/**
 * Parses a markdown string into sections delimited by ## and ### headings.
 * Returns only sections with non-empty body content.
 *
 * @param markdown - Full markdown document text
 * @returns Array of parsed sections in document order
 */
export function parseMarkdownSections(markdown: string): ParsedSection[] {
  const lines = markdown.split('\n');
  const sections: ParsedSection[] = [];

  let currentHeading = '';
  let currentLevel = 0;
  let currentStartLine = 0;
  let bodyLines: string[] = [];

  const commitSection = (): void => {
    const content = bodyLines.join('\n').trim();
    if (content.length > 0) {
      sections.push({
        heading: currentHeading,
        level: currentLevel,
        content,
        startLine: currentStartLine,
      });
    }
    bodyLines = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const headingMatch = SPLIT_HEADING_REGEX.exec(line);

    if (headingMatch) {
      commitSection();
      currentLevel = headingMatch[1].length;  // 2 or 3
      currentHeading = headingMatch[2].trim();
      currentStartLine = i;
    } else if (/^#\s/.test(line)) {
      // H1 is a document title — skip line, don't include in body
    } else {
      bodyLines.push(line);
    }
  }

  // Commit the final section
  commitSection();

  return sections;
}
