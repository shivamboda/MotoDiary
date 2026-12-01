// Full backup / restore of everything the app stores: every database table (bike, fuel logs,
// rides, expenses, gallery photos and videos, reminders) plus the app's preferences.
//
// File format: JSON Lines, so huge galleries never have to be held in memory as one string.
//   line 1      {"app":"SpeedTrack" (ID kept from the old name),"kind":"backup","format":1,...header}
//   lines 2..n  {"t":"<table>","r":{...row}}
//   last line   {"end":true,"rows":<count>}   (lets restore reject truncated files)

import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { db } from '../db';

const FORMAT = 1;
const CHUNK_BYTES = 4 * 1024 * 1024;
const PREF_PREFIXES = ['st_', 'speedtrack_'];
const KEY_LAST_BACKUP = 'st_last_backup';

export interface BackupHeader {
  app: 'SpeedTrack'; // internal ID, kept so backups from before the Moto Diary rename still restore
  kind: 'backup';
  format: number;
  dbVersion: number;
  exportedAt: string;
  counts: Record<string, number>;
  prefs: Record<string, string>;
}

export type Progress = (message: string, fraction: number) => void;

function readPrefs(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (PREF_PREFIXES.some(p => k.startsWith(p)) && k !== KEY_LAST_BACKUP) out[k] = localStorage.getItem(k) ?? '';
    }
  } catch { /* storage unavailable */ }
  return out;
}

export function getLastBackup(): Date | null {
  try {
    const v = localStorage.getItem(KEY_LAST_BACKUP);
    return v ? new Date(v) : null;
  } catch {
    return null;
  }
}

function backupFileName(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `MotoDiary-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

/** Writes text in chunks to a cache file on Android, or collects it for a download on the web. */
function createSink(fileName: string) {
  const native = Capacitor.isNativePlatform();
  const parts: string[] = [];
  let pending: string[] = [];
  let pendingBytes = 0;
  let started = false;

  const flush = async () => {
    if (!pending.length) return;
    const data = pending.join('');
    pending = [];
    pendingBytes = 0;
    if (!native) { parts.push(data); return; }
    if (!started) {
      await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
      started = true;
    } else {
      await Filesystem.appendFile({ path: fileName, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
    }
  };

  return {
    async write(line: string) {
      pending.push(line, '\n');
      pendingBytes += line.length + 1;
      if (pendingBytes >= CHUNK_BYTES) await flush();
    },
    async finish(): Promise<{ native: true; uri: string } | { native: false; blob: Blob }> {
      await flush();
      if (native) {
        const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
        return { native: true, uri };
      }
      return { native: false, blob: new Blob(parts, { type: 'application/json' }) };
    },
  };
}

/** Builds the backup file. On Android it opens the share sheet; on the web it downloads the file. */
export async function createBackup(onProgress: Progress = () => {}): Promise<{ fileName: string; rows: number }> {
  const fileName = backupFileName();
  const tables = db.tables;
  const counts: Record<string, number> = {};
  for (const t of tables) counts[t.name] = await t.count();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const header: BackupHeader = {
    app: 'SpeedTrack',
    kind: 'backup',
    format: FORMAT,
    dbVersion: db.verno,
    exportedAt: new Date().toISOString(),
    counts,
    prefs: readPrefs(),
  };

  const sink = createSink(fileName);
  await sink.write(JSON.stringify(header));

  let done = 0;
  for (const table of tables) {
    // Small pages for the gallery, whose rows hold whole photos/videos.
    const pageSize = table.name === 'photos' ? 10 : 500;
    for (let offset = 0; offset < counts[table.name]; offset += pageSize) {
      const rows = await table.orderBy(':id').offset(offset).limit(pageSize).toArray();
      for (const r of rows) {
        await sink.write(JSON.stringify({ t: table.name, r }));
        done++;
      }
      onProgress(`Backing up ${table.name}…`, total ? done / total : 1);
    }
  }
  await sink.write(JSON.stringify({ end: true, rows: done }));
  const result = await sink.finish();

  if (result.native) {
    onProgress('Choose where to save the backup…', 1);
    try {
      await Share.share({
        title: 'Moto Diary backup',
        text: 'Moto Diary backup. Keep this file safe; use Settings → Restore to load it on any phone.',
        files: [result.uri],
        dialogTitle: 'Save your Moto Diary backup',
      });
    } catch (err) {
      // The user closing the share sheet is not an error worth reporting.
      if (!/cancel/i.test(String((err as Error)?.message ?? err))) throw err;
      return { fileName, rows: -1 };
    }
  } else {
    const url = URL.createObjectURL(result.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  try { localStorage.setItem(KEY_LAST_BACKUP, new Date().toISOString()); } catch { /* ignore */ }
  return { fileName, rows: done };
}

/** Streams a file line by line without loading it all into memory. */
async function* lines(file: Blob): AsyncGenerator<string> {
  const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let nl: number;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl);
      buf = buf.slice(nl + 1);
      if (line.trim()) yield line;
    }
  }
  if (buf.trim()) yield buf;
}

/** Pass 1: checks the file is a complete Moto Diary backup without changing anything. */
export async function inspectBackup(file: Blob): Promise<BackupHeader> {
  let header: BackupHeader | null = null;
  let rows = 0;
  let end: { rows: number } | null = null;
  for await (const line of lines(file)) {
    if (!header) {
      try { header = JSON.parse(line); } catch { /* fallthrough */ }
      if (!header || header.app !== 'SpeedTrack' || header.kind !== 'backup') {
        throw new Error("This file isn't a Moto Diary backup.");
      }
      if (header.format > FORMAT) throw new Error('This backup was made by a newer version of Moto Diary. Update the app first.');
      continue;
    }
    if (line.startsWith('{"end"')) { end = JSON.parse(line); continue; }
    rows++;
  }
  if (!header) throw new Error('The backup file is empty.');
  if (!end || end.rows !== rows) throw new Error('This backup file is incomplete or damaged (it may not have finished copying). Nothing was changed.');
  return header;
}

/** Pass 2: replaces all data on this device with the backup. Call inspectBackup first. */
export async function restoreBackup(file: Blob, header: BackupHeader, onProgress: Progress = () => {}): Promise<number> {
  const known = new Set(db.tables.map(t => t.name));
  const total = Object.entries(header.counts).filter(([t]) => known.has(t)).reduce((a, [, n]) => a + n, 0);

  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
  });

  let done = 0;
  let batch: { table: string; rows: unknown[] } | null = null;
  let batchBytes = 0;
  const flush = async () => {
    if (batch?.rows.length) await db.table(batch.table).bulkPut(batch.rows);
    batch = null;
    batchBytes = 0;
  };

  let first = true;
  for await (const line of lines(file)) {
    if (first) { first = false; continue; } // header
    if (line.startsWith('{"end"')) continue;
    const { t, r } = JSON.parse(line) as { t: string; r: unknown };
    if (!known.has(t)) continue; // table from a future version
    if (batch && batch.table !== t) await flush();
    if (!batch) batch = { table: t, rows: [] };
    batch.rows.push(r);
    batchBytes += line.length;
    done++;
    if (batch.rows.length >= 200 || batchBytes > 8 * 1024 * 1024) {
      await flush();
      onProgress(`Restoring ${t}…`, total ? done / total : 1);
    }
  }
  await flush();

  try {
    for (const k of Object.keys(localStorage)) {
      if (PREF_PREFIXES.some(p => k.startsWith(p)) && k !== KEY_LAST_BACKUP) localStorage.removeItem(k);
    }
    for (const [k, v] of Object.entries(header.prefs ?? {})) localStorage.setItem(k, v);
  } catch { /* ignore */ }

  onProgress('Done', 1);
  return done;
}
