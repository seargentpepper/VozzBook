import {
  commands,
  events,
  type AnalyzeInput,
  type AppConfig_Deserialize,
  type AppConfig_Serialize,
  type AppError_Serialize,
  type CoverInput,
  type CoverPreviewResult,
  type CropRect,
  type DownloadProgressEvent_Serialize,
  type EngineHealthReport_Serialize,
  type ExportProgressEvent,
  type ExportRequest_Deserialize,
  type ExportResult,
  type ParsedOrderPreview_Serialize,
  type ProjectDocument_Serialize,
  type ProjectDraft,
  type RecentProjectSummary,
  type StorageInfo,
  type ValidatedProjectResult,
} from './bindings';

export type IpcResult<T> =
  | { status: 'ok'; data: T }
  | { status: 'error'; error: AppError_Serialize };

export class IpcFailure extends Error {
  readonly code: string;
  readonly detail: string | null;

  constructor(err: AppError_Serialize) {
    super(err.message);
    this.name = 'IpcFailure';
    this.code = err.code;
    this.detail = err.detail;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function unwrap<T>(res: IpcResult<T>): T {
  if (res.status === 'error') {
    throw new IpcFailure(res.error);
  }
  return res.data;
}

export function formatIpcError(err: unknown): string {
  if (err instanceof IpcFailure) {
    return err.detail ? `${err.message} (${err.detail})` : err.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'Ocurrió un error inesperado.';
}

export const ipcClient = {
  async checkEngines(): Promise<EngineHealthReport_Serialize> {
    return unwrap(await commands.checkEngines());
  },
  async setCustomEngineDir(dir: string | null): Promise<EngineHealthReport_Serialize> {
    return unwrap(await commands.setCustomEngineDir(dir));
  },
  async downloadEngines(force = false): Promise<EngineHealthReport_Serialize> {
    return unwrap(await commands.downloadEngines(force));
  },
  async openEnginesFolder(): Promise<void> {
    unwrap(await commands.openEnginesFolder());
  },
  async parseOrderJson(rawText: string): Promise<ParsedOrderPreview_Serialize> {
    return unwrap(await commands.parseOrderJson(rawText));
  },
  async analyzeYoutubeSource(input: AnalyzeInput): Promise<ProjectDocument_Serialize> {
    return unwrap(await commands.analyzeYoutubeSource(input));
  },
  async validateProject(projectId: string, draft: ProjectDraft): Promise<ValidatedProjectResult> {
    return unwrap(await commands.validateProject(projectId, draft));
  },
  async saveProjectDraft(projectId: string, draft: ProjectDraft): Promise<ProjectDocument_Serialize> {
    return unwrap(await commands.saveProjectDraft(projectId, draft));
  },
  async downloadProjectMedia(projectId: string): Promise<ProjectDocument_Serialize> {
    return unwrap(await commands.downloadProjectMedia(projectId));
  },
  async processCoverImage(
    projectId: string,
    source: CoverInput,
    crop: CropRect,
  ): Promise<CoverPreviewResult> {
    return unwrap(await commands.processCoverImage(projectId, source, crop));
  },
  async exportMkaBaked(request: ExportRequest_Deserialize): Promise<ExportResult> {
    return unwrap(await commands.exportMkaBaked(request));
  },
  async listRecentProjects(): Promise<RecentProjectSummary[]> {
    return unwrap(await commands.listRecentProjects());
  },
  async loadCachedProject(projectId: string): Promise<ProjectDocument_Serialize> {
    return unwrap(await commands.loadCachedProject(projectId));
  },
  async deleteCachedProject(projectId: string): Promise<void> {
    unwrap(await commands.deleteCachedProject(projectId));
  },
  async clearAllCache(): Promise<void> {
    unwrap(await commands.clearAllCache());
  },
  async getAppConfig(): Promise<AppConfig_Serialize> {
    return unwrap(await commands.getAppConfig());
  },
  async saveAppConfig(config: AppConfig_Deserialize): Promise<AppConfig_Serialize> {
    return unwrap(await commands.saveAppConfig(config));
  },
  async getStorageInfo(): Promise<StorageInfo> {
    return unwrap(await commands.getStorageInfo());
  },
  async pickFolder(title?: string | null, initialDir?: string | null): Promise<string | null> {
    return unwrap(await commands.pickFolder(title ?? null, initialDir ?? null));
  },
  async openExternalUrl(url: string): Promise<void> {
    unwrap(await commands.openExternalUrl(url));
  },
  async getProjectCoverDataUrl(projectId: string): Promise<string | null> {
    return unwrap(await commands.getProjectCoverDataUrl(projectId));
  },
  async openCacheFolder(): Promise<void> {
    unwrap(await commands.openCacheFolder());
  },
  async openFolderInExplorer(path: string): Promise<void> {
    unwrap(await commands.openFolderInExplorer(path));
  },
  async listenDownloadProgress(
    handler: (payload: DownloadProgressEvent_Serialize) => void,
  ): Promise<() => void> {
    return events.downloadProgress.listen((ev) => handler(ev.payload));
  },
  async listenExportProgress(
    handler: (payload: ExportProgressEvent) => void,
  ): Promise<() => void> {
    return events.exportProgress.listen((ev) => handler(ev.payload));
  },
};
