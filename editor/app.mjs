import * as pdfjsLib from './vendor/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).toString();

const STORAGE_KEY_PREFIX = 'pdf-annotator:queue:';

const rawLocale = String(
  (typeof orca !== 'undefined' && orca.locale) || navigator.language || 'en'
).toLowerCase();
const IS_ZH = rawLocale.startsWith('zh');

const STRINGS = IS_ZH
  ? {
      prevPage: '上一页',
      nextPage: '下一页',
      currentPage: '当前页',
      zoomOut: '缩小',
      zoomIn: '放大',
      fitWidth: '适应宽度',
      loadingPdf: '正在加载 PDF...',
      parsingPdf: '正在解析 PDF...',
      renderingPages: (n) => `共 ${n} 页，正在渲染...`,
      readyStatus: (n) => `共 ${n} 页 · 划选文字即可添加批注`,
      loadFailed: (m) => `PDF 加载失败: ${m}`,
      popoverPlaceholder: '输入修改意见/批注（可留空直接 Quote，Enter 加入队列，Shift+Enter 换行）...',
      cancel: '取消',
      addToQueue: '+ 加入批注队列',
      queueTitle: '批注队列',
      clear: '清空',
      clearTitle: '清空全部批注',
      queueHint: '在左侧 PDF 划选文字即可弹出 Quote 批注框，攒齐后一键发送给当前 Agent。',
      globalInstructionLabel: '统一前置说明（可选）',
      globalInstructionPlaceholder: '例如：请根据以下 PDF 批注逐条修改对应 .tex 源码，并汇总改动点：',
      globalInstructionDefault: '请根据以下 PDF 批注逐条检查并修改对应源码，完成后给出修改摘要：',
      emptyState: '暂无批注。<br />在左侧 PDF 页面上拖动鼠标划选文字即可添加。',
      jumpToHighlight: '点击跳转到对应页并定位高亮',
      removeAnnotation: '移除这条批注',
      commentPlaceholder: '补充修改意见（可选）...',
      pinTitle: (idx, comment) => (comment ? `批注 #${idx}: ${comment}` : `批注 #${idx}`),
      targetAgent: '目标 Agent',
      refreshing: '正在刷新...',
      refreshAgentsTitle: '刷新当前工作区 Agent 列表',
      noActiveAgents: '当前工作区暂无活跃 Agent（可点击复制全部）',
      fetchAgentsFailed: '获取 Agent 失败（可点击复制全部）',
      copyAll: '复制全部',
      copyAllTitle: '复制全部批注 Markdown',
      sendAll: '一键发送给 Agent',
      sendAllTitle: '将全部批注一键发送给选中的 Agent',
      copiedFeedback: (n) => `已复制 ${n} 条批注到剪贴板！`,
      copyFallbackErr: '剪贴板写入受限，请直接点击「一键发送给 Agent」。',
      selectAgentFirst: '请先在下拉框选择一个目标 Agent（或点 ↻ 刷新）。',
      sentOk: (n, agent, kind) => `已将 ${n} 条批注发送到 ${agent} (${kind})！`,
      sendFailed: (m) => `发送失败：${m}`,
      sendError: (m) => `发送异常：${m}`,
      unknownErr: '未知错误',
      mdHeading: (idx, page) => `### 批注 ${idx}（第 ${page} 页）`,
      mdCommentPrefix: '- **批注意见**：',
    }
  : {
      prevPage: 'Previous page',
      nextPage: 'Next page',
      currentPage: 'Current page',
      zoomOut: 'Zoom out',
      zoomIn: 'Zoom in',
      fitWidth: 'Fit Width',
      loadingPdf: 'Loading PDF...',
      parsingPdf: 'Parsing PDF...',
      renderingPages: (n) => `${n} pages · rendering...`,
      readyStatus: (n) => `${n} pages · Select text to quote & annotate`,
      loadFailed: (m) => `Failed to load PDF: ${m}`,
      popoverPlaceholder: 'Add a note or instruction (optional, Enter to queue, Shift+Enter for newline)...',
      cancel: 'Cancel',
      addToQueue: '+ Add to Queue',
      queueTitle: 'Annotations',
      clear: 'Clear',
      clearTitle: 'Clear all annotations',
      queueHint: 'Select text on the PDF to quote & queue notes, then send all at once.',
      globalInstructionLabel: 'Shared Instruction (optional)',
      globalInstructionPlaceholder: 'e.g. Please address each PDF annotation in the source files and summarize the changes:',
      globalInstructionDefault: 'Please review the following PDF annotations, update the corresponding source files, and summarize your changes:',
      emptyState: 'No annotations yet.<br />Drag to select text on any PDF page to add one.',
      jumpToHighlight: 'Jump to highlight on page',
      removeAnnotation: 'Remove annotation',
      commentPlaceholder: 'Add comment (optional)...',
      pinTitle: (idx, comment) => (comment ? `Annotation #${idx}: ${comment}` : `Annotation #${idx}`),
      targetAgent: 'Target Agent',
      refreshing: 'Refreshing...',
      refreshAgentsTitle: 'Refresh active workspace agents',
      noActiveAgents: 'No active agents found (use Copy All)',
      fetchAgentsFailed: 'Failed to list agents (use Copy All)',
      copyAll: 'Copy All',
      copyAllTitle: 'Copy all annotations as Markdown',
      sendAll: 'Send to Agent',
      sendAllTitle: 'Send all queued annotations to selected agent',
      copiedFeedback: (n) => `Copied ${n} annotation(s) to clipboard!`,
      copyFallbackErr: 'Clipboard unavailable — use Send to Agent instead.',
      selectAgentFirst: 'Select a target agent first (or click ↻ to refresh).',
      sentOk: (n, agent, kind) => `Sent ${n} annotation(s) to ${agent} (${kind})!`,
      sendFailed: (m) => `Send failed: ${m}`,
      sendError: (m) => `Send error: ${m}`,
      unknownErr: 'Unknown error',
      mdHeading: (idx, page) => `### Annotation ${idx} (Page ${page})`,
      mdCommentPrefix: '- **Comment**: ',
    };

const els = {
  btnPrev: document.getElementById('btn-prev'),
  btnNext: document.getElementById('btn-next'),
  pageInput: document.getElementById('page-input'),
  pageTotal: document.getElementById('page-total'),
  btnZoomOut: document.getElementById('btn-zoom-out'),
  btnZoomIn: document.getElementById('btn-zoom-in'),
  btnFit: document.getElementById('btn-fit'),
  zoomLabel: document.getElementById('zoom-label'),
  viewerStatus: document.getElementById('viewer-status'),
  viewerScroll: document.getElementById('viewer-scroll'),
  pagesContainer: document.getElementById('pages-container'),
  popover: document.getElementById('selection-popover'),
  popoverPageBadge: document.getElementById('popover-page-badge'),
  popoverQuotePreview: document.getElementById('popover-quote-preview'),
  popoverComment: document.getElementById('popover-comment'),
  btnPopoverCancel: document.getElementById('btn-popover-cancel'),
  btnPopoverAdd: document.getElementById('btn-popover-add'),
  queueTitleText: document.getElementById('queue-title-text'),
  queueCount: document.getElementById('queue-count'),
  queueHint: document.getElementById('queue-hint'),
  btnClearQueue: document.getElementById('btn-clear-queue'),
  globalInstructionLabel: document.getElementById('global-instruction-label'),
  globalInstruction: document.getElementById('global-instruction'),
  queueList: document.getElementById('queue-list'),
  agentSelectLabel: document.getElementById('agent-select-label'),
  agentSelect: document.getElementById('agent-select'),
  btnRefreshAgents: document.getElementById('btn-refresh-agents'),
  btnCopyAll: document.getElementById('btn-copy-all'),
  btnSendAll: document.getElementById('btn-send-all'),
  sendFeedback: document.getElementById('send-feedback'),
};

function applyLocale() {
  document.documentElement.lang = IS_ZH ? 'zh-CN' : 'en';
  els.btnPrev.title = STRINGS.prevPage;
  els.btnNext.title = STRINGS.nextPage;
  els.pageInput.setAttribute('aria-label', STRINGS.currentPage);
  els.btnZoomOut.title = STRINGS.zoomOut;
  els.btnZoomIn.title = STRINGS.zoomIn;
  els.btnFit.textContent = STRINGS.fitWidth;
  els.btnFit.title = STRINGS.fitWidth;
  els.viewerStatus.textContent = STRINGS.loadingPdf;
  els.popoverComment.placeholder = STRINGS.popoverPlaceholder;
  els.btnPopoverCancel.textContent = STRINGS.cancel;
  els.btnPopoverAdd.textContent = STRINGS.addToQueue;
  els.queueTitleText.textContent = STRINGS.queueTitle;
  els.btnClearQueue.textContent = STRINGS.clear;
  els.btnClearQueue.title = STRINGS.clearTitle;
  els.queueHint.textContent = STRINGS.queueHint;
  els.globalInstructionLabel.textContent = STRINGS.globalInstructionLabel;
  els.globalInstruction.placeholder = STRINGS.globalInstructionPlaceholder;
  if (!els.globalInstruction.value.trim()) {
    els.globalInstruction.value = STRINGS.globalInstructionDefault;
  }
  els.agentSelectLabel.textContent = STRINGS.targetAgent;
  els.btnRefreshAgents.title = STRINGS.refreshAgentsTitle;
  els.btnCopyAll.textContent = STRINGS.copyAll;
  els.btnCopyAll.title = STRINGS.copyAllTitle;
  els.btnSendAll.textContent = STRINGS.sendAll;
  els.btnSendAll.title = STRINGS.sendAllTitle;
}

applyLocale();

let pdfDoc = null;
let currentScale = 1.2;
let renderSeq = 0;
let docStorageKey = STORAGE_KEY_PREFIX + 'default';
let annotations = [];
let pendingSelection = null;
let cachedAgents = [];

function showFeedback(text, kind = 'ok') {
  els.sendFeedback.textContent = text;
  els.sendFeedback.className = `send-feedback ${kind}`;
  setTimeout(() => {
    els.sendFeedback.classList.add('hidden');
  }, 5000);
}

function hashBytes(buf) {
  const bytes = new Uint8Array(buf);
  let h = 2166136261;
  const step = Math.max(1, Math.floor(bytes.length / 4096));
  for (let i = 0; i < bytes.length; i += step) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return `${bytes.length}-${(h >>> 0).toString(16)}`;
}

async function saveQueue() {
  try {
    await orca.storage.set(docStorageKey, {
      annotations,
      instruction: els.globalInstruction.value,
    });
  } catch {
    // ignore storage errors
  }
}

async function loadQueue() {
  try {
    const saved = await orca.storage.get(docStorageKey);
    if (saved && Array.isArray(saved.annotations)) {
      annotations = saved.annotations;
      if (typeof saved.instruction === 'string' && saved.instruction.length > 0) {
        els.globalInstruction.value = saved.instruction;
      }
    } else {
      annotations = [];
    }
  } catch {
    annotations = [];
  }
  renderQueue();
}

function renderQueue() {
  els.queueCount.textContent = String(annotations.length);
  els.btnSendAll.disabled = annotations.length === 0;
  els.btnCopyAll.disabled = annotations.length === 0;
  els.btnClearQueue.disabled = annotations.length === 0;

  if (annotations.length === 0) {
    els.queueList.innerHTML = `<div class="empty-state">${STRINGS.emptyState}</div>`;
    return;
  }

  els.queueList.innerHTML = '';
  annotations.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'annotation-card';
    card.dataset.id = item.id;

    const top = document.createElement('div');
    top.className = 'card-top';

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    meta.title = STRINGS.jumpToHighlight;
    meta.innerHTML = `<span class="card-index">#${idx + 1}</span><span class="badge">P${item.page}</span>`;
    meta.addEventListener('click', () => focusAnnotation(item.id, item.page));

    const del = document.createElement('button');
    del.className = 'card-delete';
    del.title = STRINGS.removeAnnotation;
    del.textContent = '×';
    del.addEventListener('click', () => {
      annotations.splice(idx, 1);
      renderQueue();
      renderAllHighlights();
      saveQueue();
    });

    top.append(meta, del);

    const quote = document.createElement('blockquote');
    quote.className = 'card-quote';
    quote.textContent = item.quote;
    quote.title = STRINGS.jumpToHighlight;
    quote.addEventListener('click', () => focusAnnotation(item.id, item.page));

    const commentInput = document.createElement('textarea');
    commentInput.className = 'card-comment-input';
    commentInput.rows = 2;
    commentInput.placeholder = STRINGS.commentPlaceholder;
    commentInput.value = item.comment || '';
    commentInput.addEventListener('input', () => {
      item.comment = commentInput.value;
      saveQueue();
    });

    card.append(top, quote, commentInput);
    els.queueList.append(card);
  });
}

function formatBatchMarkdown() {
  const header = els.globalInstruction.value.trim();
  const blocks = annotations.map((item, idx) => {
    const quoteLines = item.quote
      .split(/\r?\n/)
      .map((line) => `> ${line}`)
      .join('\n');
    const commentLine = item.comment && item.comment.trim()
      ? `\n${STRINGS.mdCommentPrefix}${item.comment.trim()}`
      : '';
    return `${STRINGS.mdHeading(idx + 1, item.page)}\n${quoteLines}${commentLine}`;
  });
  return [header, ...blocks].filter(Boolean).join('\n\n');
}

function scrollToPage(pageNum) {
  const target = els.pagesContainer.querySelector(`.pdf-page[data-page="${pageNum}"]`);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    els.pageInput.value = String(pageNum);
  }
}

function focusAnnotation(id, pageNum) {
  els.pagesContainer.querySelectorAll('.pdf-highlight-rect.active, .pdf-highlight-pin.active').forEach((el) => {
    el.classList.remove('active');
  });
  els.queueList.querySelectorAll('.annotation-card.active').forEach((el) => {
    el.classList.remove('active');
  });

  const rects = els.pagesContainer.querySelectorAll(`[data-ann-id="${id}"]`);
  if (rects.length > 0) {
    rects.forEach((el) => el.classList.add('active'));
    rects[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    els.pageInput.value = String(pageNum);
    setTimeout(() => {
      rects.forEach((el) => el.classList.remove('active'));
    }, 1800);
  } else {
    scrollToPage(pageNum);
  }

  const card = els.queueList.querySelector(`.annotation-card[data-id="${id}"]`);
  if (card) {
    card.classList.add('active');
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setTimeout(() => card.classList.remove('active'), 1800);
  }
}

function renderHighlightsForPage(pageEl) {
  const layer = pageEl.querySelector('.highlight-layer');
  if (!layer) return;
  layer.innerHTML = '';
  const pageNum = Number(pageEl.dataset.page || '0');

  annotations.forEach((item, idx) => {
    if (item.page !== pageNum || !Array.isArray(item.rects) || item.rects.length === 0) return;

    item.rects.forEach((r) => {
      const box = document.createElement('div');
      box.className = 'pdf-highlight-rect';
      box.dataset.annId = item.id;
      box.style.left = `${(r.x * 100).toFixed(4)}%`;
      box.style.top = `${(r.y * 100).toFixed(4)}%`;
      box.style.width = `${(r.w * 100).toFixed(4)}%`;
      box.style.height = `${(r.h * 100).toFixed(4)}%`;
      layer.append(box);
    });

    const first = item.rects[0];
    const pin = document.createElement('div');
    pin.className = 'pdf-highlight-pin';
    pin.dataset.annId = item.id;
    pin.textContent = `#${idx + 1}`;
    pin.title = STRINGS.pinTitle(idx + 1, item.comment);
    pin.style.left = `${Math.max(0.03, first.x) * 100}%`;
    pin.style.top = `${first.y * 100}%`;
    pin.addEventListener('click', (ev) => {
      ev.stopPropagation();
      focusAnnotation(item.id, item.page);
    });
    layer.append(pin);
  });
}

function renderAllHighlights() {
  els.pagesContainer.querySelectorAll('.pdf-page').forEach((pageEl) => {
    renderHighlightsForPage(pageEl);
  });
}

function hidePopover() {
  pendingSelection = null;
  els.popover.classList.add('hidden');
  els.popoverComment.value = '';
}

function showPopover(pageNum, quoteText, rect, normalizedRects) {
  pendingSelection = { page: pageNum, quote: quoteText, rects: normalizedRects };
  els.popoverPageBadge.textContent = `P${pageNum}`;
  els.popoverQuotePreview.textContent = quoteText;
  els.popoverComment.value = '';
  els.popover.classList.remove('hidden');

  const popW = 340;
  const popH = 155;
  let left = rect.left + rect.width / 2 - popW / 2;
  let top = rect.top - popH - 10;
  if (top < 10) top = rect.bottom + 10;
  left = Math.max(12, Math.min(left, window.innerWidth - popW - 12));
  top = Math.max(12, Math.min(top, window.innerHeight - popH - 12));

  els.popover.style.left = `${left}px`;
  els.popover.style.top = `${top}px`;
  setTimeout(() => els.popoverComment.focus(), 10);
}

function addPendingAnnotation() {
  if (!pendingSelection) return;
  annotations.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    page: pendingSelection.page,
    quote: pendingSelection.quote,
    comment: els.popoverComment.value.trim(),
    rects: pendingSelection.rects || [],
  });
  hidePopover();
  window.getSelection()?.removeAllRanges();
  renderQueue();
  renderAllHighlights();
  saveQueue();
  els.queueList.scrollTop = els.queueList.scrollHeight;
}

async function renderAllPages() {
  if (!pdfDoc) return;
  const seq = ++renderSeq;
  els.zoomLabel.textContent = `${Math.round(currentScale * 100)}%`;
  els.pagesContainer.innerHTML = '';
  els.viewerStatus.textContent = STRINGS.renderingPages(pdfDoc.numPages);

  const dpr = window.devicePixelRatio || 1;
  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    if (seq !== renderSeq) return;
    const page = await pdfDoc.getPage(pageNum);
    if (seq !== renderSeq) return;

    const viewport = page.getViewport({ scale: currentScale });
    const pageWrap = document.createElement('div');
    pageWrap.className = 'pdf-page';
    pageWrap.dataset.page = String(pageNum);
    pageWrap.style.width = `${viewport.width}px`;
    pageWrap.style.height = `${viewport.height}px`;
    pageWrap.style.setProperty('--scale-factor', String(currentScale));

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;

    const highlightLayer = document.createElement('div');
    highlightLayer.className = 'highlight-layer';

    const textLayerDiv = document.createElement('div');
    textLayerDiv.className = 'textLayer';

    const tag = document.createElement('div');
    tag.className = 'page-num-tag';
    tag.textContent = `P${pageNum}`;

    pageWrap.append(canvas, highlightLayer, textLayerDiv, tag);
    els.pagesContainer.append(pageWrap);
    renderHighlightsForPage(pageWrap);

    const ctx = canvas.getContext('2d');
    const transform = dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined;
    await page.render({ canvasContext: ctx, viewport, transform }).promise;

    if (seq !== renderSeq) return;
    try {
      const textContent = await page.getTextContent();
      const textLayer = new pdfjsLib.TextLayer({
        textContentSource: textContent,
        container: textLayerDiv,
        viewport,
      });
      await textLayer.render();
    } catch (err) {
      console.warn('TextLayer render warning:', err);
    }
  }

  if (seq === renderSeq) {
    els.viewerStatus.textContent = STRINGS.readyStatus(pdfDoc.numPages);
  }
}

async function loadPdfBytes(arrayBuffer) {
  try {
    els.viewerStatus.textContent = STRINGS.parsingPdf;
    docStorageKey = STORAGE_KEY_PREFIX + hashBytes(arrayBuffer);
    const data = new Uint8Array(arrayBuffer.slice(0));
    const loadingTask = pdfjsLib.getDocument({ data, isEvalSupported: false });
    pdfDoc = await loadingTask.promise;
    els.pageTotal.textContent = String(pdfDoc.numPages);
    els.pageInput.max = String(pdfDoc.numPages);
    els.pageInput.value = '1';
    // Auto fit width on initial open
    const firstPage = await pdfDoc.getPage(1);
    const baseVp = firstPage.getViewport({ scale: 1 });
    const availW = Math.max(360, els.viewerScroll.clientWidth - 48);
    currentScale = Math.max(0.6, Math.min(2.2, +(availW / baseVp.width).toFixed(2)));
    await loadQueue();
    await renderAllPages();
  } catch (err) {
    els.viewerStatus.textContent = STRINGS.loadFailed(err?.message || err);
    console.error(err);
  }
}

async function refreshAgents() {
  els.agentSelect.innerHTML = `<option value="">${STRINGS.refreshing}</option>`;
  try {
    const res = await orca.plugin.request('agents.list', {});
    cachedAgents = Array.isArray(res?.agents) ? res.agents : [];
    els.agentSelect.innerHTML = '';

    if (cachedAgents.length === 0) {
      els.agentSelect.innerHTML = `<option value="">${STRINGS.noActiveAgents}</option>`;
      return;
    }

    cachedAgents.forEach((a, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      const kindLabel = a.kind === 'chat' ? 'Chat' : 'CLI';
      const title = a.title ? ` · ${a.title.slice(0, 24)}` : '';
      const ws = a.workspace ? ` [${a.workspace}]` : '';
      opt.textContent = `${a.agent || 'agent'} (${kindLabel})${ws}${title}`;
      els.agentSelect.append(opt);
    });
  } catch (err) {
    els.agentSelect.innerHTML = `<option value="">${STRINGS.fetchAgentsFailed}</option>`;
    console.error(err);
  }
}

// Selection listener
els.viewerScroll.addEventListener('mouseup', (ev) => {
  if (els.popover.contains(ev.target)) return;
  const sel = window.getSelection();
  const text = sel ? sel.toString().trim() : '';
  if (!text || sel.rangeCount === 0) {
    hidePopover();
    return;
  }

  const range = sel.getRangeAt(0);
  const startEl =
    range.startContainer.nodeType === Node.ELEMENT_NODE
      ? range.startContainer
      : range.startContainer.parentElement;
  const pageEl = startEl?.closest?.('.pdf-page');
  if (!pageEl) return;

  const pageNum = Number(pageEl.dataset.page || '1');
  const rect = range.getBoundingClientRect();
  const pageRect = pageEl.getBoundingClientRect();
  const normalizedRects = [];
  if (pageRect.width > 0 && pageRect.height > 0) {
    for (const r of Array.from(range.getClientRects())) {
      if (r.width < 2 || r.height < 2) continue;
      // Keep rects overlapping this page
      if (r.bottom < pageRect.top || r.top > pageRect.bottom) continue;
      const x = Math.max(0, Math.min(1, (r.left - pageRect.left) / pageRect.width));
      const y = Math.max(0, Math.min(1, (r.top - pageRect.top) / pageRect.height));
      const w = Math.max(0, Math.min(1 - x, r.width / pageRect.width));
      const h = Math.max(0, Math.min(1 - y, r.height / pageRect.height));
      if (w > 0.002 && h > 0.002) {
        normalizedRects.push({ x, y, w, h });
      }
    }
  }
  showPopover(pageNum, text, rect, normalizedRects);
});

document.addEventListener('mousedown', (ev) => {
  if (!els.popover.classList.contains('hidden') && !els.popover.contains(ev.target)) {
    if (!els.viewerScroll.contains(ev.target)) {
      hidePopover();
    }
  }
});

els.popoverComment.addEventListener('keydown', (ev) => {
  if (ev.isComposing || ev.keyCode === 229) return;
  if (ev.key === 'Enter' && !ev.shiftKey) {
    ev.preventDefault();
    addPendingAnnotation();
  } else if (ev.key === 'Escape') {
    ev.preventDefault();
    hidePopover();
  }
});

els.btnPopoverAdd.addEventListener('click', addPendingAnnotation);
els.btnPopoverCancel.addEventListener('click', hidePopover);

els.btnPrev.addEventListener('click', () => {
  const cur = Math.max(1, Number(els.pageInput.value) - 1);
  scrollToPage(cur);
});

els.btnNext.addEventListener('click', () => {
  if (!pdfDoc) return;
  const cur = Math.min(pdfDoc.numPages, Number(els.pageInput.value) + 1);
  scrollToPage(cur);
});

els.pageInput.addEventListener('change', () => {
  if (!pdfDoc) return;
  const n = Math.max(1, Math.min(pdfDoc.numPages, Number(els.pageInput.value) || 1));
  scrollToPage(n);
});

els.btnZoomOut.addEventListener('click', () => {
  currentScale = Math.max(0.5, +(currentScale - 0.15).toFixed(2));
  renderAllPages();
});

els.btnZoomIn.addEventListener('click', () => {
  currentScale = Math.min(3.0, +(currentScale + 0.15).toFixed(2));
  renderAllPages();
});

els.btnFit.addEventListener('click', async () => {
  if (!pdfDoc) return;
  const page = await pdfDoc.getPage(1);
  const baseViewport = page.getViewport({ scale: 1 });
  const availW = Math.max(320, els.viewerScroll.clientWidth - 48);
  currentScale = +(availW / baseViewport.width).toFixed(2);
  renderAllPages();
});

els.globalInstruction.addEventListener('input', saveQueue);

els.btnClearQueue.addEventListener('click', () => {
  annotations = [];
  renderQueue();
  renderAllHighlights();
  saveQueue();
});

els.btnRefreshAgents.addEventListener('click', refreshAgents);

els.btnCopyAll.addEventListener('click', async () => {
  if (annotations.length === 0) return;
  const md = formatBatchMarkdown();
  try {
    await navigator.clipboard.writeText(md);
    showFeedback(STRINGS.copiedFeedback(annotations.length), 'ok');
  } catch {
    showFeedback(STRINGS.copyFallbackErr, 'err');
  }
});

els.btnSendAll.addEventListener('click', async () => {
  if (annotations.length === 0) return;
  const idx = Number(els.agentSelect.value);
  const target = cachedAgents[idx];
  if (!target) {
    showFeedback(STRINGS.selectAgentFirst, 'err');
    return;
  }

  const text = formatBatchMarkdown();
  els.btnSendAll.disabled = true;
  try {
    const res = await orca.plugin.request('annotations.send', {
      target,
      text,
      count: annotations.length,
    });
    if (res?.ok) {
      showFeedback(STRINGS.sentOk(annotations.length, target.agent, target.kind), 'ok');
    } else {
      showFeedback(STRINGS.sendFailed(res?.error || STRINGS.unknownErr), 'err');
    }
  } catch (err) {
    showFeedback(STRINGS.sendError(err?.message || err), 'err');
  } finally {
    els.btnSendAll.disabled = annotations.length === 0;
  }
});

// Sync scroll page indicator
els.viewerScroll.addEventListener('scroll', () => {
  const pages = els.pagesContainer.querySelectorAll('.pdf-page');
  const scrollTop = els.viewerScroll.scrollTop + 60;
  for (const p of pages) {
    if (p.offsetTop + p.offsetHeight >= scrollTop) {
      els.pageInput.value = p.dataset.page;
      break;
    }
  }
});

// Boot with Orca document + theme
orca.on('theme', ({ colorScheme }) => {
  document.documentElement.classList.toggle('light', colorScheme === 'light');
  document.documentElement.classList.toggle('dark', colorScheme === 'dark');
});

orca.document.onDidChange((doc) => {
  if (doc?.content?.kind === 'bytes') {
    loadPdfBytes(doc.content.bytes);
  }
});

refreshAgents();
