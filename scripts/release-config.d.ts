export const bundleIdentifier: string;
export function validateReleaseConfig(
  env: Record<string, string | undefined>,
  projectId?: string,
  owner?: string,
  slug?: string,
): string[];
