export const brand: {
  name: string;
  publicUrl: string;
  clientUrl: string;
  docsUrl: string;
  supportUrl: string;
  assetsUrl: string;
  repositoryUrl: string;
  repositoryId?: string;
  supportEmail: string;
  releaseApiUrl: string;
  imageBase: string;
  npmScope: string;
  widgetNpmPackage?: string;
  mcpRegistryName: string;
  appStoreUrl: string | null;
  mobile: {
    displayName: string;
    slug: string;
    scheme: string;
    iosBundleIdentifier: string;
    androidPackage: string;
    version: string;
    iosBuildNumber: string;
    androidVersionCode: number;
    easProjectId: string | null;
    playStoreUrl: string | null;
  };
  assets: Array<{
    source: string;
    target: string;
    sha256: string;
    approved: boolean;
  }>;
};
export function brandText(value: string): string;
export function brandResources<T>(value: T): T;
export function instanceName(value?: string | null): string;
export function assertReleaseBrand(): void;
export function assertMobileReleaseBrand(
  env?: Record<string, string | undefined>,
): void;
export function assertPackageBrand(): void;
export function missingTranslation(key: string, defaultValue?: string): string;
export function brandAssetUrl(target: string): string | undefined;
