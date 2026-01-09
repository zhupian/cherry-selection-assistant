export interface RendererRuntimeOptions {
  isPackaged: boolean;
  isLocalBundle: boolean;
}

export function shouldUseRendererDevServer(options: RendererRuntimeOptions): boolean {
  return !options.isPackaged && !options.isLocalBundle;
}
