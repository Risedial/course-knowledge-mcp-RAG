/**
 * app.js — Course RAG Content Management Dashboard
 *
 * Responsibilities:
 * - Initialize Supabase client (anon key, read + delete via RLS)
 * - Fetch and render source_files table
 * - Delete file via delete_file_cascade RPC with confirmation
 * - Upload instructions + drag-and-drop file info display
 * - Chunk browser: click filename → fetch and display chunks
 * - Toast notifications
 */

/* ============================================================
   Supabase client (lazy init after CONFIG is loaded)
   ============================================================ */

let _db = null;

function getDb() {
  if (!_db) {
    if (!CONFIG || !CONFIG.supabaseUrl || CONFIG.supabaseUrl === 'YOUR_SUPABASE_URL') {
      throw new Error(
        'Supabase is not configured. Edit frontend/config.js and set supabaseUrl and supabaseAnonKey.'
      );
    }
    _db = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
  }
  return _db;
}

/* ============================================================
   Toast
   ============================================================ */

let _toastTimer = null;

function showToast(message, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.toggle('toast-error', isError);
  toast.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

/* ============================================================
   File list
   ============================================================ */

async function loadFiles() {
  const tbody = document.getElementById('file-tbody');
  const countEl = document.getElementById('file-count');
  setTableLoading(tbody, 'Loading files\u2026');

  let files;
  try {
    const db = getDb();
    const { data, error } = await db
      .from('source_files')
      .select('id, filename, module, file_size, chunk_count, created_at')
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    files = data || [];
  } catch (err) {
    setTableError(tbody, err.message);
    countEl.textContent = '—';
    return;
  }

  countEl.textContent = files.length;

  if (files.length === 0) {
    setTableEmpty(tbody, 'No files ingested yet. Use the pipeline to add course content.');
    return;
  }

  tbody.innerHTML = files.map(f => `
    <tr data-file-id="${esc(f.id)}" data-filename="${esc(f.filename)}">
      <td class="filename">
        <a href="#" class="file-link" data-file-id="${esc(f.id)}" data-filename="${esc(f.filename)}">
          ${esc(f.filename)}
        </a>
      </td>
      <td class="module">${f.module ? esc(f.module) : '<span style="color:#bbb">—</span>'}</td>
      <td class="chunk-count">${f.chunk_count ?? 0}</td>
      <td class="file-size">${formatBytes(f.file_size)}</td>
      <td class="date">${formatDate(f.created_at)}</td>
      <td class="actions">
        <button class="btn btn-danger delete-btn"
                data-file-id="${esc(f.id)}"
                data-filename="${esc(f.filename)}">
          Delete
        </button>
      </td>
    </tr>
  `).join('');

  // Wire delete buttons
  tbody.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', onDeleteClick);
  });

  // Wire filename links (chunk browser)
  tbody.querySelectorAll('.file-link').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      openChunkBrowser(link.dataset.fileId, link.dataset.filename);
    });
  });
}

function setTableLoading(tbody, msg) {
  tbody.innerHTML = `<tr><td colspan="6"><div class="state-msg loading">${esc(msg)}</div></td></tr>`;
}

function setTableEmpty(tbody, msg) {
  tbody.innerHTML = `<tr><td colspan="6"><div class="state-msg empty">${esc(msg)}</div></td></tr>`;
}

function setTableError(tbody, msg) {
  tbody.innerHTML = `<tr><td colspan="6"><div class="state-msg error">Error: ${esc(msg)}</div></td></tr>`;
}

/* ============================================================
   Delete file
   ============================================================ */

async function onDeleteClick(e) {
  const btn = e.currentTarget;
  const fileId = btn.dataset.fileId;
  const filename = btn.dataset.filename;

  if (!confirm(`Delete "${filename}" and all its chunks?\n\nThis cannot be undone.`)) return;

  btn.disabled = true;
  btn.textContent = 'Deleting\u2026';

  try {
    const db = getDb();
    const { error } = await db.rpc('delete_file_cascade', { file_id: fileId });
    if (error) throw new Error(error.message);

    showToast(`Deleted: ${filename}`);
    // Close chunk panel if showing this file
    const chunkPanel = document.getElementById('chunk-panel');
    if (chunkPanel.dataset.fileId === fileId) {
      closeChunkBrowser();
    }
    await loadFiles();
  } catch (err) {
    showToast(`Delete failed: ${err.message}`, true);
    btn.disabled = false;
    btn.textContent = 'Delete';
  }
}

/* ============================================================
   Chunk browser (post-MVP)
   ============================================================ */

async function openChunkBrowser(fileId, filename) {
  const panel = document.getElementById('chunk-panel');
  const container = document.getElementById('chunk-list-container');
  const nameEl = document.getElementById('chunk-file-name');

  panel.dataset.fileId = fileId;
  nameEl.textContent = filename;
  panel.classList.add('visible');
  container.innerHTML = '<div class="state-msg loading">Loading chunks\u2026</div>';

  // Scroll to chunk panel
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });

  try {
    const db = getDb();
    const { data, error } = await db
      .from('chunks')
      .select('id, chunk_index, heading, token_count, contextual_content')
      .eq('source_file_id', fileId)
      .order('chunk_index', { ascending: true });

    if (error) throw new Error(error.message);

    const chunks = data || [];

    if (chunks.length === 0) {
      container.innerHTML = '<div class="state-msg empty">No chunks found for this file.</div>';
      return;
    }

    container.innerHTML = `
      <div class="chunk-list">
        ${chunks.map(c => `
          <div class="chunk-item">
            <div class="chunk-item-header">
              <span class="chunk-item-heading">${c.heading ? esc(c.heading) : `Chunk ${c.chunk_index + 1}`}</span>
              <span class="chunk-item-meta">#${c.chunk_index + 1} &nbsp;·&nbsp; ${c.token_count ?? '?'} tokens</span>
            </div>
            <div class="chunk-item-preview">${esc(truncate(c.contextual_content, 300))}</div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="state-msg error">Error: ${esc(err.message)}</div>`;
  }
}

function closeChunkBrowser() {
  const panel = document.getElementById('chunk-panel');
  panel.classList.remove('visible');
  panel.dataset.fileId = '';
}

/* ============================================================
   Drop zone — file info display
   ============================================================ */

function initDropZone() {
  const zone = document.getElementById('drop-zone');
  const info = document.getElementById('drop-info');

  zone.addEventListener('dragover', e => {
    e.preventDefault();
    zone.classList.add('drag-over');
  });

  zone.addEventListener('dragleave', () => {
    zone.classList.remove('drag-over');
  });

  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (!file) return;

    if (!file.name.endsWith('.md')) {
      info.textContent = `"${file.name}" is not a markdown file (.md)`;
      info.style.color = '#d00';
      return;
    }

    info.style.color = '';
    info.textContent = `${file.name}  ·  ${formatBytes(file.size)}  ·  Drop path: use the CLI pipeline to ingest`;
  });
}

/* ============================================================
   Utilities
   ============================================================ */

function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatBytes(bytes) {
  if (bytes == null || bytes === 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function truncate(str, maxLen) {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen) + '\u2026';
}

/* ============================================================
   Ingest via SSE stream (POST → ReadableStream)
   ============================================================ */

async function runIngest(force) {
  const btn   = document.getElementById('ingest-btn');
  const logEl = document.getElementById('ingest-log');

  logEl.textContent = '';
  logEl.hidden = false;
  btn.disabled = true;
  btn.textContent = 'Running\u2026';

  const appendLog = (line) => {
    logEl.textContent += line + '\n';
    logEl.scrollTop = logEl.scrollHeight;
  };

  const url = force ? '/api/ingest?force=true' : '/api/ingest';
  let exitCode = null;

  try {
    const response = await fetch(url, { method: 'POST' });
    if (!response.ok) throw new Error(`Server returned ${response.status}`);

    const reader  = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // SSE events are separated by \n\n
      const events = buffer.split('\n\n');
      buffer = events.pop(); // keep incomplete trailing chunk

      for (const event of events) {
        const line = event.replace(/^data: /, '').trim();
        if (!line) continue;

        const doneMatch = line.match(/^\[DONE:(\d+)\]$/);
        if (doneMatch) {
          exitCode = parseInt(doneMatch[1], 10);
          break;
        }

        appendLog(line);
      }

      if (exitCode !== null) break;
    }
  } catch (err) {
    appendLog(`[client error] ${err.message}`);
    exitCode = 1;
  }

  btn.disabled = false;
  btn.textContent = 'Run Ingest';

  if (exitCode === 0) {
    showToast('Ingest complete!');
    await loadFiles();
  } else {
    showToast(`Ingest failed (exit ${exitCode})`, true);
  }
}

/* ============================================================
   Init
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('refresh-btn').addEventListener('click', loadFiles);
  document.getElementById('close-chunks-btn').addEventListener('click', closeChunkBrowser);

  document.getElementById('ingest-btn').addEventListener('click', () => {
    runIngest(document.getElementById('force-check').checked);
  });

  initDropZone();
  loadFiles();
});
