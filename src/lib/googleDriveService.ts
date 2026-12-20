/**
 * Client-side Google Drive v3 API service for Classic Checkers (Draughts).
 * Uses least-privilege `drive.file` scope with in-memory Bearer tokens only.
 */

export interface DriveSavedFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired. Please reconnect.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER_NAME = 'Classic Checkers (Draughts)';
const SHORTCUT_FILE_NAME = 'Classic Checkers (Draughts).html';
const APP_PROPERTY_KEY = 'classicCheckersApp';
const APP_PROPERTY_VAL = 'v1';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return 'https://localhost';
}

async function handleDriveResponse(res: Response): Promise<Response> {
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError('Google Drive permission expired or missing. Please reconnect.');
  }
  if (!res.ok) {
    let detail = `Google Drive request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error?.message) {
        detail = String(body.error.message);
      }
    } catch {
      // ignore json parse errors
    }
    throw new Error(detail);
  }
  return res;
}

async function getOrCreateAppFolder(accessToken: string): Promise<string> {
  const q = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.folder' and trashed = false and name = '${FOLDER_NAME.replace(/'/g, "\\'")}'`
  );
  const searchRes = await handleDriveResponse(
    await fetch(`${DRIVE_API}/files?q=${q}&fields=files(id,name)&pageSize=10`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
  const searchData = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await handleDriveResponse(
    await fetch(`${DRIVE_API}/files?fields=id,name`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
        appProperties: { [APP_PROPERTY_KEY]: APP_PROPERTY_VAL },
      }),
    })
  );
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

async function uploadMultipartFile(
  accessToken: string,
  metadata: Record<string, unknown>,
  content: string,
  contentType: string,
  existingFileId?: string
): Promise<DriveSavedFile> {
  const boundary = 'classic_checkers_drive_boundary_' + Math.random().toString(36).slice(2);
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${contentType}\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const url = existingFileId
    ? `${DRIVE_UPLOAD_API}/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink,size`
    : `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink,size`;

  const res = await handleDriveResponse(
    await fetch(url, {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    })
  );
  return (await res.json()) as DriveSavedFile;
}

export function buildAppShortcutHtml(rawLaunchUrl: string, playerName: string): string {
  const safeUrl = sanitizeHttpUrl(rawLaunchUrl);
  const escapedUrl = escapeHtml(safeUrl);
  const escapedPlayer = escapeHtml(playerName || 'Player');
  const savedDate = escapeHtml(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }));

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Classic Checkers (Draughts) — Play Online</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: linear-gradient(135deg, #fff9ec 0%, #e0f2fe 50%, #dcfce7 100%);
      color: #241911;
      padding: 24px;
    }
    .card {
      background: #ffffff;
      border-radius: 24px;
      padding: 36px 28px;
      max-width: 440px;
      width: 100%;
      text-align: center;
      box-shadow: 0 20px 50px rgba(36, 25, 17, 0.12);
      border: 2px solid #f5d9a8;
    }
    .pieces {
      display: flex;
      justify-content: center;
      gap: 14px;
      margin-bottom: 18px;
    }
    .disc {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-size: 26px;
      font-weight: bold;
      box-shadow: 0 5px 0 rgba(0, 0, 0, 0.18);
      border: 3px solid #fff;
    }
    .red { background: linear-gradient(180deg, #ff7168, #e11d48); }
    .blue { background: linear-gradient(180deg, #60a5fa, #2563eb); }
    h1 { margin: 0 0 8px; font-size: 24px; }
    p { margin: 0 0 22px; color: #5f4b3b; font-size: 14px; line-height: 1.5; }
    .btn {
      display: inline-block;
      background: #f97316;
      color: #fff;
      text-decoration: none;
      font-weight: 700;
      padding: 14px 28px;
      border-radius: 14px;
      box-shadow: 0 4px 0 #c2410c;
    }
    .meta { margin-top: 20px; font-size: 12px; color: #7c6654; }
  </style>
</head>
<body>
  <div class="card">
    <div class="pieces">
      <div class="disc red">☺</div>
      <div class="disc blue">☺</div>
    </div>
    <h1>Classic Checkers (Draughts)</h1>
    <p>Saved in Google Drive for <strong>${escapedPlayer}</strong>.<br/>Includes Classic Checkers, Online Friends, Tic-Tac-Toe, Memory Match, Connect Four, and Math Pop Quiz!</p>
    <a class="btn" href="${escapedUrl}" target="_blank" rel="noopener noreferrer">Play Online Now</a>
    <div class="meta">Saved on ${savedDate}</div>
  </div>
</body>
</html>`;
}

export async function listAppDriveFiles(accessToken: string): Promise<DriveSavedFile[]> {
  const q = encodeURIComponent(
    `trashed = false and mimeType != 'application/vnd.google-apps.folder' and appProperties has { key='${APP_PROPERTY_KEY}' and value='${APP_PROPERTY_VAL}' }`
  );
  const res = await handleDriveResponse(
    await fetch(
      `${DRIVE_API}/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,mimeType,modifiedTime,webViewLink,size)&pageSize=25`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    )
  );
  const data = (await res.json()) as { files?: DriveSavedFile[] };
  return data.files || [];
}

export async function findExistingShortcut(accessToken: string): Promise<DriveSavedFile | null> {
  const files = await listAppDriveFiles(accessToken);
  return files.find((f) => f.name === SHORTCUT_FILE_NAME) || null;
}

export async function saveAppShortcutToDrive(
  accessToken: string,
  launchUrl: string,
  playerName: string,
  existingFileId?: string
): Promise<DriveSavedFile> {
  const html = buildAppShortcutHtml(launchUrl, playerName);
  if (existingFileId) {
    return uploadMultipartFile(
      accessToken,
      {
        name: SHORTCUT_FILE_NAME,
        mimeType: 'text/html',
        appProperties: { [APP_PROPERTY_KEY]: APP_PROPERTY_VAL, kind: 'shortcut' },
      },
      html,
      'text/html; charset=UTF-8',
      existingFileId
    );
  }
  const folderId = await getOrCreateAppFolder(accessToken);
  return uploadMultipartFile(
    accessToken,
    {
      name: SHORTCUT_FILE_NAME,
      mimeType: 'text/html',
      parents: [folderId],
      appProperties: { [APP_PROPERTY_KEY]: APP_PROPERTY_VAL, kind: 'shortcut' },
    },
    html,
    'text/html; charset=UTF-8'
  );
}

export async function saveGameBackupToDrive(
  accessToken: string,
  backupPayload: Record<string, unknown>
): Promise<DriveSavedFile> {
  const folderId = await getOrCreateAppFolder(accessToken);
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const fileName = `classic-checkers-backup-${stamp}.json`;
  return uploadMultipartFile(
    accessToken,
    {
      name: fileName,
      mimeType: 'application/json',
      parents: [folderId],
      appProperties: { [APP_PROPERTY_KEY]: APP_PROPERTY_VAL, kind: 'backup' },
    },
    JSON.stringify(backupPayload, null, 2),
    'application/json; charset=UTF-8'
  );
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  await handleDriveResponse(
    await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
}
