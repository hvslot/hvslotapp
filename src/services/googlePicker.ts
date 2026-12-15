import {
  acquireGoogleWorkspaceAccessToken,
  clearWorkspaceAccessToken,
  GOOGLE_PICKER_SCOPES,
} from './googleWorkspaceAuth';

export type GooglePickerViewMode = 'all' | 'images' | 'media' | 'documents' | 'spreadsheets';

export interface PickedDriveFile {
  id: string;
  name: string;
  mimeType: string;
  url: string;
  embedUrl?: string;
  iconUrl?: string;
  sizeBytes?: number;
  lastEditedUtc?: number;
  description?: string;
  isShared?: boolean;
}

export interface OpenGooglePickerOptions {
  viewMode?: GooglePickerViewMode;
  multiSelect?: boolean;
  title?: string;
  forceRefreshToken?: boolean;
}

export interface OpenGooglePickerResult {
  ok: boolean;
  action?: 'picked' | 'cancelled';
  files: PickedDriveFile[];
  accessToken?: string;
  message?: string;
}

interface GooglePickerDoc {
  id?: string;
  name?: string;
  mimeType?: string;
  url?: string;
  embedUrl?: string;
  iconUrl?: string;
  sizeBytes?: number;
  lastEditedUtc?: number;
  description?: string;
  isShared?: boolean;
}

interface GooglePickerResponse {
  action?: string;
  docs?: GooglePickerDoc[];
}

interface GooglePickerInstance {
  setVisible: (visible: boolean) => void;
}

interface GooglePickerBuilderInstance {
  addView: (view: unknown) => GooglePickerBuilderInstance;
  enableFeature: (feature: unknown) => GooglePickerBuilderInstance;
  setOAuthToken: (token: string) => GooglePickerBuilderInstance;
  setCallback: (cb: (data: GooglePickerResponse) => void) => GooglePickerBuilderInstance;
  setOrigin: (origin: string) => GooglePickerBuilderInstance;
  setTitle: (title: string) => GooglePickerBuilderInstance;
  build: () => GooglePickerInstance;
}

interface GoogleDocsViewInstance {
  setIncludeFolders?: (include: boolean) => GoogleDocsViewInstance;
  setSelectFolderEnabled?: (enabled: boolean) => GoogleDocsViewInstance;
  setMimeTypes?: (mimeTypes: string) => GoogleDocsViewInstance;
}

interface GooglePickerNamespace {
  PickerBuilder: new () => GooglePickerBuilderInstance;
  DocsView: new (viewId?: unknown) => GoogleDocsViewInstance;
  DocsUploadView: new () => unknown;
  ViewId: {
    DOCS: unknown;
    DOCS_IMAGES: unknown;
    DOCUMENTS: unknown;
    SPREADSHEETS: unknown;
    PDFS: unknown;
  };
  Feature: {
    MULTISELECT_ENABLED: unknown;
    NAV_HIDDEN: unknown;
  };
  Action: {
    PICKED: string;
    CANCEL: string;
  };
}

declare global {
  interface Window {
    gapi?: {
      load: (
        apiName: string,
        callback:
          | (() => void)
          | {
              callback: () => void;
              onerror?: () => void;
              timeout?: number;
              ontimeout?: () => void;
            }
      ) => void;
    };
    google?: {
      picker?: GooglePickerNamespace;
    };
  }
}

const GAPI_SCRIPT_SRC = 'https://apis.google.com/js/api.js';
let pickerLoaderPromise: Promise<GooglePickerNamespace> | null = null;

/**
 * Loads Google's client-side `api.js` script and initializes the `picker` module.
 */
export function loadGooglePickerApi(): Promise<GooglePickerNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Picker is only available in a browser environment.'));
  }

  if (window.google?.picker) {
    return Promise.resolve(window.google.picker);
  }

  if (pickerLoaderPromise) {
    return pickerLoaderPromise;
  }

  pickerLoaderPromise = new Promise<GooglePickerNamespace>((resolve, reject) => {
    const finishLoad = () => {
      if (window.google?.picker) {
        resolve(window.google.picker);
        return;
      }
      if (!window.gapi?.load) {
        pickerLoaderPromise = null;
        reject(new Error('Google API script loaded without gapi.load support.'));
        return;
      }
      window.gapi.load('picker', {
        callback: () => {
          if (window.google?.picker) {
            resolve(window.google.picker);
          } else {
            pickerLoaderPromise = null;
            reject(new Error('Google Picker library failed to initialize.'));
          }
        },
        onerror: () => {
          pickerLoaderPromise = null;
          reject(new Error('Could not load Google Picker API. Please check your network and try again.'));
        },
        timeout: 12000,
        ontimeout: () => {
          pickerLoaderPromise = null;
          reject(new Error('Timed out while loading Google Picker API.'));
        },
      });
    };

    if (window.gapi?.load) {
      finishLoad();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${GAPI_SCRIPT_SRC}"]`
    );
    if (existingScript) {
      existingScript.addEventListener('load', finishLoad, { once: true });
      existingScript.addEventListener(
        'error',
        () => {
          pickerLoaderPromise = null;
          reject(new Error('Failed to load Google API script (apis.google.com).'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GAPI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = finishLoad;
    script.onerror = () => {
      pickerLoaderPromise = null;
      reject(new Error('Failed to load Google API script (apis.google.com).'));
    };
    document.head.appendChild(script);
  });

  return pickerLoaderPromise;
}

function resolvePickerOrigin(): string {
  if (
    typeof window !== 'undefined' &&
    window.location.ancestorOrigins &&
    window.location.ancestorOrigins.length > 0
  ) {
    return window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1];
  }
  return window.location.origin;
}

/**
 * Opens the native Google Picker widget using the authenticated Google OAuth token.
 * Follows the client-side PickerBuilder pattern without a developer key.
 */
export async function openGooglePicker(
  options: OpenGooglePickerOptions = {}
): Promise<OpenGooglePickerResult> {
  try {
    const accessToken = await acquireGoogleWorkspaceAccessToken({
      scopeGroup: 'picker',
      scopes: GOOGLE_PICKER_SCOPES,
      forceRefresh: options.forceRefreshToken,
    });

    const pickerLib = await loadGooglePickerApi();
    const pickerOrigin = resolvePickerOrigin();

    return await new Promise<OpenGooglePickerResult>((resolve) => {
      const builder = new pickerLib.PickerBuilder();
      const viewMode = options.viewMode || 'all';

      if (viewMode === 'images') {
        builder.addView(pickerLib.ViewId.DOCS_IMAGES);
        builder.addView(new pickerLib.DocsUploadView());
      } else if (viewMode === 'media') {
        const mediaView = new pickerLib.DocsView(pickerLib.ViewId.DOCS);
        mediaView.setMimeTypes?.(
          'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,application/pdf'
        );
        builder.addView(mediaView);
        builder.addView(pickerLib.ViewId.DOCS_IMAGES);
        builder.addView(new pickerLib.DocsUploadView());
      } else if (viewMode === 'documents') {
        builder.addView(pickerLib.ViewId.DOCUMENTS);
        builder.addView(pickerLib.ViewId.PDFS);
        builder.addView(pickerLib.ViewId.DOCS);
      } else if (viewMode === 'spreadsheets') {
        builder.addView(pickerLib.ViewId.SPREADSHEETS);
        builder.addView(pickerLib.ViewId.DOCS);
      } else {
        builder.addView(pickerLib.ViewId.DOCS);
        builder.addView(pickerLib.ViewId.DOCS_IMAGES);
        builder.addView(pickerLib.ViewId.PDFS);
        builder.addView(new pickerLib.DocsUploadView());
      }

      if (options.multiSelect) {
        builder.enableFeature(pickerLib.Feature.MULTISELECT_ENABLED);
      }

      if (options.title) {
        builder.setTitle(options.title);
      }

      const picker = builder
        .setOAuthToken(accessToken)
        .setOrigin(pickerOrigin)
        .setCallback((data: GooglePickerResponse) => {
          if (data.action === pickerLib.Action.PICKED) {
            const pickedFiles: PickedDriveFile[] = (data.docs || [])
              .filter((d) => Boolean(d.id))
              .map((d) => ({
                id: String(d.id || ''),
                name: String(d.name || 'Untitled file'),
                mimeType: String(d.mimeType || 'application/octet-stream'),
                url: String(d.url || `https://drive.google.com/file/d/${d.id}/view`),
                embedUrl: d.embedUrl ? String(d.embedUrl) : undefined,
                iconUrl: d.iconUrl ? String(d.iconUrl) : undefined,
                sizeBytes: typeof d.sizeBytes === 'number' ? d.sizeBytes : undefined,
                lastEditedUtc: typeof d.lastEditedUtc === 'number' ? d.lastEditedUtc : undefined,
                description: d.description ? String(d.description) : undefined,
                isShared: typeof d.isShared === 'boolean' ? d.isShared : undefined,
              }));
            resolve({
              ok: true,
              action: 'picked',
              files: pickedFiles,
              accessToken,
            });
          } else if (data.action === pickerLib.Action.CANCEL) {
            resolve({
              ok: true,
              action: 'cancelled',
              files: [],
              accessToken,
            });
          }
        })
        .build();

      picker.setVisible(true);
    });
  } catch (err) {
    return {
      ok: false,
      files: [],
      message: err instanceof Error ? err.message : 'Could not open Google Picker.',
    };
  }
}

export function isImportableBrandMediaFile(file: PickedDriveFile): boolean {
  const mime = (file.mimeType || '').toLowerCase();
  return (
    mime.startsWith('image/') ||
    mime === 'application/pdf' ||
    /\.(jpe?g|png|webp|gif|heic|heif|pdf)$/i.test(file.name)
  );
}

/**
 * Downloads the binary content of a Drive file chosen via Google Picker so it can be
 * uploaded cleanly into the brand's public media library (Cloudflare R2 + Firestore).
 */
export async function downloadPickedDriveFileAsFile(
  picked: PickedDriveFile,
  existingToken?: string
): Promise<File> {
  const fetchWithToken = async (token: string) =>
    fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(picked.id)}?alt=media`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

  let token =
    existingToken ||
    (await acquireGoogleWorkspaceAccessToken({
      scopeGroup: 'picker',
      scopes: GOOGLE_PICKER_SCOPES,
    }));

  let res = await fetchWithToken(token);
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    token = await acquireGoogleWorkspaceAccessToken({
      scopeGroup: 'picker',
      scopes: GOOGLE_PICKER_SCOPES,
      forceRefresh: true,
    });
    res = await fetchWithToken(token);
  }

  if (!res.ok) {
    let detail = '';
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      detail = json.error?.message || '';
    } catch {
      // Ignore parse errors
    }
    throw new Error(
      detail ||
        `Could not download "${picked.name}" from Google Drive (HTTP ${res.status}). Make sure it is a standard image or PDF file.`
    );
  }

  const blob = await res.blob();
  const resolvedType =
    blob.type && blob.type !== 'application/octet-stream'
      ? blob.type
      : picked.mimeType || 'application/octet-stream';

  return new File([blob], picked.name, { type: resolvedType });
}
