/* =========================================================================
   NRCP Purchase Request (Appendix 60) System
   Single-file HTML/CSS/JS application. Data persists in localStorage.
   ========================================================================= */
const STORAGE_KEY = 'nrcp_pr_records_v1';
const FUND_CLUSTER_KEY = 'nrcp_fund_clusters_v1';
const PESO = n => '₱' + (Number(n)||0).toLocaleString('en-PH', {minimumFractionDigits:2, maximumFractionDigits:2});

// Attachments (quotations, canvass sheets, specs, photos, etc.) are kept in
// IndexedDB rather than localStorage: localStorage is capped around 5-10MB
// total and shared with every PR record, while IndexedDB can comfortably
// hold much larger files without risking the rest of the app's data.
const ATTACH_DB_NAME = 'nrcp_pr_attachments_db';
const ATTACH_STORE = 'attachments';
const MAX_ATTACHMENT_MB = 20;

// NRCP divisions and their sections
const OFFICE_SECTIONS = {
  'RIDD': ['IDS', 'Library', 'MIS'],
  'RDMD': ['REMS', 'TCDS'],
  'OED':  ['OP'],
  'FAD':  ['Finance', 'HR', 'Records', 'SMS'],
};

const DEFAULT_FUND_CLUSTERS = [
  '01 - Regular Agency Fund',
  '02 - Foreign Assisted Projects Fund',
  '03 - Special Account - Locally Funded/Domestic Grants Fund',
  '04 - Special Account - Foreign Assisted/Foreign Grants Fund',
  '05 - Internally Generated Funds',
  '06 - Business Related Funds',
  '07 - Trust Receipts',
];

const UNIT_OPTIONS = [
  'pc', 'pcs', 'unit', 'lot', 'set', 'pack', 'box', 'ream',
  'roll', 'bottle', 'can', 'tube', 'pair', 'dozen', 'bundle',
  'sack', 'kg', 'gram', 'liter', 'gallon', 'meter', 'sq.m.',
  'book', 'pad', 'month', 'year', 'service',
];

const App = (function(){

  let items = [];        // current form's line items
  let editingId = null;  // id of record being edited, or null for new
  let qr = null;          // qrcode.js instance
  let records = [];      // all saved PR records
  let charts = {officeChart:null, statusChart:null};
  let fundClusters = []; // user-managed list of fund clusters (persisted)
  let attachments = [];  // current form's attachments: {id, prId, name, type, size, dataUrl, addedAt}
  let attachDB = null;    // cached IndexedDB handle

  /* ---------------- attachments: IndexedDB layer ---------------- */
  function openAttachDB(){
    return new Promise((resolve, reject)=>{
      if(attachDB) return resolve(attachDB);
      if(!window.indexedDB) return reject(new Error('This browser does not support file storage (IndexedDB).'));
      const req = indexedDB.open(ATTACH_DB_NAME, 1);
      req.onupgradeneeded = ()=>{
        const db = req.result;
        if(!db.objectStoreNames.contains(ATTACH_STORE)){
          const store = db.createObjectStore(ATTACH_STORE, {keyPath:'id'});
          store.createIndex('prId', 'prId', {unique:false});
        }
      };
      req.onsuccess = ()=>{ attachDB = req.result; resolve(attachDB); };
      req.onerror = ()=> reject(req.error || new Error('Could not open attachment storage.'));
    });
  }
  function attachStore(mode){
    return openAttachDB().then(db=> db.transaction(ATTACH_STORE, mode).objectStore(ATTACH_STORE));
  }
  function idbGetByPrId(prId){
    return attachStore('readonly').then(store=> new Promise((resolve, reject)=>{
      const req = store.index('prId').getAll(prId);
      req.onsuccess = ()=> resolve(req.result || []);
      req.onerror = ()=> reject(req.error);
    }));
  }
  function idbGetAll(){
    return attachStore('readonly').then(store=> new Promise((resolve, reject)=>{
      const req = store.getAll();
      req.onsuccess = ()=> resolve(req.result || []);
      req.onerror = ()=> reject(req.error);
    }));
  }
  function idbPut(record){
    return attachStore('readwrite').then(store=> new Promise((resolve, reject)=>{
      const req = store.put(record);
      req.onsuccess = ()=> resolve();
      req.onerror = ()=> reject(req.error);
    }));
  }
  function idbDeleteByPrId(prId){
    return idbGetByPrId(prId).then(list=> attachStore('readwrite').then(store=> new Promise((resolve, reject)=>{
      const tx = store.transaction;
      list.forEach(r=> store.delete(r.id));
      tx.oncomplete = ()=> resolve();
      tx.onerror = ()=> reject(tx.error);
    })));
  }
  function idbReplaceAll(list){
    return attachStore('readwrite').then(store=> new Promise((resolve, reject)=>{
      const tx = store.transaction;
      store.clear();
      list.forEach(r=> store.put(r));
      tx.oncomplete = ()=> resolve();
      tx.onerror = ()=> reject(tx.error);
    }));
  }
  // Persists whatever is currently in the in-memory `attachments` array as
  // the full attachment set for prId (replacing anything stored before).
  function syncAttachmentsToDB(prId){
    return idbDeleteByPrId(prId).then(()=>{
      const toStore = attachments.map(a=>({...a, prId}));
      return Promise.all(toStore.map(idbPut));
    });
  }

  function fileToDataURL(file){
    return new Promise((resolve, reject)=>{
      const reader = new FileReader();
      reader.onload = ()=> resolve(reader.result);
      reader.onerror = ()=> reject(reader.error || new Error('File read failed.'));
      reader.readAsDataURL(file);
    });
  }
  function dataURLtoBlob(dataURL){
    const [header, base64] = dataURL.split(',');
    const mime = (header.match(/data:(.*?);base64/)||[])[1] || 'application/octet-stream';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type:mime});
  }

  function addFilesToAttachments(fileList){
    const files = Array.from(fileList || []);
    if(files.length===0) return;
    const limitBytes = MAX_ATTACHMENT_MB * 1024 * 1024;
    const oversized = files.filter(f=>f.size > limitBytes);
    const toRead = files.filter(f=>f.size <= limitBytes);
    if(oversized.length){
      alert(`These file(s) exceed the ${MAX_ATTACHMENT_MB}MB limit and were skipped:\n` + oversized.map(f=>f.name).join('\n'));
    }
    Promise.all(toRead.map(fileToDataURL)).then(dataUrls=>{
      dataUrls.forEach((dataUrl, i)=>{
        const f = toRead[i];
        attachments.push({
          id: 'att_' + Date.now() + '_' + Math.random().toString(36).slice(2,8),
          name: f.name, type: f.type || 'application/octet-stream', size: f.size,
          dataUrl, addedAt: new Date().toISOString()
        });
      });
      renderAttachmentsList();
    }).catch(err=> alert('Could not read one or more files: ' + err.message));
  }

  function handleAttachFileInput(e){
    addFilesToAttachments(e.target.files);
    e.target.value = '';
  }
  function attachDragOver(e){
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    document.getElementById('attachDropzone').classList.add('drag-over');
  }
  function attachDragLeave(){
    document.getElementById('attachDropzone').classList.remove('drag-over');
  }
  function attachDrop(e){
    e.preventDefault();
    document.getElementById('attachDropzone').classList.remove('drag-over');
    addFilesToAttachments(e.dataTransfer.files);
  }
  function removeAttachment(id){
    attachments = attachments.filter(a=>a.id!==id);
    renderAttachmentsList();
  }
  function openAttachment(id){
    const att = attachments.find(a=>a.id===id);
    if(!att) return;
    try{
      const url = URL.createObjectURL(dataURLtoBlob(att.dataUrl));
      window.open(url, '_blank');
      setTimeout(()=>URL.revokeObjectURL(url), 60000);
    }catch(e){ alert('Could not open this file.'); }
  }
  function formatBytes(n){
    if(!n && n!==0) return '';
    if(n < 1024) return n + ' B';
    if(n < 1024*1024) return (n/1024).toFixed(1) + ' KB';
    return (n/(1024*1024)).toFixed(1) + ' MB';
  }
  function attachIcon(type){
    if(type === 'application/pdf') return '📄';
    if(type && type.startsWith('image/')) return '🖼️';
    if(type && (type.includes('word') || type.includes('wordprocessingml'))) return '📝';
    if(type && (type.includes('sheet') || type.includes('excel'))) return '📊';
    return '📎';
  }
  function renderAttachmentsList(){
    const box = document.getElementById('attachList');
    if(!box) return;
    if(attachments.length===0){
      box.innerHTML = '<div class="attach-empty">No files attached yet.</div>';
      return;
    }
    box.innerHTML = attachments.map(a=>`
      <div class="attach-item">
        <span class="attach-icon">${attachIcon(a.type)}</span>
        <span class="attach-name" title="${escAttr(a.name)}">${escHtml(a.name)}</span>
        <span class="attach-size">${formatBytes(a.size)}</span>
        <button type="button" class="btn-ghost" onclick="App.openAttachment('${a.id}')">Open</button>
        <button type="button" class="btn-danger-ghost" onclick="App.removeAttachment('${a.id}')">Remove</button>
      </div>
    `).join('');
  }

  /* ---------------- persistence ---------------- */
  function loadRecords(){
    try{ records = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch(e){ records = []; }
  }
  function persistRecords(){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }

  function loadFundClusters(){
    try{
      const stored = JSON.parse(localStorage.getItem(FUND_CLUSTER_KEY));
      fundClusters = (stored && stored.length) ? stored : [...DEFAULT_FUND_CLUSTERS];
    }catch(e){ fundClusters = [...DEFAULT_FUND_CLUSTERS]; }
  }
  function persistFundClusters(){
    localStorage.setItem(FUND_CLUSTER_KEY, JSON.stringify(fundClusters));
  }

  /* ---------------- dropdown population ---------------- */
  function populateFundClusterSelect(selected){
    const sel = document.getElementById('f_fundCluster');
    const current = selected!==undefined ? selected : sel.value;
    // if we're being asked to select a value that isn't in the list yet
    // (e.g. loading an older record), add it so it isn't silently dropped.
    if(current && current!=='__add__' && !fundClusters.includes(current)){
      fundClusters.push(current);
      persistFundClusters();
    }
    sel.innerHTML = '<option value="">Select fund cluster&hellip;</option>' +
      fundClusters.map(fc=>`<option ${fc===current?'selected':''}>${escHtml(fc)}</option>`).join('') +
      '<option value="__add__">+ Add new fund cluster&hellip;</option>';
    if(current && fundClusters.includes(current)) sel.value = current;
  }

  function handleFundClusterChange(){
    const sel = document.getElementById('f_fundCluster');
    if(sel.value === '__add__'){
      const name = prompt('Enter the new Fund Cluster (e.g. "08 - Special Purpose Fund"):');
      if(name && name.trim()){
        const clean = name.trim();
        if(!fundClusters.includes(clean)){ fundClusters.push(clean); persistFundClusters(); }
        populateFundClusterSelect(clean);
      } else {
        populateFundClusterSelect('');
      }
    }
  }

  function populateOfficeSelect(selected){
    const sel = document.getElementById('f_office');
    const groups = Object.keys(OFFICE_SECTIONS).map(division=>{
      const opts = OFFICE_SECTIONS[division].map(section=>{
        const val = `${division} - ${section}`;
        return `<option value="${escAttr(val)}" ${val===selected?'selected':''}>${escHtml(val)}</option>`;
      }).join('');
      return `<optgroup label="${escAttr(division)}">${opts}</optgroup>`;
    }).join('');
    sel.innerHTML = '<option value="">Select office/section&hellip;</option>' + groups +
      `<option value="__other__" ${selected==='__other__'?'selected':''}>Other (type manually)&hellip;</option>`;
  }

  function handleOfficeChange(){
    const sel = document.getElementById('f_office');
    const otherInput = document.getElementById('f_officeOther');
    if(sel.value === '__other__'){
      otherInput.style.display = 'block';
      otherInput.focus();
    } else {
      otherInput.style.display = 'none';
      otherInput.value = '';
    }
  }

  function currentOfficeValue(){
    const sel = document.getElementById('f_office');
    if(sel.value === '__other__') return document.getElementById('f_officeOther').value.trim();
    return sel.value;
  }

  /* ---------------- init ---------------- */
  function init(){
    loadRecords();
    loadFundClusters();
    populateFundClusterSelect('');
    populateOfficeSelect('');
    populateReqNameSelect('');
    document.getElementById('f_reqDesig').value='';
    populateAppNameSelect('Brian S. Bantugan, Ph.D.');
    document.getElementById('f_appDesig').value='Executive Director III';
    document.getElementById('f_date').valueAsDate = new Date();
    for(let i=0;i<DEFAULT_ITEM_ROWS;i++) addItemRow();
    recalcTotals();
    renderQR();
    renderAttachmentsList();
    renderDashboard();
    renderReports();

    document.getElementById('f_mode').addEventListener('focus', suggestMode);
    document.getElementById('f_prNo').addEventListener('input', renderQR);
    document.getElementById('f_date').addEventListener('input', renderQR);

    document.addEventListener('keydown', e=>{
      if(e.key === 'Escape') closePrintPreview();
    });

    // Live preview: any typing/selection anywhere in the form re-renders the
    // paper pane on the right. Delegated on the whole view (rather than bound
    // per-field) so it also covers item rows added/removed later, "Other"
    // fields that appear dynamically, etc. without extra wiring per field.
    const formViewEl = document.getElementById('formView');
    formViewEl.addEventListener('input', scheduleLivePreviewUpdate);
    formViewEl.addEventListener('change', scheduleLivePreviewUpdate);
    // Ctrl+Enter (Cmd+Enter on Mac) in any item field inserts a row below it.
    document.getElementById('itemsBody').addEventListener('keydown', e=>{
      if(e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
      const tr = e.target.closest('tr.item-row');
      if(!tr) return;
      e.preventDefault();
      insertItemRow(Array.prototype.indexOf.call(tr.parentNode.children, tr));
    });
    initPageMargin();
    initSplitHandle();
    loadDriveFolder();
    updateLivePreview();

    // Deep-link support: a URL opened as "...#dashboardView" (e.g. via the
    // "open in new tab" button) lands directly on that tab instead of Form.
    const requestedView = location.hash.slice(1);
    if(VALID_VIEWS.includes(requestedView) && requestedView !== 'formView'){
      const btn = document.querySelector(`.tab-btn[data-view="${requestedView}"]`);
      if(btn) switchTab(requestedView, btn);
    }
  }

  /* ---------------- printed page bottom margin ---------------- */
  // A printer setting rather than part of any one PR, so it's remembered in
  // localStorage on its own. Applied by writing a dynamic @page rule (added
  // after style.css, so it overrides the default 6mm) and mirrored into the
  // live preview paper's bottom padding through the --page-mb variable.
  const PAGE_MARGIN_KEY = 'nrcp_page_margin_bottom_v1';
  const DEFAULT_PAGE_MARGIN_MM = 6;
  function applyPageMarginBottom(mm){
    const n = parseFloat(mm);
    const val = isNaN(n) ? DEFAULT_PAGE_MARGIN_MM : Math.min(50, Math.max(0, n));
    let el = document.getElementById('pageMarginRule');
    if(!el){
      el = document.createElement('style');
      el.id = 'pageMarginRule';
      document.head.appendChild(el);
    }
    el.textContent = `@media print{ @page{ size:letter; margin:6mm 6mm ${val}mm 6mm; } }`;
    document.documentElement.style.setProperty('--page-mb', val + 'mm');
    return val;
  }
  function handlePageMarginChange(value){
    const val = applyPageMarginBottom(value);
    try{ localStorage.setItem(PAGE_MARGIN_KEY, String(val)); }catch(e){}
  }
  function initPageMargin(){
    let stored = null;
    try{ stored = localStorage.getItem(PAGE_MARGIN_KEY); }catch(e){}
    const val = applyPageMarginBottom(stored ?? DEFAULT_PAGE_MARGIN_MM);
    const input = document.getElementById('f_pageMarginBottom');
    if(input) input.value = val;
  }

  /* ---------------- resizable form / preview split ---------------- */
  // Dragging the divider sets the preview pane's width (the form takes the
  // rest). Stored as a viewer preference like the page margin above.
  // Double-click or Home resets to the default; arrow keys nudge it.
  const SPLIT_KEY = 'nrcp_split_preview_w_v1';
  const DEFAULT_PREVIEW_W = 868;
  const MIN_PREVIEW_W = 320, MIN_FORM_W = 360;
  function applyPreviewWidth(px){
    const split = document.querySelector('.form-split');
    if(!split) return DEFAULT_PREVIEW_W;
    const n = parseFloat(px);
    const total = split.clientWidth;
    // clientWidth is 0 while the Form view is hidden (e.g. opened on #dashboardView).
    const max = total ? Math.max(MIN_PREVIEW_W, total - MIN_FORM_W - 20) : Infinity;
    const val = Math.round(Math.min(max, Math.max(MIN_PREVIEW_W, isNaN(n) ? DEFAULT_PREVIEW_W : n)));
    split.style.setProperty('--preview-w', val + 'px');
    return val;
  }
  function savePreviewWidth(val){
    try{ localStorage.setItem(SPLIT_KEY, String(val)); }catch(e){}
  }
  function initSplitHandle(){
    const handle = document.getElementById('splitHandle');
    const split = document.querySelector('.form-split');
    if(!handle || !split) return;
    let stored = null;
    try{ stored = localStorage.getItem(SPLIT_KEY); }catch(e){}
    let current = stored ?? DEFAULT_PREVIEW_W;
    // Applied once the view is laid out, and re-clamped on window resize so
    // a width saved on a wide monitor can't squeeze the form on a smaller one.
    requestAnimationFrame(()=>{ current = applyPreviewWidth(current); });
    window.addEventListener('resize', ()=>{ applyPreviewWidth(current); });

    handle.addEventListener('pointerdown', e=>{
      if(e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      handle.classList.add('dragging');
      document.body.classList.add('split-dragging');
      const right = split.getBoundingClientRect().right;
      const onMove = ev=>{ current = applyPreviewWidth(right - ev.clientX - 7); };
      const onUp = ()=>{
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
        handle.classList.remove('dragging');
        document.body.classList.remove('split-dragging');
        savePreviewWidth(current);
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
    });
    handle.addEventListener('dblclick', ()=>{
      current = applyPreviewWidth(DEFAULT_PREVIEW_W);
      savePreviewWidth(current);
    });
    handle.addEventListener('keydown', e=>{
      const step = e.shiftKey ? 80 : 20;
      let next = null;
      if(e.key === 'ArrowLeft') next = current + step;
      else if(e.key === 'ArrowRight') next = current - step;
      else if(e.key === 'Home') next = DEFAULT_PREVIEW_W;
      if(next === null) return;
      e.preventDefault();
      current = applyPreviewWidth(next);
      savePreviewWidth(current);
    });
  }

  /* ---------------- live print preview (Form view) ---------------- */
  let livePreviewTimer = null;
  function scheduleLivePreviewUpdate(){
    clearTimeout(livePreviewTimer);
    livePreviewTimer = setTimeout(updateLivePreview, 120);
  }
  function updateLivePreview(){
    const paper = document.getElementById('livePreviewPaper');
    if(!paper) return;
    paper.innerHTML = renderPrintTemplate(collectFormData());
  }

  /* ---------------- tabs ---------------- */
  const VALID_VIEWS = ['formView', 'catalogView', 'dashboardView', 'reportsView'];
  function switchTab(viewId, btn){
    document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
    document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    if(viewId==='dashboardView') renderDashboard();
    if(viewId==='reportsView') renderReports();
    // descriptions filled while the form was hidden (e.g. from the ICT
    // Catalog) measured 0px tall, so size them now that they're visible
    if(viewId==='formView') document.querySelectorAll('#itemsBody textarea').forEach(autoGrow);
    // reflected in the URL so the tab can be bookmarked, shared, or reopened
    // in a new browser tab straight onto this view (see openViewInNewTab)
    history.replaceState(null, '', '#' + viewId);
  }

  // Opens this same page in a genuine new browser tab, deep-linked to the
  // requested view via the URL hash (read back in init()). Data itself
  // doesn't need any special handling to appear there - records and fund
  // clusters already live in localStorage, which every tab on this file
  // shares, so the new tab's Dashboard/Reports reflect whatever is saved.
  function openViewInNewTab(viewId){
    window.open(location.pathname + location.search + '#' + viewId, '_blank');
  }

  /* ---------------- item rows ---------------- */
  // Used by the ICT Catalog tab (ict-catalog.js). Fills the first empty row
  // after the last filled one, so the blank rows the form starts with are
  // used before the table grows. Returns the row index it filled.
  function addCatalogItem(data){
    const isBlank = it=> ['stockNo','unit','description','qty','unitCost'].every(k=> !String(it[k]??'').trim());
    let last = -1;
    items.forEach((it, i)=>{ if(!isBlank(it)) last = i; });
    const row = Object.assign({stockNo:'', unit:'', description:'', qty:'', unitCost:''}, data||{});
    const at = last + 1;
    if(at < items.length) items[at] = row; else items.push(row);
    renderItemsTable();
    recalcTotals();
    renderQR();
    return at;
  }

  function addItemRow(data){
    const row = Object.assign({
      stockNo:'', unit:'', description:'', qty:'', unitCost:''
    }, data||{});
    items.push(row);
    renderItemsTable();
  }

  // Inserts a blank row right after `afterIdx`, then scrolls to it and puts
  // the cursor in its description so typing can continue straight away.
  // Used by the "+ Add Item Row" bar, each row's "+" button and Ctrl+Enter.
  function insertItemRow(afterIdx){
    const at = Math.min(Math.max(afterIdx + 1, 0), items.length);
    items.splice(at, 0, {stockNo:'', unit:'', description:'', qty:'', unitCost:''});
    renderItemsTable();
    const tr = document.getElementById('itemsBody').children[at];
    if(!tr) return;
    tr.classList.add('just-added');
    tr.scrollIntoView({block:'nearest'});
    const ta = document.getElementById(`desc-input-${at}`);
    if(ta) ta.focus({preventScroll:true});
  }
  function appendItemRow(){ insertItemRow(items.length - 1); }

  function removeItemRow(idx){
    items.splice(idx,1);
    if(items.length===0) items.push({stockNo:'',unit:'',description:'',qty:'',unitCost:''});
    renderItemsTable();
  }

  // When someone pastes a multi-line spec block into an item's description,
  // split it into one row per line automatically (only the description is
  // filled on the extra rows) instead of cramming everything into one cell.
  function handleDescPaste(e, idx){
    const clipboard = e.clipboardData || window.clipboardData;
    if(!clipboard) return; // let the browser handle it normally
    const text = clipboard.getData('text');
    // trailing whitespace goes, but leading indent is kept so a pasted spec
    // list arrives with its sub-item nesting intact
    const lines = text.split(/\r\n|\r|\n/).map(l=>l.replace(/\s+$/,'')).filter(l=>l.trim().length>0);
    if(lines.length <= 1) return; // single line: let normal paste behavior happen

    e.preventDefault();
    items[idx].description = lines[0];
    const extraRows = lines.slice(1).map(l=>({stockNo:'', unit:'', description:l, qty:'', unitCost:''}));
    items.splice(idx+1, 0, ...extraRows);
    renderItemsTable();
    recalcTotals();
    renderQR();
  }

  // Bullets and indentation are stored as plain text (a "• " marker and
  // leading spaces) rather than as markup, so they flow through the printed
  // Appendix 60, the CSV/Excel exports and older saved records untouched.
  // Applies to every line the cursor or selection currently covers.
  const BULLET = '•';
  const INDENT = '  ';
  // index where the line containing `pos` begins (lastIndexOf with a negative
  // start would wrongly find a newline at index 0 when the caret is at 0)
  const lineStartAt = (value, pos)=> pos <= 0 ? 0 : value.lastIndexOf('\n', pos - 1) + 1;

  function formatDesc(idx, mode){
    if(mode === 'bold') return toggleInlineStyle(idx, '*');
    if(mode === 'italic') return toggleInlineStyle(idx, '_');
    const ta = document.getElementById(`desc-input-${idx}`);
    if(!ta) return;
    const value = ta.value;
    // widen the selection out to whole lines
    const start = lineStartAt(value, ta.selectionStart);
    let end = value.indexOf('\n', ta.selectionEnd);
    if(end === -1) end = value.length;

    const target = value.slice(start, end);
    const lines = target.split('\n');
    // toggling: if every non-blank line already has a bullet, strip them.
    // (an all-blank cell counts as "not bulleted" so the first click adds one)
    const filled = lines.filter(l=>l.trim());
    const allBulleted = filled.length > 0 && filled.every(l=>/^\s*•\s/.test(l));

    const out = lines.map(line=>{
      if(mode === 'indent') return INDENT + line;
      if(mode === 'outdent') return line.replace(/^ {1,2}/, '');
      // bullet: keep any existing indent, swap the marker on or off
      if(!line.trim() && lines.length > 1) return line; // skip blank spacer lines
      return allBulleted
        ? line.replace(/^(\s*)•\s?/, '$1')
        : line.replace(/^(\s*)/, `$1${BULLET} `);
    }).join('\n');

    const newValue = value.slice(0, start) + out + value.slice(end);
    ta.value = newValue;
    ta.focus();
    ta.setSelectionRange(start, start + out.length);
    updateItem(idx, 'description', newValue);
    autoGrow(ta);
    scheduleLivePreviewUpdate();
  }

  // Bold / italic wrap the chosen words in *asterisks* / _underscores_ (see
  // parseInlineStyles for what counts as a marker). The textarea can't show
  // real bold, so it displays the markers as typed; the live preview and the
  // printout render them styled. Applies to the selection, or to the word
  // under the caret when nothing is selected, and toggles off if the text is
  // already styled. Bold and italic can be combined on the same words.
  function toggleInlineStyle(idx, marker){
    const ta = document.getElementById(`desc-input-${idx}`);
    if(!ta) return;
    const value = ta.value;
    const isMarkerCh = ch => ch === '*' || ch === '_';
    let selStart = ta.selectionStart, selEnd = ta.selectionEnd;

    if(selStart === selEnd){
      while(selStart > 0 && !/\s/.test(value[selStart-1])) selStart--;
      while(selEnd < value.length && !/\s/.test(value[selEnd])) selEnd++;
    }

    // A marker can't span a line break, so the range is split into one piece
    // per line. Each piece stays clear of the line's indent/bullet, snaps out
    // to whole words (a marker mid-word isn't recognised when printing), and
    // swallows any markers already wrapped tightly around it so they toggle
    // rather than stack.
    const pieces = [];
    let lineStart = lineStartAt(value, selStart);
    while(lineStart <= selEnd){
      let lineEnd = value.indexOf('\n', lineStart);
      if(lineEnd === -1) lineEnd = value.length;
      const prefixLen = value.slice(lineStart, lineEnd).match(/^\s*(?:•\s+)?/)[0].length;
      const bodyStart = lineStart + prefixLen;
      let ps = Math.max(selStart, bodyStart), pe = Math.min(selEnd, lineEnd);
      if(pe > ps){
        while(ps > bodyStart && isWordChar(value[ps-1]) && isWordChar(value[ps])) ps--;
        while(pe < lineEnd && isWordChar(value[pe-1]) && isWordChar(value[pe])) pe++;
        while(ps < pe && /\s/.test(value[ps])) ps++;
        while(pe > ps && /\s/.test(value[pe-1])) pe--;
        while(ps > bodyStart && pe < lineEnd && isMarkerCh(value[ps-1]) && value[ps-1] === value[pe]){ ps--; pe++; }
        if(pe > ps) pieces.push([ps, pe]);
      }
      lineStart = lineEnd + 1;
    }

    const commit = (newValue, selFrom, selTo)=>{
      ta.value = newValue;
      ta.focus();
      ta.setSelectionRange(selFrom, selTo);
      updateItem(idx, 'description', newValue);
      autoGrow(ta);
      scheduleLivePreviewUpdate();
    };

    if(pieces.length === 0){
      // no word to style: drop an empty pair at the caret to type inside
      if(ta.selectionStart !== ta.selectionEnd) return;
      const at = ta.selectionStart;
      commit(value.slice(0, at) + marker + marker + value.slice(at), at + 1, at + 1);
      return;
    }

    // peel off the (at most one each of) bold/italic markers wrapping a piece
    const peel = piece =>{
      const layers = [];
      let inner = piece;
      while(inner.length > 2 && isMarkerCh(inner[0]) && inner[0] === inner[inner.length-1] && !layers.includes(inner[0])){
        layers.push(inner[0]);
        inner = inner.slice(1, -1);
      }
      return {layers, inner};
    };
    const restyle = (piece, on)=>{
      const {layers, inner} = peel(piece);
      const set = new Set(layers);
      if(on) set.add(marker); else set.delete(marker);
      let s = inner;
      if(set.has('*')) s = '*' + s + '*';
      if(set.has('_')) s = '_' + s + '_';
      return s;
    };

    const texts = pieces.map(([ps, pe])=> value.slice(ps, pe));
    const turnOn = !texts.every(t=> peel(t).layers.includes(marker));
    let out = value, delta = 0;
    for(let k = pieces.length - 1; k >= 0; k--){
      const [ps, pe] = pieces[k];
      const next = restyle(texts[k], turnOn);
      out = out.slice(0, ps) + next + out.slice(pe);
      delta += next.length - (pe - ps);
    }
    commit(out, pieces[0][0], pieces[pieces.length-1][1] + delta);
  }

  function rowTotalText(qty, unitCost){
    const qEmpty = (qty===''||qty===null||qty===undefined);
    const uEmpty = (unitCost===''||unitCost===null||unitCost===undefined);
    if(qEmpty && uEmpty) return '';
    return PESO((parseFloat(qty)||0) * (parseFloat(unitCost)||0));
  }

  function renderItemsTable(){
    const body = document.getElementById('itemsBody');
    body.innerHTML = '';
    items.forEach((it, idx)=>{
      const tr = document.createElement('tr');
      tr.className = 'item-row';
      tr.setAttribute('ondragover', 'App.dragOverRow(event, this)');
      tr.setAttribute('ondragleave', "this.classList.remove('drag-over')");
      tr.setAttribute('ondrop', `App.dropRow(event, ${idx})`);
      const unitIsOther = it.unit && !UNIT_OPTIONS.includes(it.unit);
      const unitCellHtml = unitIsOther
        ? `<div style="display:flex;gap:4px;">
             <input type="text" id="unit-input-${idx}" value="${escAttr(it.unit)}" oninput="App.updateItem(${idx},'unit',this.value)" placeholder="Unit">
             <button type="button" class="btn-ghost" style="padding:2px 4px;font-size:13px;" title="Back to dropdown" onclick="App.updateItem(${idx},'unit',''); App.renderItemsTable();">&#8635;</button>
           </div>`
        : `<select onchange="App.handleUnitChange(${idx}, this.value)">
             <option value="">Select&hellip;</option>
             ${UNIT_OPTIONS.map(u=>`<option ${u===it.unit?'selected':''}>${u}</option>`).join('')}
             <option value="__other__">Other (type manually)</option>
           </select>`;
      tr.innerHTML = `
        <td class="drag-handle">
          <div class="handle-cell">
            <span draggable="true" ondragstart="App.dragStart(event, ${idx})" title="Drag to reorder">&#9776;</span>
            <div class="move-btns">
              <button type="button" onclick="App.moveItemRow(${idx}, -1)" ${idx===0?'disabled':''} title="Move up">&#9650;</button>
              <button type="button" onclick="App.moveItemRow(${idx}, 1)" ${idx===items.length-1?'disabled':''} title="Move down">&#9660;</button>
            </div>
          </div>
        </td>
        <td><input type="text" value="${escAttr(it.stockNo)}" oninput="App.updateItem(${idx},'stockNo',this.value)"></td>
        <td class="unit-cell">${unitCellHtml}</td>
        <td class="desc-cell-edit">
          <textarea id="desc-input-${idx}" rows="1" onpaste="App.handleDescPaste(event, ${idx})" oninput="App.autoGrow(this); App.updateItem(${idx},'description',this.value)">${escHtml(it.description)}</textarea>
          <div class="desc-tools">
            <button type="button" onmousedown="event.preventDefault()" onclick="App.formatDesc(${idx},'bullet')" title="Add / remove bullet">&bull;</button>
            <button type="button" onmousedown="event.preventDefault()" onclick="App.formatDesc(${idx},'bold')" title="Bold the selected text, or the word at the cursor (adds *asterisks*)"><b>B</b></button>
            <button type="button" onmousedown="event.preventDefault()" onclick="App.formatDesc(${idx},'italic')" title="Italic the selected text, or the word at the cursor (adds _underscores_)"><i>I</i></button>
            <button type="button" onmousedown="event.preventDefault()" onclick="App.formatDesc(${idx},'indent')" title="Indent line">&#8677;</button>
            <button type="button" onmousedown="event.preventDefault()" onclick="App.formatDesc(${idx},'outdent')" title="Outdent line">&#8676;</button>
          </div>
        </td>
        <td class="qty-cell"><input type="number" min="0" step="1" value="${it.qty}" oninput="App.updateItem(${idx},'qty',this.value)"></td>
        <td class="num-cell"><input type="number" min="0" step="0.01" value="${it.unitCost}" oninput="App.updateItem(${idx},'unitCost',this.value)"></td>
        <td class="row-total">${rowTotalText(it.qty, it.unitCost)}</td>
        <td><div class="row-btns">
          <button type="button" class="rm-row" title="Remove row" onclick="App.removeItemRow(${idx})">&times;</button>
          <button type="button" class="ins-row" title="Insert a row below (Ctrl+Enter)" onclick="App.insertItemRow(${idx})">+</button>
        </div></td>
      `;
      body.appendChild(tr);
    });
    scheduleLivePreviewUpdate();
  }

  function handleUnitChange(idx, value){
    if(value === '__other__'){
      items[idx].unit = '';
      renderItemsTable();
      const inp = document.getElementById(`unit-input-${idx}`);
      if(inp) inp.focus();
    } else {
      updateItem(idx, 'unit', value);
    }
  }

  function moveItemRow(idx, dir){
    const target = idx + dir;
    if(target < 0 || target >= items.length) return;
    const [row] = items.splice(idx, 1);
    items.splice(target, 0, row);
    renderItemsTable();
  }

  function dragStart(e, idx){
    e.dataTransfer.setData('text/plain', String(idx));
    e.dataTransfer.effectAllowed = 'move';
  }

  function dragOverRow(e, rowEl){
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    rowEl.classList.add('drag-over');
  }

  function dropRow(e, idx){
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');
    const from = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if(isNaN(from) || from===idx) return;
    const [moved] = items.splice(from, 1);
    const to = from < idx ? idx - 1 : idx;
    items.splice(to, 0, moved);
    renderItemsTable();
  }

  function autoGrow(el){ el.style.height='auto'; el.style.height=(el.scrollHeight)+'px'; }

  function updateItem(idx, field, value){
    items[idx][field] = value;
    if(field==='qty' || field==='unitCost'){
      recalcTotals();
      // update just the affected row total without a full re-render (keeps focus)
      const row = document.getElementById('itemsBody').children[idx];
      if(row) row.querySelector('.row-total').textContent = rowTotalText(items[idx].qty, items[idx].unitCost);
    }
    renderQR();
  }

  function currentTotal(){
    return items.reduce((sum,it)=> sum + (parseFloat(it.qty)||0)*(parseFloat(it.unitCost)||0), 0);
  }

  function recalcTotals(){
    const total = currentTotal();
    document.getElementById('f_totalDisplay').textContent = PESO(total);
    suggestMode();
  }

  /* ---------------- mode of procurement auto-suggestion ---------------- */
  function suggestMode(){
    const total = currentTotal();
    const hint = document.getElementById('modeHint');
    const sel = document.getElementById('f_mode');
    let suggestion = '';
    if(total <= 0){
      hint.textContent = '';
      return;
    } else if(total <= 50000){
      suggestion = 'Shopping (Small Value)';
    } else if(total <= 1000000){
      suggestion = 'Small Value Procurement';
    } else {
      suggestion = 'Competitive Bidding';
    }
    hint.textContent = `Suggested based on amount: "${suggestion}". Verify against current GPPB thresholds before finalizing.`;
    if(!sel.value){ sel.value = suggestion; }
  }

  /* ---------------- QR code ---------------- */
  function renderQR(){
    const prNo = document.getElementById('f_prNo').value || '(unsaved)';
    const date = document.getElementById('f_date').value || '';
    const total = currentTotal();
    const payload = `PR No: ${prNo}\nDate: ${formatDateMDY(date)}\nTotal Amount: ${PESO(total)}`;
    const holder = document.getElementById('qrcodeCanvas');
    holder.innerHTML = '';
    try{
      new QRCode(holder, { text: payload, width:128, height:128, colorDark:"#173453", colorLight:"#ffffff" });
    }catch(e){ holder.textContent = 'QR unavailable offline'; }
  }

  /* ---------------- PR No. generator ---------------- */
  function autoGeneratePRNo(){
    const year = new Date().getFullYear();
    const seq = records.filter(r=>r.prNo && r.prNo.includes(String(year))).length + 1;
    document.getElementById('f_prNo').value = `PR-${year}-${String(seq).padStart(4,'0')}`;
    renderQR();
    scheduleLivePreviewUpdate();
  }

  /* ---------------- collect / load form ---------------- */
  function collectFormData(){
    const fc = val('f_fundCluster');
    return {
      entity: val('f_entity'), fundCluster: (fc==='__add__') ? '' : fc,
      office: currentOfficeValue(), prNo: val('f_prNo'), date: val('f_date'),
      rcc: val('f_rcc'),
      items: items.map(it=>{
        const qtyBlank = (it.qty==='' || it.qty===null || it.qty===undefined);
        const costBlank = (it.unitCost==='' || it.unitCost===null || it.unitCost===undefined);
        return {...it,
          qty: parseFloat(it.qty)||0, unitCost: parseFloat(it.unitCost)||0,
          qtyBlank, costBlank,
          total: (parseFloat(it.qty)||0)*(parseFloat(it.unitCost)||0)
        };
      }),
      total: currentTotal(),
      mode: val('f_mode'), awardDate: val('f_awardDate'),
      status: val('f_status'), purpose: val('f_purpose'), title: val('f_title'),
      reqName: currentReqNameValue(), reqDesig: val('f_reqDesig'),
      appName: currentAppNameValue(), appDesig: val('f_appDesig'),
      attachmentCount: attachments.length,
    };
  }
  function val(id){ return document.getElementById(id).value.trim(); }

  function validate(data){
    if(!data.office) return 'Office/Section is required.';
    if(!data.date) return 'Date is required.';
    if(data.items.every(it=>!it.description)) return 'Add at least one item with a description.';
    return null;
  }

  function savePR(){
    const data = collectFormData();
    const err = validate(data);
    const banner = document.getElementById('formBanner');
    if(err){
      banner.textContent = err;
      banner.className = 'banner show banner-err';
      showToast(err, true);
      return;
    }
    const now = new Date().toISOString();
    if(editingId){
      const idx = records.findIndex(r=>r.id===editingId);
      if(idx>-1){ records[idx] = {...records[idx], ...data, updatedAt: now}; }
    } else {
      // prevent duplicate PR No. (only when one was actually entered)
      if(data.prNo && records.some(r=>r.prNo===data.prNo)){
        const msg = `PR No. "${data.prNo}" already exists. Use a unique number or edit the existing record from the Dashboard.`;
        banner.textContent = msg;
        banner.className = 'banner show banner-err';
        showToast(msg, true);
        return;
      }
      data.id = 'pr_' + Date.now();
      data.createdAt = now; data.updatedAt = now;
      records.push(data);
      editingId = data.id;
    }
    persistRecords();
    const report = (msg, isError)=>{
      banner.textContent = msg;
      banner.className = 'banner show ' + (isError ? 'banner-err' : 'banner-ok');
      showToast(msg, isError);
      renderDashboard();
      renderReports();
    };
    const saved = records.find(r=>r.id===editingId);
    const backupAndPdf = ()=> backupToDrive(true).then(res=>
      savePdfToDrive(saved, false).then(pdfRes=>({
        note: driveNote(res) + pdfNote(pdfRes),
        failed: res.ok === false || pdfRes.ok === false,
      }))
    );
    syncAttachmentsToDB(editingId).then(()=>
      backupAndPdf().then(b=>
        report(`Purchase Request ${data.prNo} saved successfully.` + b.note, b.failed)
      )
    ).catch(err=>{
      const msg = `Purchase Request ${data.prNo} saved, but attachments could not be saved: ${err.message}.`;
      backupAndPdf().then(b=> report(msg + b.note, true));
    });
  }

  // Blank item rows on a fresh form: used both when the app opens and by
  // "Clear / New PR", so the two always match.
  const DEFAULT_ITEM_ROWS = 22;

  function newPR(){
    editingId = null;
    items = [];
    populateOfficeSelect('');
    document.getElementById('f_officeOther').style.display='none';
    document.getElementById('f_officeOther').value='';
    document.getElementById('f_prNo').value='';
    document.getElementById('f_date').valueAsDate = new Date();
    document.getElementById('f_rcc').value='';
    populateFundClusterSelect('');
    document.getElementById('f_mode').value='';
    document.getElementById('f_awardDate').value='';
    document.getElementById('f_status').value='Draft';
    document.getElementById('f_purpose').value='';
    document.getElementById('f_title').value='';
    populateReqNameSelect('');
    document.getElementById('f_reqNameOther').style.display='none';
    document.getElementById('f_reqNameOther').value='';
    document.getElementById('f_reqDesig').value='';
    populateAppNameSelect('Brian S. Bantugan, Ph.D.');
    document.getElementById('f_appNameOther').style.display='none';
    document.getElementById('f_appNameOther').value='';
    document.getElementById('f_appDesig').value='Executive Director III';
    for(let i=0;i<DEFAULT_ITEM_ROWS;i++) addItemRow();
    recalcTotals();
    renderQR();
    attachments = [];
    renderAttachmentsList();
    document.getElementById('formBanner').className='banner';
    document.querySelector('.tab-btn[data-view="formView"]').click();
  }

  function loadPRIntoForm(id){
    const rec = records.find(r=>r.id===id);
    if(!rec) return;
    editingId = id;
    document.getElementById('f_entity').value = rec.entity || 'NATIONAL RESEARCH COUNCIL OF THE PHILIPPINES';
    populateFundClusterSelect(rec.fundCluster||'');
    // if the saved office matches a known division/section, select it directly;
    // otherwise fall back to the "Other" slot with the free-text value shown.
    const knownOffice = Object.keys(OFFICE_SECTIONS).some(div=>
      OFFICE_SECTIONS[div].some(sec=>`${div} - ${sec}`===rec.office)
    );
    if(rec.office && !knownOffice){
      populateOfficeSelect('__other__');
      document.getElementById('f_officeOther').style.display='block';
      document.getElementById('f_officeOther').value = rec.office;
    } else {
      populateOfficeSelect(rec.office||'');
      document.getElementById('f_officeOther').style.display='none';
      document.getElementById('f_officeOther').value='';
    }
    document.getElementById('f_prNo').value = rec.prNo||'';
    document.getElementById('f_date').value = rec.date||'';
    document.getElementById('f_rcc').value = rec.rcc||'';
    document.getElementById('f_mode').value = rec.mode||'';
    document.getElementById('f_awardDate').value = rec.awardDate||'';
    document.getElementById('f_status').value = rec.status||'Draft';
    document.getElementById('f_purpose').value = rec.purpose||'';
    document.getElementById('f_title').value = rec.title||'';
    loadPersonNameIntoForm(rec.reqName||'', REQUESTED_BY_OPTIONS, 'f_reqName', 'f_reqNameOther', 'f_reqDesig', rec.reqDesig||'');
    loadPersonNameIntoForm(rec.appName||'', APPROVED_BY_OPTIONS, 'f_appName', 'f_appNameOther', 'f_appDesig', rec.appDesig||'Executive Director III');
    // Saving coerces a blank Quantity/Unit Cost to 0 (so totals/print math
    // works) and remembers the fact it was blank via qtyBlank/costBlank -
    // that has to be undone here, or every field left blank when the PR was
    // saved would come back showing a literal "0" for editing. Legacy
    // records saved before qtyBlank/costBlank existed fall back to treating
    // an exact 0 as blank, matching how the print output already treats them.
    items = (rec.items && rec.items.length) ? rec.items.map(it=>{
      const qtyWasBlank = it.qtyBlank===true || (it.qtyBlank===undefined && !it.qty);
      const costWasBlank = it.costBlank===true || (it.costBlank===undefined && !it.unitCost);
      return {
        stockNo: it.stockNo||'', unit: it.unit||'', description: it.description||'',
        qty: qtyWasBlank ? '' : it.qty,
        unitCost: costWasBlank ? '' : it.unitCost,
      };
    }) : [{stockNo:'',unit:'',description:'',qty:'',unitCost:''}];
    renderItemsTable();
    recalcTotals();
    renderQR();
    attachments = [];
    renderAttachmentsList();
    idbGetByPrId(id).then(list=>{
      attachments = list;
      renderAttachmentsList();
    }).catch(()=>{ /* attachment storage unavailable - form still usable without it */ });
    document.getElementById('formBanner').className='banner';
    document.querySelector('.tab-btn[data-view="formView"]').click();
  }

  function deletePR(id){
    const rec = records.find(r=>r.id===id);
    if(!rec) return;
    if(!confirm(`Delete Purchase Request ${rec.prNo}? This cannot be undone.`)) return;
    records = records.filter(r=>r.id!==id);
    persistRecords();
    renderDashboard();
    renderReports();
    // the Drive copy must drop the deleted PR (and its attachments) too
    idbDeleteByPrId(id).catch(()=>{})
      .then(()=> backupToDrive(true))
      .then(res=>{ if(!res.skipped) showToast(`Purchase Request ${rec.prNo} deleted.` + driveNote(res), res.ok === false); });
  }

  /* ---------------- dashboard ---------------- */
  function populateOfficeFilter(){
    const sel = document.getElementById('dashOfficeFilter');
    const current = sel.value;
    const offices = [...new Set(records.map(r=>r.office).filter(Boolean))].sort();
    sel.innerHTML = '<option value="">All offices</option>' + offices.map(o=>`<option ${o===current?'selected':''}>${escHtml(o)}</option>`).join('');
  }

  function renderDashboard(){
    populateOfficeFilter();
    const search = (document.getElementById('dashSearch').value||'').toLowerCase();
    const statusF = document.getElementById('dashStatusFilter').value;
    const officeF = document.getElementById('dashOfficeFilter').value;

    let rows = records.filter(r=>{
      if(statusF && r.status!==statusF) return false;
      if(officeF && r.office!==officeF) return false;
      if(search){
        const hay = `${r.prNo} ${r.title||''} ${r.office} ${r.purpose}`.toLowerCase();
        if(!hay.includes(search)) return false;
      }
      return true;
    }).sort((a,b)=> (b.date||'').localeCompare(a.date||''));

    const body = document.getElementById('dashBody');
    if(rows.length===0){
      body.innerHTML = `<tr class="empty-row"><td colspan="7">No purchase requests match these filters yet.</td></tr>`;
      return;
    }
    body.innerHTML = rows.map(r=>{
      const statusClass = 'status-' + r.status.replace(/\s+/g,'-');
      return `<tr>
        <td><strong>${escHtml(r.prNo)}</strong>${r.attachmentCount ? `<span class="attach-badge" title="${r.attachmentCount} attachment(s)">📎 ${r.attachmentCount}</span>` : ''}</td>
        <td>${escHtml(r.title||'')}</td>
        <td>${escHtml(formatDateMDY(r.date))}</td>
        <td>${escHtml(r.office||'')}</td>
        <td>${PESO(r.total)}</td>
        <td><span class="status-pill ${statusClass}">${escHtml(r.status)}</span></td>
        <td>
          <button class="btn-ghost" onclick="App.loadPRIntoForm('${r.id}')">View / Edit</button>
          <button class="btn-ghost" onclick="App.printPR('${r.id}')">Print</button>
          <button class="btn-danger-ghost" onclick="App.deletePR('${r.id}')">Delete</button>
        </td>
      </tr>`;
    }).join('');
  }

  /* ---------------- CSV / Excel export ---------------- */
  function dashboardRowsForExport(){
    return records.map(r=>({
      'PR No.': r.prNo, 'Title': r.title||'', 'Date': formatDateMDY(r.date), 'Office/Section': r.office,
      'Total Cost': r.total, 'Status': r.status, 'Mode of Procurement': r.mode||'',
      'Purpose': r.purpose||''
    }));
  }

  function toCSV(rowsArr){
    if(rowsArr.length===0) return '';
    const headers = Object.keys(rowsArr[0]);
    const esc = v => `"${String(v??'').replace(/"/g,'""')}"`;
    const lines = [headers.map(esc).join(',')];
    rowsArr.forEach(row=> lines.push(headers.map(h=>esc(row[h])).join(',')));
    return lines.join('\n');
  }

  function downloadBlob(content, filename, type){
    const blob = new Blob([content], {type});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
  }

  function exportDashboardCSV(){
    const csv = toCSV(dashboardRowsForExport());
    downloadBlob(csv, `NRCP_PR_Log_${dateStamp()}.csv`, 'text/csv');
  }

  function exportDashboardExcel(){
    if(typeof XLSX === 'undefined'){ alert('Excel export library did not load (offline?). Use CSV export instead.'); return; }
    const ws = XLSX.utils.json_to_sheet(dashboardRowsForExport());
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'PR Log');
    XLSX.writeFile(wb, `NRCP_PR_Log_${dateStamp()}.xlsx`);
  }

  function exportSummaryCSV(){
    const summary = officeSummary();
    const csv = toCSV(summary.map(s=>({'Office/Section':s.office,'PR Count':s.count,'Total Spend':s.total})));
    downloadBlob(csv, `NRCP_PR_Summary_${dateStamp()}.csv`, 'text/csv');
  }

  /* ---------------- full data backup / restore ---------------- */
  function backupObject(attachments){
    return {
      app: 'NRCP_PR_System',
      backupVersion: 2,
      exportedAt: new Date().toISOString(),
      records,
      fundClusters,
      attachments
    };
  }

  function exportBackup(){
    idbGetAll().then(allAttachments=>{
      downloadBlob(JSON.stringify(backupObject(allAttachments), null, 2), `NRCP_PR_Backup_${dateStamp()}.json`, 'application/json');
    }).catch(err=>{
      alert('Could not gather attachments for the backup, exporting records only: ' + err.message);
      downloadBlob(JSON.stringify(backupObject([]), null, 2), `NRCP_PR_Backup_${dateStamp()}.json`, 'application/json');
    });
  }

  /* ---------------- automatic backup into a (Google Drive) folder ---------------- */
  // The person picks a folder once - normally one inside the Google Drive
  // for desktop folder - and after every save / delete / import the full
  // backup is written there, where Drive uploads it. Uses the browser's File
  // System Access API (Chrome / Edge). The folder handle is kept in its own
  // small IndexedDB so it survives restarts; the browser still decides when
  // to re-ask for permission (usually once per browser session), and that
  // prompt can only appear in response to a click, which is why it's asked
  // from Save / Delete / Import rather than on page load.
  const DRIVE_LATEST_FILE = 'NRCP_PR_Backup_latest.json';
  const DRIVE_LAST_KEY = 'nrcp_drive_last_backup_v1';
  let driveDir = null;
  let driveQueue = Promise.resolve();

  function settingsDB(mode){
    return new Promise((resolve, reject)=>{
      const req = indexedDB.open('nrcp_pr_settings_db', 1);
      req.onupgradeneeded = ()=> req.result.createObjectStore('kv');
      req.onsuccess = ()=> resolve(req.result.transaction('kv', mode).objectStore('kv'));
      req.onerror = ()=> reject(req.error);
    });
  }
  function kvRequest(mode, fn){
    return settingsDB(mode).then(store=> new Promise((resolve, reject)=>{
      const req = fn(store);
      req.onsuccess = ()=> resolve(req.result);
      req.onerror = ()=> reject(req.error);
    }));
  }

  function driveSupported(){ return typeof window.showDirectoryPicker === 'function'; }

  async function loadDriveFolder(){
    if(!driveSupported()) return renderDriveStatus();
    try{ driveDir = await kvRequest('readonly', s=> s.get('driveDir')) || null; }
    catch(e){ driveDir = null; }
    renderDriveStatus();
  }

  async function chooseDriveFolder(){
    if(!driveSupported()){
      alert('This browser cannot save into a folder automatically. Please open the system in Google Chrome or Microsoft Edge.');
      return;
    }
    let dir;
    try{ dir = await window.showDirectoryPicker({id:'nrcp-pr-drive', mode:'readwrite'}); }
    catch(e){ if(e.name !== 'AbortError') alert('Could not use that folder: ' + e.message); return; }
    driveDir = dir;
    try{ await kvRequest('readwrite', s=> s.put(dir, 'driveDir')); }catch(e){}
    const res = await backupToDrive(true);
    renderDriveStatus();
    if(res.ok) showToast(`Backup saved to "${dir.name}". It will now update automatically after every save.`, false);
  }

  async function stopDriveBackup(){
    if(!confirm('Stop saving backups to this folder automatically? Files already there are not deleted.')) return;
    driveDir = null;
    try{ await kvRequest('readwrite', s=> s.delete('driveDir')); }catch(e){}
    renderDriveStatus();
  }

  async function driveHasPermission(ask){
    const opts = {mode:'readwrite'};
    if(await driveDir.queryPermission(opts) === 'granted') return true;
    if(!ask) return false;
    try{ return await driveDir.requestPermission(opts) === 'granted'; }
    catch(e){ return false; } // e.g. no recent click to attach the prompt to
  }

  // Writes the latest full backup, plus a copy named for today's date so a
  // bad save can't wipe out the only good copy. Queued so two quick saves
  // never write the same file at once. Resolves to {ok, skipped, error}.
  function backupToDrive(ask){
    if(!driveDir) return Promise.resolve({skipped:true});
    const run = async ()=>{
      if(!driveDir) return {skipped:true};
      if(!await driveHasPermission(ask)) return {ok:false, error:'permission'};
      let attachments = [];
      try{ attachments = await idbGetAll(); }catch(e){}
      const json = JSON.stringify(backupObject(attachments), null, 2);
      for(const name of [DRIVE_LATEST_FILE, `NRCP_PR_Backup_${dateStamp()}.json`]){
        const fh = await driveDir.getFileHandle(name, {create:true});
        const w = await fh.createWritable();
        await w.write(json);
        await w.close();
      }
      try{ localStorage.setItem(DRIVE_LAST_KEY, new Date().toISOString()); }catch(e){}
      return {ok:true};
    };
    const p = driveQueue.then(run).catch(e=>({ok:false, error:e.message || String(e)}));
    driveQueue = p;
    return p.then(res=>{ renderDriveStatus(); return res; });
  }

  /* ---------------- PR PDF copies in the Drive folder ---------------- */
  // Alongside the JSON backup, every saved PR is also written as a PDF of
  // its Appendix 60 page into a "PR PDFs" subfolder, so Drive holds a
  // ready-to-open copy of each request. The PDF is drawn from the same
  // renderPrintTemplate() output as the printout (rasterised with
  // html2canvas, laid onto Letter pages with jsPDF), so it isn't selectable
  // text, but it looks the same as the print. Re-saving a PR overwrites its PDF.
  const DRIVE_PDF_DIR = 'PR PDFs';

  function pdfFileName(rec){
    const base = [rec.prNo || 'PR (no number) ' + rec.id, rec.title].filter(Boolean).join(' - ');
    return base.replace(/[\\/:*?"<>|\r\n]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) + '.pdf';
  }

  // Page geometry matches the browser printout: Letter paper, the @page
  // margin (6mm, bottom adjustable) plus #printTemplate's 8mm/10mm padding.
  async function renderPdfBlob(rec){
    const PAGE_W = 215.9, PAGE_H = 279.4, SIDE = 16, TOP = 14;
    const bottom = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--page-mb')) || DEFAULT_PAGE_MARGIN_MM) + 8;
    const host = document.createElement('div');
    host.className = 'pdf-render';
    host.innerHTML = renderPrintTemplate(rec);
    document.body.appendChild(host);
    try{
      if(document.fonts && document.fonts.ready) await document.fonts.ready;
      const SCALE = 2.5;
      const canvas = await html2canvas(host, {scale:SCALE, backgroundColor:'#ffffff', logging:false});
      const pxPerMm = host.offsetWidth / (PAGE_W - 2*SIDE);
      const pageH = (PAGE_H - TOP - bottom) * pxPerMm;
      const totalH = host.offsetHeight;
      // Page breaks only fall between table rows / blocks, never through
      // one; the signature block is kept whole.
      const hostTop = host.getBoundingClientRect().top;
      const yOf = el=> el.getBoundingClientRect();
      const breaks = Array.from(host.querySelectorAll('tr, table, p, .pt-entity-row'))
        .filter(el=> !el.closest('table.pt-sig') || el.matches('table.pt-sig'))
        .map(el=> yOf(el).bottom - hostTop)
        .sort((a,b)=>a-b);
      // Like the browser printout, a page that continues the item table
      // repeats its column headings at the top.
      const thead = host.querySelector('table.pt-grid thead');
      const tbody = host.querySelector('table.pt-grid tbody');
      const head = thead && tbody ? {
        top: yOf(thead).top - hostTop, bottom: yOf(thead).bottom - hostTop,
        gridEnd: yOf(tbody).bottom - hostTop,
      } : null;

      const doc = new window.jspdf.jsPDF({unit:'mm', format:'letter', compress:true});
      let start = 0, first = true;
      while(start < totalH - 1){
        const repeatHead = !first && head && start >= head.bottom && start < head.gridEnd;
        const headH = repeatHead ? head.bottom - head.top : 0;
        const room = pageH - headH;
        let end = totalH;
        if(start + room < totalH){
          const fit = breaks.filter(b=> b > start + 1 && b <= start + room);
          end = fit.length ? fit[fit.length-1] : start + room;
        }
        const slice = document.createElement('canvas');
        slice.width = canvas.width;
        slice.height = Math.ceil((headH + end - start) * SCALE);
        const ctx = slice.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, slice.width, slice.height);
        const copy = (fromY, h, toY)=> ctx.drawImage(canvas,
          0, Math.floor(fromY * SCALE), canvas.width, Math.ceil(h * SCALE),
          0, Math.floor(toY * SCALE), canvas.width, Math.ceil(h * SCALE));
        if(repeatHead) copy(head.top, headH, 0);
        copy(start, end - start, headH);
        if(!first) doc.addPage();
        doc.addImage(slice.toDataURL('image/jpeg', 0.85), 'JPEG', SIDE, TOP, PAGE_W - 2*SIDE, (headH + end - start) / pxPerMm);
        first = false;
        start = end;
      }
      return doc.output('blob');
    } finally {
      host.remove();
    }
  }

  // Writes one PR's PDF into the "PR PDFs" subfolder. If the PR No. or
  // title changed since its last save, the PDF under the old name is removed
  // so the folder keeps one file per PR. Resolves to {ok, skipped, error}.
  function savePdfToDrive(rec, ask){
    if(!driveDir) return Promise.resolve({skipped:true});
    const run = async ()=>{
      if(!driveDir) return {skipped:true};
      if(!await driveHasPermission(ask)) return {ok:false, error:'permission'};
      if(typeof html2canvas !== 'function' || !window.jspdf) return {ok:false, error:'the PDF tools did not load (offline?)'};
      const blob = await renderPdfBlob(rec);
      const dir = await driveDir.getDirectoryHandle(DRIVE_PDF_DIR, {create:true});
      const name = pdfFileName(rec);
      const fh = await dir.getFileHandle(name, {create:true});
      const w = await fh.createWritable();
      await w.write(blob);
      await w.close();
      if(rec.pdfFile && rec.pdfFile !== name){
        try{ await dir.removeEntry(rec.pdfFile); }catch(e){}
      }
      if(rec.pdfFile !== name){ rec.pdfFile = name; persistRecords(); }
      return {ok:true, name};
    };
    const p = driveQueue.then(run).catch(e=>({ok:false, error:e.message || String(e)}));
    driveQueue = p;
    return p;
  }

  function pdfNote(res){
    if(!res || res.skipped) return '';
    if(res.ok) return ` PDF saved as "${DRIVE_PDF_DIR}/${res.name}".`;
    if(res.error === 'permission') return '';  // already reported by driveNote
    return ` (PDF copy failed: ${res.error})`;
  }

  // For PRs saved before PDF copies existed: writes a PDF for every record.
  async function saveAllPdfsToDrive(){
    if(!driveDir){ alert('Choose a Drive folder first.'); return; }
    if(!records.length){ alert('There are no saved purchase requests yet.'); return; }
    if(!confirm(`Save a PDF of all ${records.length} purchase request(s) into "${driveDir.name}/${DRIVE_PDF_DIR}"? Existing PDFs are overwritten.`)) return;
    if(!await driveHasPermission(true)){ showToast('Permission to the Drive folder was not given.', true); return; }
    const btn = document.getElementById('drivePdfAllBtn');
    if(btn) btn.disabled = true;
    let ok = 0, failed = 0, lastError = '';
    for(let i=0;i<records.length;i++){
      showToast(`Saving PDFs… ${i+1} of ${records.length}`, false);
      const res = await savePdfToDrive(records[i], false);
      if(res.ok) ok++; else { failed++; lastError = res.error; }
    }
    if(btn) btn.disabled = false;
    showToast(`${ok} PDF(s) saved to "${DRIVE_PDF_DIR}".` + (failed ? ` ${failed} failed: ${lastError}` : ''), failed > 0);
  }

  // Short note to tack onto the save / delete message.
  function driveNote(res){
    if(!res || res.skipped) return '';
    if(res.ok) return ' Backed up to Google Drive folder.';
    if(res.error === 'permission') return ' (Drive backup skipped: permission to the folder was not given.)';
    return ` (Drive backup failed: ${res.error})`;
  }

  async function renderDriveStatus(){
    const els = [document.getElementById('driveStatus'), document.getElementById('driveStatusForm')].filter(Boolean);
    const setBtn = document.getElementById('driveChooseBtn');
    const stopBtn = document.getElementById('driveStopBtn');
    let text, state;
    if(!driveSupported()){
      text = 'Automatic Drive backup needs Google Chrome or Microsoft Edge.';
      state = 'off';
    } else if(!driveDir){
      text = 'Automatic Drive backup: not set up.';
      state = 'off';
    } else {
      let last = null;
      try{ last = localStorage.getItem(DRIVE_LAST_KEY); }catch(e){}
      let granted = false;
      try{ granted = await driveDir.queryPermission({mode:'readwrite'}) === 'granted'; }catch(e){}
      text = `Automatic Drive backup: on, to folder "${driveDir.name}"` +
             (last ? ` · last backup ${new Date(last).toLocaleString()}` : '') +
             (granted ? '' : ' · the browser will ask for permission on your next save');
      state = granted ? 'on' : 'pending';
    }
    els.forEach(el=>{ el.textContent = text; el.dataset.state = state; });
    if(setBtn){
      setBtn.textContent = driveDir ? 'Change folder…' : 'Choose Drive folder…';
      setBtn.disabled = !driveSupported();
    }
    if(stopBtn) stopBtn.style.display = driveDir ? '' : 'none';
    const pdfAllBtn = document.getElementById('drivePdfAllBtn');
    if(pdfAllBtn) pdfAllBtn.style.display = driveDir ? '' : 'none';
  }

  function handleImportFile(e){
    const file = e.target.files && e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = function(evt){
      try{
        const data = JSON.parse(evt.target.result);
        if(!data || !Array.isArray(data.records)) throw new Error('This does not look like a valid backup file.');
        const backupAttachments = Array.isArray(data.attachments) ? data.attachments : [];

        const replace = !confirm(
          `This backup contains ${data.records.length} purchase request(s), exported ${data.exportedAt ? new Date(data.exportedAt).toLocaleString() : 'previously'}.\n\n` +
          `Click OK to MERGE it into your current data (recommended - existing records are kept, only new ones are added).\n` +
          `Click Cancel to REPLACE all current data with this backup instead.`
        );

        if(replace){
          if(!confirm('This will permanently REPLACE all current purchase requests with the contents of this backup. Continue?')) return;
          records = data.records;
          if(Array.isArray(data.fundClusters)) fundClusters = data.fundClusters;
          persistRecords(); persistFundClusters();
          idbReplaceAll(backupAttachments).then(()=>{
            alert(`Backup restored. ${records.length} purchase request(s) and ${backupAttachments.length} attachment(s) loaded.`);
            renderDashboard();
            renderReports();
          }).catch(err=>{
            alert(`Purchase requests were restored, but attachments could not be restored: ${err.message}`);
            renderDashboard();
            renderReports();
          }).then(()=> backupToDrive(true));
        } else {
          const existingIds = new Set(records.map(r=>r.id));
          let added = 0;
          const addedIds = new Set();
          data.records.forEach(r=>{
            if(!existingIds.has(r.id)){ records.push(r); added++; addedIds.add(r.id); }
          });
          if(Array.isArray(data.fundClusters)){
            data.fundClusters.forEach(fc=>{ if(!fundClusters.includes(fc)) fundClusters.push(fc); });
            persistFundClusters();
          }
          persistRecords();

          idbGetAll().then(existingAttachments=>{
            const existingAttIds = new Set(existingAttachments.map(a=>a.id));
            const toImport = backupAttachments.filter(a=> addedIds.has(a.prId) && !existingAttIds.has(a.id));
            return Promise.all(toImport.map(idbPut)).then(()=>toImport.length);
          }).then(importedCount=>{
            alert(`Import complete. ${added} new purchase request(s) added (${data.records.length - added} already existed and were skipped). ${importedCount} attachment(s) imported.`);
            renderDashboard();
            renderReports();
          }).catch(err=>{
            alert(`Import complete for records, but attachments could not be imported: ${err.message}`);
            renderDashboard();
            renderReports();
          }).then(()=> backupToDrive(true));
        }
      }catch(err){
        alert('Could not import this file: ' + err.message);
      }
    };
    reader.onloadend = function(){ e.target.value = ''; };
    reader.readAsText(file);
  }

  function dateStamp(){ return new Date().toISOString().slice(0,10); }

  /* ---------------- reports / analytics ---------------- */
  function officeSummary(){
    const map = {};
    records.forEach(r=>{
      const key = r.office || '(Unspecified)';
      if(!map[key]) map[key] = {office:key, count:0, total:0};
      map[key].count += 1;
      map[key].total += (r.total||0);
    });
    return Object.values(map).sort((a,b)=>b.total-a.total);
  }

  function statusSummary(){
    const statuses = ['Draft','Pending Approval','In BAC Review','PO Issued','Completed'];
    const map = {}; statuses.forEach(s=>map[s]=0);
    records.forEach(r=>{ map[r.status] = (map[r.status]||0)+1; });
    return map;
  }

  function renderReports(){
    const totalSpend = records.reduce((s,r)=>s+(r.total||0),0);
    const totalPRs = records.length;
    const completed = records.filter(r=>r.status==='Completed').length;
    const avg = totalPRs? totalSpend/totalPRs : 0;

    document.getElementById('statGrid').innerHTML = `
      <div class="stat-card accent"><div class="stat-lbl">Total Spend (all PRs)</div><div class="stat-val">${PESO(totalSpend)}</div></div>
      <div class="stat-card"><div class="stat-lbl">Total PRs Logged</div><div class="stat-val">${totalPRs}</div></div>
      <div class="stat-card"><div class="stat-lbl">Completed PRs</div><div class="stat-val">${completed}</div></div>
      <div class="stat-card"><div class="stat-lbl">Average PR Amount</div><div class="stat-val">${PESO(avg)}</div></div>
    `;

    const officeData = officeSummary();
    const summaryBody = document.getElementById('summaryBody');
    summaryBody.innerHTML = officeData.length ? officeData.map(o=>
      `<tr><td>${escHtml(o.office)}</td><td>${o.count}</td><td>${PESO(o.total)}</td></tr>`
    ).join('') : `<tr class="empty-row"><td colspan="3">No data yet &mdash; save a Purchase Request to see the summary.</td></tr>`;

    drawCharts(officeData, statusSummary());
  }

  function drawCharts(officeData, statusMap){
    if(typeof Chart === 'undefined') return;

    const officeCtx = document.getElementById('officeChart');
    if(charts.officeChart) charts.officeChart.destroy();
    charts.officeChart = new Chart(officeCtx, {
      type:'bar',
      data:{
        labels: officeData.map(o=>o.office),
        datasets:[{ label:'Total Spend (₱)', data: officeData.map(o=>o.total), backgroundColor:'#173453', borderRadius:4 }]
      },
      options:{
        responsive:true, maintainAspectRatio:false,
        plugins:{legend:{display:false}},
        scales:{ y:{ ticks:{ callback:v=>'₱'+Number(v).toLocaleString() } } }
      }
    });

    const statusCtx = document.getElementById('statusChart');
    if(charts.statusChart) charts.statusChart.destroy();
    const labels = Object.keys(statusMap);
    charts.statusChart = new Chart(statusCtx, {
      type:'doughnut',
      data:{
        labels,
        datasets:[{ data: Object.values(statusMap),
          backgroundColor:['#c9c2ac','#b8901f','#1e4a80','#1e6b3a','#173453'] }]
      },
      options:{ responsive:true, maintainAspectRatio:false }
    });
  }

  /* ---------------- printing (Appendix 60 layout) ---------------- */
  // The Form view has its own always-visible live preview pane (see
  // scheduleLivePreviewUpdate/updateLivePreview below), so printing from
  // there goes straight to the browser's print dialog - the person has
  // already been looking at exactly what will print.
  function printCurrentForm(){
    const data = collectFormData();
    if(data.items.every(it=>!it.description)){
      alert('Add at least one item before printing.');
      return;
    }
    renderPrintTemplate(data);
    window.print();
  }

  // Printing a saved record from the Dashboard, on the other hand, isn't
  // tied to the live pane (that record may not be the one currently loaded
  // in the form), so it still gets its own on-demand preview modal.
  function printPR(id){
    const rec = records.find(r=>r.id===id);
    if(!rec) return;
    openPrintPreview(rec);
  }

  function openPrintPreview(d){
    const html = renderPrintTemplate(d);
    document.getElementById('printPreviewBody').innerHTML = html;
    document.getElementById('printPreviewOverlay').classList.add('show');
  }
  function closePrintPreview(){
    document.getElementById('printPreviewOverlay').classList.remove('show');
  }
  function confirmPrintFromPreview(){
    window.print();
  }

  // Reproduces the official NRCP Appendix 60 layout cell-for-cell
  // (column widths and row/column merges taken directly from the agency's
  // source spreadsheet template), so the printed page matches the
  // government form exactly rather than an approximation of it.
  // Item rows are paginated at a fixed PAGE_SIZE rows per page (the
  // standard Appendix 60 row count) so every page - first or continuation -
  // keeps the same consistent grid, whether it's fully or partially filled.

  // Measures text with an offscreen canvas so long descriptions can be
  // wrapped to the *actual* rendered width of the Item Description column
  // instead of guessing a fixed character count.
  function measureCtx(){
    if(!measureCtx._ctx){
      measureCtx._ctx = document.createElement('canvas').getContext('2d');
    }
    return measureCtx._ctx;
  }
  // Inline styling in a description is plain-text markers: *bold* and
  // _italic_ (the WhatsApp/Slack convention). A marker only counts when it
  // hugs the text it styles and sits on a word boundary, so ordinary uses of
  // the characters stay exactly as typed: "5 * 3", "file_name_v2", "Note*".
  const isWordChar = ch => /[A-Za-z0-9]/.test(ch || '');
  function isStyleClosing(text, j, ch){
    return text[j] === ch && j > 0 && !/\s/.test(text[j-1]) && !isWordChar(text[j+1]);
  }
  function isStyleOpening(text, i, ch){
    if(text[i] !== ch || isWordChar(text[i-1])) return false;
    const next = text[i+1];
    if(next === undefined || /\s/.test(next) || next === ch) return false;
    for(let j = i + 2; j < text.length; j++) if(isStyleClosing(text, j, ch)) return true;
    return false; // never closed, so it's just a literal character
  }
  // -> [{text, bold, italic}, ...] with the markers themselves removed
  function parseInlineStyles(text){
    const runs = [];
    let bold = false, italic = false, buf = '';
    const flush = ()=>{ if(buf){ runs.push({text:buf, bold, italic}); buf = ''; } };
    for(let i = 0; i < text.length; i++){
      const ch = text[i];
      if(ch === '*' || ch === '_'){
        const on = ch === '*' ? bold : italic;
        if(on ? isStyleClosing(text, i, ch) : isStyleOpening(text, i, ch)){
          flush();
          if(ch === '*') bold = !bold; else italic = !italic;
          continue;
        }
      }
      buf += ch;
    }
    flush();
    return runs;
  }

  // Wraps one line of description text to a pixel width and returns one
  // ready-to-insert HTML string per wrapped line (text escaped, bold/italic
  // as <b>/<i>). Each word is measured in its own font, since bold and
  // italic glyphs are wider than regular ones.
  function wrapStyledToWidth(text, maxWidthPx){
    const ctx = measureCtx();
    const fontFor = (b, i)=> `${i ? 'italic ' : ''}${b ? '700' : '400'} 12.1px "Times New Roman", Times, serif`;
    const widthOf = (str, b, i)=>{ ctx.font = fontFor(b, i); return ctx.measureText(str).width; };

    // Any leading indent and bullet marker is held out of the wrapping and
    // re-applied afterwards: splitting on whitespace would otherwise discard
    // the indent entirely. Wrapped continuation lines get a blank prefix of
    // the same measured width, so they hang under the text rather than under
    // the bullet:   "• Processor: Intel i7,"
    //               "  10 cores, up to 5GHz"
    const prefix = (text.match(/^\s*(?:•\s+)?/) || [''])[0];
    const prefixWidth = widthOf(prefix, false, false);
    const bodyWidth = Math.max(maxWidthPx - prefixWidth, 40);
    let hanging = '';
    while(widthOf(hanging + ' ', false, false) <= prefixWidth) hanging += ' ';
    const spaceWidth = widthOf(' ', false, false);

    // group the styled runs into words (a word can span several runs, e.g.
    // "(*abc*)" is "(" + bold "abc" + ")")
    const words = [];
    let cur = [];
    parseInlineStyles(text.slice(prefix.length)).forEach(run=>{
      run.text.split(/(\s+)/).forEach(part=>{
        if(part === '') return;
        if(/^\s+$/.test(part)){ if(cur.length){ words.push(cur); cur = []; } }
        else cur.push({text:part, bold:run.bold, italic:run.italic});
      });
    });
    if(cur.length) words.push(cur);
    if(words.length === 0) return [prefix.trim() ? escHtml(prefix) : ''];

    const wordWidth = w => w.reduce((s, seg)=> s + widthOf(seg.text, seg.bold, seg.italic), 0);
    // hard-break a single "word" too long to ever fit on one line
    const breakWord = w =>{
      const chunks = [];
      let piece = [], pieceWidth = 0;
      w.forEach(seg=>{
        for(const ch of seg.text){
          const cw = widthOf(ch, seg.bold, seg.italic);
          if(piece.length && pieceWidth + cw > bodyWidth){ chunks.push(piece); piece = []; pieceWidth = 0; }
          const last = piece[piece.length-1];
          if(last && last.bold === seg.bold && last.italic === seg.italic) last.text += ch;
          else piece.push({text:ch, bold:seg.bold, italic:seg.italic});
          pieceWidth += cw;
        }
      });
      if(piece.length) chunks.push(piece);
      return chunks;
    };

    const lines = [];
    let line = [], lineWidth = 0;
    words.forEach(word=>{
      const ww = wordWidth(word);
      if(ww > bodyWidth){
        if(line.length){ lines.push(line); line = []; lineWidth = 0; }
        breakWord(word).forEach(chunk=> lines.push([chunk]));
        return;
      }
      const needed = line.length ? lineWidth + spaceWidth + ww : ww;
      if(line.length && needed > bodyWidth){ lines.push(line); line = [word]; lineWidth = ww; }
      else { line.push(word); lineWidth = needed; }
    });
    if(line.length) lines.push(line);

    const segHtml = seg =>{
      let h = escHtml(seg.text);
      if(seg.bold) h = `<b>${h}</b>`;
      if(seg.italic) h = `<i>${h}</i>`;
      return h;
    };
    return lines.map((l, i)=>
      escHtml(i === 0 ? prefix : hanging) + l.map(word=> word.map(segHtml).join('')).join(' ')
    );
  }

  // Flattens items into individual print rows: the first line of a
  // description (and any explicit newlines already split via paste) keeps
  // the item's stock no./unit/qty/cost; every wrapped overflow line becomes
  // its own blank-fielded continuation row directly beneath it, so nothing
  // is ever squeezed or wrapped inside a single cell.
  function buildPrintRows(realItems){
    // Usable text width of the Item Description column at print size (the
    // column is ~46% of the ~695px printable width, less cell padding, with
    // a little slack so a line never overflows into a second visual line).
    const DESC_COL_WIDTH_PX = 300;
    const rows = [];
    realItems.forEach(it=>{
      const paragraphs = String(it.description||'').split(/\r\n|\r|\n/);
      let lines = []; // ready-to-insert HTML, one entry per printed line
      paragraphs.forEach(p=>{
        if(p.trim()==='') { lines.push(''); return; }
        lines = lines.concat(wrapStyledToWidth(p, DESC_COL_WIDTH_PX));
      });
      if(lines.length===0) lines = [''];
      lines.forEach((ln, i)=>{
        rows.push(i===0 ? {
          stockNo: it.stockNo, unit: it.unit, descHtml: ln,
          qty: it.qty, unitCost: it.unitCost, qtyBlank: it.qtyBlank, costBlank: it.costBlank
        } : {
          stockNo:'', unit:'', descHtml: ln, qty:0, unitCost:0, qtyBlank:true, costBlank:true
        });
      });
    });
    return rows;
  }

  function renderPrintTemplate(d){
    const total = d.total ?? d.items.reduce((s,it)=>s+((it.qty||0)*(it.unitCost||0)),0);
    const money = n => Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2, maximumFractionDigits:2});
    const line = (v, w) => v ? escHtml(v) : `<span class="pt-blank" style="min-width:${w||70}px;">&nbsp;</span>`;

    // Print every row exactly as it appears in the editor - including
    // fully blank ones. Manually-added blank rows (via "+ Add Item Row")
    // are how filler/padding is now controlled, so they must always show
    // up in the printout rather than being silently filtered out.
    const realItems = d.items;
    const printRows = buildPrintRows(realItems);

    // Automatic page-height padding was removed: predicting how many rows
    // fit on a real physical page (across different browsers/printers)
    // proved unreliable and could push the footer/signature block onto an
    // almost-empty extra page. Filler rows are now fully manual - use the
    // "+ Add Item Row" button to add as many blank rows as you want a
    // page to look right in your own environment; whatever is in the
    // table is exactly what prints, with nothing added automatically.
    const fillerCount = 0;
    const fillerRowsHtml = '';

    // Backward-compatible blank check: records saved before the
    // qty/unitCost-blank tracking existed won't have qtyBlank/costBlank at
    // all. For those, fall back to treating an exact 0 as "was left blank"
    // rather than printing a spurious 0 / 0.00 on every row.
    const isHidden = (blankFlag, value) => {
      if(blankFlag === true) return true;
      if(blankFlag === false) return false;
      return !value; // legacy record, no flag: hide zero/empty
    };

    const itemRowsHtml = printRows.map(r => {
      const hideQty = isHidden(r.qtyBlank, r.qty);
      const hideCost = isHidden(r.costBlank, r.unitCost);
      return `
      <tr>
        <td>${escHtml(r.stockNo||'')}</td>
        <td class="center">${escHtml(r.unit||'')}</td>
        <td class="desc-cell">${r.descHtml||''}</td>
        <td class="center-num">${!hideQty ? Number(r.qty).toLocaleString() : ''}</td>
        <td class="right">${!hideCost ? money(r.unitCost) : ''}</td>
        <td class="right">${(!hideQty || !hideCost) ? money((r.qty||0)*(r.unitCost||0)) : ''}</td>
      </tr>`;
    }).join('');

    const gridTable = `
      <table class="pt-grid">
        <colgroup>
          <col style="width:11.2%"><col style="width:10.29%"><col style="width:47.42%">
          <col style="width:8.69%"><col style="width:13.13%"><col style="width:12.61%">
        </colgroup>
        <thead>
          <tr>
            <td class="head-cell">Stock/<br>Property No.</td>
            <td class="head-cell">Unit</td>
            <td class="head-cell">Item Description</td>
            <td class="head-cell">Quantity</td>
            <td class="head-cell">Unit Cost</td>
            <td class="head-cell">Total Cost</td>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
          ${fillerRowsHtml}
          <tr>
            <td></td><td></td>
            <td>Mode of Procurement: ${escHtml(d.mode||'')}</td>
            <td></td><td></td><td></td>
          </tr>
          <tr>
            <td></td><td></td>
            <td>Target Award Date: ${escHtml(formatDateMDY(d.awardDate))}</td>
            <td></td><td></td><td></td>
          </tr>
          <tr>
            <td></td><td></td>
            <td class="center bold">Total (VAT inclusive)</td>
            <td></td><td></td>
            <td class="right bold">${money(total)}</td>
          </tr>
          <tr>
            <td colspan="6"><span class="bold">Purpose:</span> ${escHtml(d.purpose||'')}</td>
          </tr>
        </tbody>
      </table>`;

    const html = `
      <p class="pt-appendix">Appendix 60</p>
      <p class="pt-title">PURCHASE REQUEST</p>
      <div class="pt-entity-row">
        <div><span class="lbl">Entity Name:</span><span class="val-strong">${escHtml(d.entity||'NATIONAL RESEARCH COUNCIL OF THE PHILIPPINES')}</span></div>
        <div><span class="lbl">Fund Cluster:</span> ${line(d.fundCluster,90)}</div>
      </div>

      <table class="pt-headinfo">
        <colgroup>
          <col style="width:11.2%"><col style="width:10.29%"><col style="width:47.42%">
          <col style="width:8.69%"><col style="width:13.13%"><col style="width:12.61%">
        </colgroup>
        <tbody>
          <tr>
            <td colspan="2">
              <span class="stack-line">Office/Section:</span>
              <span class="stack-line bold">${escHtml(d.office||'')}</span>
            </td>
            <td colspan="2">
              <span class="stack-line">PR No.: ${line(d.prNo,110)}</span>
              <span class="stack-line">Responsibility Center Code : ${line(d.rcc,90)}</span>
            </td>
            <td colspan="2" class="middle">Date: ${line(formatDateMDY(d.date),80)}</td>
          </tr>
          <tr>
            <td colspan="6" class="bold">Title: ${d.title ? escHtml(d.title) : ''}</td>
          </tr>
        </tbody>
      </table>

      ${gridTable}

      <table class="pt-sig">
        <colgroup>
          <col style="width:11.2%"><col style="width:26.6%"><col style="width:26.6%">
          <col style="width:35.6%">
        </colgroup>
        <tbody>
          <tr>
            <td></td>
            <td class="center sig-heading">Requested by:</td>
            <td colspan="2" class="center sig-heading">Approved by:</td>
          </tr>
          <tr class="sig-line">
            <td></td>
            <td></td>
            <td colspan="2"></td>
          </tr>
          <tr>
            <td class="sig-label">Signature :</td>
            <td></td>
            <td colspan="2"></td>
          </tr>
          <tr class="sig-printed-row">
            <td class="sig-label">Printed :</td>
            <td class="center sig-nowrap ${d.reqName ? 'role-name' : 'role-caps'}"><span class="name-overline">${escHtml(formatPrintedName(d.reqName || d.reqDesig || 'SECTION HEAD / CHIEF'))}</span></td>
            <td colspan="2" class="center sig-nowrap role-name"><span class="name-overline">${escHtml(formatPrintedName(d.appName || 'Brian S. Bantugan, Ph.D.'))}</span></td>
          </tr>
          <tr class="sig-desig-row">
            <td class="sig-label">Designation :</td>
            <td class="center sig-nowrap">${escHtml(d.reqDesig||'')}</td>
            <td colspan="2" class="center sig-nowrap">${escHtml(d.appDesig||'Executive Director III')}</td>
          </tr>
        </tbody>
      </table>
    `;
    document.getElementById('printTemplate').innerHTML = html;
    return html;
  }

  /* ---------------- helpers ---------------- */
  function escHtml(s){ return String(s??'').replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }
  function escAttr(s){ return escHtml(s).replace(/"/g,'&quot;'); }

  // Dates are stored/sorted internally as ISO "YYYY-MM-DD" (what <input
  // type=date> gives us), which sorts correctly as plain text. This only
  // reformats them to MM/DD/YYYY wherever a date is *displayed* to the user.
  function formatDateMDY(isoDate){
    if(!isoDate) return '';
    const m = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if(!m) return isoDate;
    const [, y, mo, d] = m;
    return `${mo}/${d}/${y}`;
  }

  // Printed names go in caps, but a professional designation/credential
  // after a comma (Ph.D., DPA, Ed.D., ...) keeps its own capitalization
  // rather than being forced upper-case too (e.g. "GERALDO S. PETILLA, DPA"
  // and "BRIAN S. BANTUGAN, Ph.D.", not "..., PH.D.").
  function formatPrintedName(name){
    if(!name) return '';
    const idx = name.indexOf(',');
    if(idx === -1) return name.toUpperCase();
    const namePart = name.slice(0, idx).toUpperCase();
    const suffixPart = name.slice(idx + 1).trim();
    return suffixPart ? `${namePart}, ${suffixPart}` : namePart;
  }

  // Fixed roster of PR requesters/approvers and their designations, per
  // NRCP office assignments. "Other" is always offered as a fallback for
  // anyone signing outside this list, or for older saved records.
  const REQUESTED_BY_OPTIONS = [
    {name:'Geraldo S. Petilla, DPA', desig:'Chief Administrative Officer, FAD'},
    {name:'Beverly Mae N. Dela Cruz', desig:'Chief Science Research Specialist, RDMD'},
    {name:'Joselito A. Carteciano', desig:'Chief Science Research Specialist, RIDD'},
  ];
  const APPROVED_BY_OPTIONS = [
    {name:'Brian S. Bantugan, Ph.D.', desig:'Executive Director III'},
    {name:'Geraldo S. Petilla, DPA', desig:'Officer-In-Charge, Chief Administrative Officer, FAD'},
    {name:'Beverly Mae N. Dela Cruz', desig:'Officer-In-Charge, Chief Science Research Specialist, RDMD'},
    {name:'Joselito A. Carteciano', desig:'Officer-In-Charge, Chief Science Research Specialist, RIDD'},
  ];

  function populatePersonSelect(selectId, options, selected){
    const sel = document.getElementById(selectId);
    const known = options.some(o=>o.name===selected);
    const opts = options.map(o=>`<option value="${escAttr(o.name)}" ${o.name===selected?'selected':''}>${escHtml(o.name)}</option>`).join('');
    sel.innerHTML = '<option value="">Select name&hellip;</option>' + opts +
      `<option value="__other__" ${(!known && selected) ? 'selected':''}>Other (type manually)&hellip;</option>`;
  }
  function populateReqNameSelect(selected){ populatePersonSelect('f_reqName', REQUESTED_BY_OPTIONS, selected); }
  function populateAppNameSelect(selected){ populatePersonSelect('f_appName', APPROVED_BY_OPTIONS, selected); }

  function handlePersonNameChange(selectId, otherId, desigId, options){
    const sel = document.getElementById(selectId);
    const otherInput = document.getElementById(otherId);
    if(sel.value === '__other__'){
      otherInput.style.display = 'block';
      otherInput.focus();
      document.getElementById(desigId).value = '';
    } else {
      otherInput.style.display = 'none';
      otherInput.value = '';
      const match = options.find(o=>o.name===sel.value);
      document.getElementById(desigId).value = match ? match.desig : '';
    }
  }
  function handleReqNameChange(){ handlePersonNameChange('f_reqName', 'f_reqNameOther', 'f_reqDesig', REQUESTED_BY_OPTIONS); }
  function handleAppNameChange(){ handlePersonNameChange('f_appName', 'f_appNameOther', 'f_appDesig', APPROVED_BY_OPTIONS); }

  function currentPersonNameValue(selectId, otherId){
    const sel = document.getElementById(selectId);
    if(sel.value === '__other__') return document.getElementById(otherId).value.trim();
    return sel.value;
  }
  function currentReqNameValue(){ return currentPersonNameValue('f_reqName', 'f_reqNameOther'); }
  function currentAppNameValue(){ return currentPersonNameValue('f_appName', 'f_appNameOther'); }

  // Loads a saved reqName/appName value into its select + "Other" fallback,
  // mirroring how the Office/Section field already handles unknown values.
  function loadPersonNameIntoForm(name, options, selectId, otherId, desigId, desigValue){
    const known = options.some(o=>o.name===name);
    if(name && !known){
      populatePersonSelect(selectId, options, '__other__');
      document.getElementById(otherId).style.display = 'block';
      document.getElementById(otherId).value = name;
    } else {
      populatePersonSelect(selectId, options, name||'');
      document.getElementById(otherId).style.display = 'none';
      document.getElementById(otherId).value = '';
    }
    document.getElementById(desigId).value = desigValue||'';
  }

  // Fixed toast notification, so a save/import result is visible even when
  // the user has scrolled well past the top banner.
  let toastTimer = null;
  function showToast(message, isError){
    const el = document.getElementById('toast');
    if(!el) return;
    el.textContent = message;
    el.className = 'toast show ' + (isError ? 'toast-err' : 'toast-ok');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=> el.classList.remove('show'), 4500);
  }

  return {
    init, switchTab, openViewInNewTab, addCatalogItem, showToast, handlePageMarginChange, chooseDriveFolder, stopDriveBackup, saveAllPdfsToDrive,addItemRow, insertItemRow, appendItemRow, removeItemRow, updateItem, autoGrow,
    moveItemRow, dragStart, dragOverRow, dropRow, handleDescPaste, handleUnitChange,
    formatDesc,
    autoGeneratePRNo, savePR, newPR, loadPRIntoForm, deletePR,
    renderDashboard, exportDashboardCSV, exportDashboardExcel, exportSummaryCSV,
    exportBackup, handleImportFile,
    printCurrentForm, printPR, handleFundClusterChange, handleOfficeChange,
    handleAttachFileInput, attachDragOver, attachDragLeave, attachDrop,
    removeAttachment, openAttachment, handleReqNameChange, handleAppNameChange,
    closePrintPreview, confirmPrintFromPreview
  };
})();

document.addEventListener('DOMContentLoaded', App.init);
