export interface ContentIssue {
  /** Dotted path such as `chapters.2.stop`; array indexes are plain numbers. */
  path: string;
  message: string;
}

export class JourneyContentError extends Error {
  readonly issues: ContentIssue[];

  constructor(issues: ContentIssue[]) {
    const head = issues
      .slice(0, 3)
      .map((i) => `${i.path || "(root)"}: ${i.message}`)
      .join("; ");
    super(
      `Invalid journey content: ${head}${issues.length > 3 ? ` (+${issues.length - 3} more)` : ""}`,
    );
    this.name = "JourneyContentError";
    this.issues = issues;
  }
}

export function pathToString(path: readonly PropertyKey[]): string {
  return path.map(String).join(".");
}
