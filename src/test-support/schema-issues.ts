import { z } from "zod";

export function schemaIssues(schema: z.ZodType, args: unknown): string[] {
  const result = schema.safeParse(args);
  if (result.success) {
    return [];
  }
  return result.error.issues.map((issue) =>
    issue.path.length
      ? `${issue.path.map(String).join(".")}: ${issue.message}`
      : issue.message,
  );
}
