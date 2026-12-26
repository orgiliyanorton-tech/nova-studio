import type { AudioBufferSnapshot, Project, SavedProjectSummary } from '../types';

const DB_NAME = 'nova-studio-db';
const DB_VERSION = 1;
const PROJECT_STORE = 'projects';
const BUFFER_STORE = 'buffers';

const savedBuffers = new Map<string, AudioBuffer>();
let saveQueue: Promise<void> = Promise.resolve();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECT_STORE)) {
        db.createObjectStore(PROJECT_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(BUFFER_STORE)) {
        db.createObjectStore(BUFFER_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Unable to open local project database.'));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

function snapshotBuffer(id: string, buffer: AudioBuffer): AudioBufferSnapshot {
  const channels: Float32Array[] = [];
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    channels.push(buffer.getChannelData(channel).slice());
  }
  return {
    id,
    sampleRate: buffer.sampleRate,
    length: buffer.length,
    numberOfChannels: buffer.numberOfChannels,
    channels,
  };
}

export function restoreBuffer(ctx: BaseAudioContext, snapshot: AudioBufferSnapshot): AudioBuffer {
  const buffer = ctx.createBuffer(snapshot.numberOfChannels, snapshot.length, snapshot.sampleRate);
  snapshot.channels.forEach((channel, index) => {
    if (index < buffer.numberOfChannels) {
      buffer.copyToChannel(channel as Float32Array<ArrayBuffer>, index);
    }
  });
  return buffer;
}

function referencedBufferIds(project: Project): Set<string> {
  const ids = new Set<string>();
  for (const track of project.tracks) {
    for (const clip of track.clips) {
      if (clip.kind === 'audio') {
        ids.add(clip.bufferId);
      }
    }
  }
  return ids;
}

async function writeProject(project: Project, buffers: Map<string, AudioBuffer>): Promise<void> {
  const db = await openDb();
  try {
    const transaction = db.transaction([PROJECT_STORE, BUFFER_STORE], 'readwrite');
    const projectStore = transaction.objectStore(PROJECT_STORE);
    const bufferStore = transaction.objectStore(BUFFER_STORE);
    projectStore.put(project);

    const referenced = referencedBufferIds(project);
    const written = new Map<string, AudioBuffer>();
    for (const id of referenced) {
      const buffer = buffers.get(id);
      if (!buffer || savedBuffers.get(id) === buffer) {
        continue;
      }
      bufferStore.put(snapshotBuffer(id, buffer));
      written.set(id, buffer);
    }
    await transactionDone(transaction);
    written.forEach((buffer, id) => savedBuffers.set(id, buffer));
  } finally {
    db.close();
  }
}

export function saveProject(project: Project, buffers: Map<string, AudioBuffer>): Promise<void> {
  const snapshot = new Map(buffers);
  const pending = saveQueue.then(() => writeProject(project, snapshot));
  saveQueue = pending.catch(() => {});
  return pending;
}

export async function loadProject(id: string, ctx: BaseAudioContext): Promise<{ project: Project; buffers: Map<string, AudioBuffer> } | null> {
  const db = await openDb();
  try {
    const projectTransaction = db.transaction(PROJECT_STORE, 'readonly');
    const project = (await requestToPromise(projectTransaction.objectStore(PROJECT_STORE).get(id))) as Project | undefined;
    if (!project) {
      return null;
    }
    const buffers = new Map<string, AudioBuffer>();
    const referenced = referencedBufferIds(project);
    const bufferTransaction = db.transaction(BUFFER_STORE, 'readonly');
    const bufferStore = bufferTransaction.objectStore(BUFFER_STORE);
    const snapshots = await Promise.all(
      Array.from(referenced, (bufferId) =>
        requestToPromise(bufferStore.get(bufferId)) as Promise<AudioBufferSnapshot | undefined>,
      ),
    );
    Array.from(referenced).forEach((bufferId, index) => {
      const snapshot = snapshots[index];
      if (snapshot) {
        const buffer = restoreBuffer(ctx, snapshot);
        buffers.set(bufferId, buffer);
        savedBuffers.set(bufferId, buffer);
      }
    });
    return { project, buffers };
  } finally {
    db.close();
  }
}

export async function listProjects(): Promise<SavedProjectSummary[]> {
  try {
    const db = await openDb();
    try {
      const transaction = db.transaction(PROJECT_STORE, 'readonly');
      const projects = (await requestToPromise(transaction.objectStore(PROJECT_STORE).getAll())) as Project[];
      return projects
        .map((project) => ({
          id: project.id,
          name: project.name,
          bpm: project.bpm,
          tracks: project.tracks.length,
          updatedAt: project.updatedAt,
        }))
        .sort((a, b) => b.updatedAt - a.updatedAt);
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDb();
  try {
    const transaction = db.transaction(PROJECT_STORE, 'readwrite');
    transaction.objectStore(PROJECT_STORE).delete(id);
    await transactionDone(transaction);
  } finally {
    db.close();
  }
}

function float32ToBase64(data: Float32Array): string {
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToFloat32(value: string): Float32Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Float32Array(bytes.buffer);
}

export function serializeProject(project: Project, buffers: Map<string, AudioBuffer>): string {
  const referenced = referencedBufferIds(project);
  const serializedBuffers: Record<string, { sampleRate: number; length: number; numberOfChannels: number; channels: string[] }> = {};
  for (const id of referenced) {
    const buffer = buffers.get(id);
    if (!buffer) {
      continue;
    }
    serializedBuffers[id] = {
      sampleRate: buffer.sampleRate,
      length: buffer.length,
      numberOfChannels: buffer.numberOfChannels,
      channels: Array.from({ length: buffer.numberOfChannels }, (_, channel) =>
        float32ToBase64(buffer.getChannelData(channel)),
      ),
    };
  }
  return JSON.stringify(
    {
      format: 'nova-studio-project',
      version: 1,
      exportedAt: Date.now(),
      project,
      buffers: serializedBuffers,
    },
    null,
    2,
  );
}

export function deserializeProject(
  text: string,
  ctx: BaseAudioContext,
): { project: Project; buffers: Map<string, AudioBuffer> } {
  const parsed = JSON.parse(text) as {
    format?: string;
    version?: number;
    project?: Project;
    buffers?: Record<
      string,
      { sampleRate: number; length: number; numberOfChannels: number; channels: string[] }
    >;
  };
  if (parsed.format !== 'nova-studio-project' || !parsed.project) {
    throw new Error('This is not a valid NOVA Studio project file.');
  }
  const buffers = new Map<string, AudioBuffer>();
  for (const [id, snapshot] of Object.entries(parsed.buffers ?? {})) {
    const buffer = ctx.createBuffer(snapshot.numberOfChannels, snapshot.length, snapshot.sampleRate);
    snapshot.channels.forEach((channel, index) => {
      if (index < buffer.numberOfChannels) {
        buffer.copyToChannel(base64ToFloat32(channel), index);
      }
    });
    buffers.set(id, buffer);
  }
  return { project: parsed.project, buffers };
}
