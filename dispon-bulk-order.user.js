// ==UserScript==
// @name         DISPON Bulk Order
// @namespace    https://vef-solution.com/
// @version      2.8
// @description  Bulk update Sales Order & cek status Sales Invoice + Order Status + Pick List massal di VEF · made by catja
// @author       catja
// @match        *://*.vef-solution.com/*
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @run-at       document-end
// @updateURL    https://raw.githubusercontent.com/caetja/Dispon-Tools/main/dispon-bulk-order.user.js
// @downloadURL  https://raw.githubusercontent.com/caetja/Dispon-Tools/main/dispon-bulk-order.user.js
// ==/UserScript==

(function () {
  "use strict";

  const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
  const pageDoc = pageWin.document || document;

  if (!pageWin.location.hostname.endsWith("vef-solution.com")) {
    return;
  }

  const customCss = `
    #boa-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(2, 6, 23, 0.72);
      backdrop-filter: blur(5px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 999999;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transition: opacity 0.2s ease, visibility 0.2s ease;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }

    #boa-backdrop.active {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
    }

    #boa-modal {
      background: #0f172a;
      width: 100%;
      max-width: 820px;
      max-height: 88vh;
      overflow-y: auto;
      border-radius: 14px;
      padding: 22px 24px;
      border: 1px solid #1e293b;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
      color: #f1f5f9;
      transform: translateY(10px) scale(0.985);
      transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    }

    #boa-backdrop.active #boa-modal {
      transform: translateY(0) scale(1);
    }

    .boa-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 14px;
      margin-bottom: 14px;
      border-bottom: 1px solid #1e293b;
    }

    .boa-title {
      font-size: 16px;
      font-weight: 700;
      color: #f8fafc;
    }

    .boa-creator-tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-top: 5px;
      padding: 1.5px 7px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: #f0f9ff;
      background: linear-gradient(90deg, rgba(56, 189, 248, 0.24), rgba(168, 85, 247, 0.26));
      border: 1px solid rgba(125, 211, 252, 0.45);
      box-shadow: 0 0 10px rgba(56, 189, 248, 0.16);
    }

    .boa-badge {
      background: rgba(99, 102, 241, 0.14);
      color: #a5b4fc;
      border: 1px solid rgba(99, 102, 241, 0.3);
      font-size: 11px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      transition: all 0.18s ease;
    }

    .boa-badge.si-mode {
      background: rgba(34, 211, 238, 0.14);
      color: #67e8f9;
      border-color: rgba(34, 211, 238, 0.35);
    }

    .boa-switcher-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 14px;
    }

    .boa-mode-card {
      text-align: left;
      background: #162033;
      border: 1px solid #283548;
      border-radius: 11px;
      padding: 12px 14px;
      color: #e2e8f0;
      cursor: pointer;
      transition: all 0.16s ease;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .boa-mode-card:hover {
      border-color: #475569;
      background: #19253b;
    }

    .boa-mode-card.active[data-tab="order"] {
      background: rgba(79, 70, 229, 0.18);
      border-color: #6366f1;
      box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2);
    }

    .boa-mode-card.active[data-tab="si"] {
      background: rgba(8, 145, 178, 0.18);
      border-color: #22d3ee;
      box-shadow: 0 0 0 2px rgba(34, 211, 238, 0.2);
    }

    .boa-mode-card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .boa-mode-card-title {
      font-size: 13.5px;
      font-weight: 700;
      color: #f8fafc;
    }

    .boa-mode-card-tag {
      font-size: 10px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 999px;
      background: #0f172a;
      color: #94a3b8;
      border: 1px solid #1e293b;
    }

    .boa-mode-card.active[data-tab="order"] .boa-mode-card-tag {
      color: #c7d2fe;
      border-color: rgba(129, 140, 248, 0.45);
      background: rgba(79, 70, 229, 0.28);
    }

    .boa-mode-card.active[data-tab="si"] .boa-mode-card-tag {
      color: #a5f3fc;
      border-color: rgba(34, 211, 238, 0.45);
      background: rgba(8, 145, 178, 0.28);
    }

    .boa-mode-card-desc {
      font-size: 11.5px;
      color: #94a3b8;
      line-height: 1.35;
    }

    .boa-label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: #cbd5e1;
      margin-bottom: 6px;
      text-transform: uppercase;
    }

    .boa-pill-count {
      background: #1e293b;
      color: #38bdf8;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      text-transform: none;
      letter-spacing: 0;
    }

    .boa-textarea,
    .boa-select {
      width: 100%;
      background: #162033;
      border: 1px solid #283548;
      border-radius: 9px;
      padding: 10px 12px;
      font-size: 13.5px;
      color: #f8fafc;
      box-sizing: border-box;
      outline: none;
      transition: border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
    }

    .boa-textarea {
      min-height: 92px;
      resize: vertical;
      line-height: 1.5;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    .boa-textarea::placeholder {
      color: #64748b;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }

    .boa-textarea:focus,
    .boa-select:focus {
      border-color: #6366f1;
      background: #19253b;
      box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.18);
    }

    .boa-field {
      margin-top: 14px;
    }

    .boa-field.hidden {
      display: none;
    }

    .boa-progress-wrap {
      background: #162033;
      border: 1px solid #1e293b;
      border-radius: 9px;
      opacity: 0;
      max-height: 0;
      overflow: hidden;
      padding: 0 12px;
      margin-top: 0;
      border-width: 0;
      transition: opacity 0.2s ease, max-height 0.25s ease, padding 0.2s ease, margin 0.2s ease, border-width 0.2s ease;
    }

    .boa-progress-wrap.active {
      opacity: 1;
      max-height: 90px;
      padding: 10px 12px;
      margin-top: 14px;
      border-width: 1px;
    }

    .boa-progress-bar-bg {
      width: 100%;
      height: 6px;
      background: #0f172a;
      border-radius: 999px;
      overflow: hidden;
      margin-top: 7px;
    }

    .boa-progress-bar-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #6366f1, #22d3ee);
      transition: width 0.25s ease;
    }

    .boa-progress-text {
      font-size: 12px;
      color: #cbd5e1;
      display: flex;
      justify-content: space-between;
    }

    .boa-result-box {
      margin-top: 14px;
      background: #162033;
      border: 1px solid #283548;
      border-radius: 9px;
      padding: 11px 12px;
      display: none;
      animation: boaFadeIn 0.2s ease;
    }

    .boa-result-box.active {
      display: block;
    }

    @keyframes boaFadeIn {
      from {
        opacity: 0;
        transform: translateY(4px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .boa-result-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
      font-size: 12px;
      font-weight: 600;
    }

    .boa-copy-btn {
      background: #1e293b;
      color: #38bdf8;
      border: 1px solid #334155;
      border-radius: 6px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease;
    }

    .boa-copy-btn:hover {
      background: #273549;
    }

    .boa-table-wrap {
      max-height: 195px;
      overflow: auto;
      border-radius: 7px;
      border: 1px solid #1e293b;
    }

    .boa-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }

    .boa-table th,
    .boa-table td {
      padding: 7px 10px;
      text-align: left;
      border-bottom: 1px solid #1e293b;
      white-space: nowrap;
      vertical-align: middle;
    }

    .boa-table th {
      background: #0f172a;
      color: #94a3b8;
      font-weight: 600;
      position: sticky;
      top: 0;
      z-index: 1;
    }

    .boa-sp-cell {
      color: #e2e8f0;
      cursor: help;
      text-decoration: underline dotted rgba(148, 163, 184, 0.55);
      text-underline-offset: 3px;
    }

    .boa-pick-active {
      color: #38bdf8;
      font-weight: 700;
    }

    .boa-pick-idle {
      color: #94a3b8;
    }

    .boa-row-fail {
      background: rgba(239, 68, 68, 0.12);
      color: #fca5a5;
    }

    .boa-status-fail {
      color: #f87171;
      font-weight: 700;
    }

    .boa-status-warn {
      color: #fbbf24;
      font-weight: 700;
    }

    .boa-status-ok {
      color: #4ade80;
      font-weight: 700;
    }

    .boa-actions {
      display: flex;
      gap: 10px;
      margin-top: 18px;
    }

    .boa-btn-primary {
      flex: 1;
      background: #4f46e5;
      color: #ffffff;
      border: none;
      border-radius: 9px;
      padding: 11px 16px;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, transform 0.1s ease;
    }

    .boa-btn-primary.si-btn {
      background: #0891b2;
    }

    .boa-btn-primary.si-btn:hover:not(:disabled) {
      background: #0e7490;
    }

    .boa-btn-primary:hover:not(:disabled) {
      background: #4338ca;
    }

    .boa-btn-primary:active:not(:disabled) {
      transform: scale(0.99);
    }

    .boa-btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .boa-btn-secondary {
      background: #1e293b;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 9px;
      padding: 11px 18px;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease;
    }

    .boa-btn-secondary:hover {
      background: #273549;
    }
  `;

  if (typeof GM_addStyle === "function") {
    GM_addStyle(customCss);
  } else {
    const styleEl = pageDoc.createElement("style");
    styleEl.textContent = customCss;
    pageDoc.head.appendChild(styleEl);
  }

  const modalHtml = `
    <div id="boa-backdrop">
      <div id="boa-modal">
        <div class="boa-header">
          <div>
            <div class="boa-title">DISPON Bulk Order</div>
            <span class="boa-creator-tag">✦ made by catja</span>
          </div>
          <div id="boa-mode-badge" class="boa-badge">Proses Order</div>
        </div>

        <div class="boa-switcher-grid" role="tablist" aria-label="Pilih mode fitur">
          <button id="boa-card-order" class="boa-mode-card active" type="button" data-tab="order">
            <div class="boa-mode-card-top">
              <span class="boa-mode-card-title">Proses Order</span>
              <span class="boa-mode-card-tag">4 Jenis</span>
            </div>
            <span class="boa-mode-card-desc">Update AWB, kurir & seller notes massal</span>
          </button>

          <button id="boa-card-si" class="boa-mode-card" type="button" data-tab="si">
            <div class="boa-mode-card-top">
              <span class="boa-mode-card-title">Cek Status SI</span>
              <span class="boa-mode-card-tag">Read Only</span>
            </div>
            <span class="boa-mode-card-desc">Cek status Sales Invoice & Pick List massal tanpa ubah order</span>
          </button>
        </div>

        <div id="boa-order-type-field" class="boa-field" style="margin-top: 0; margin-bottom: 13px;">
          <label class="boa-label" for="boa-mode">
            <span>Jenis Proses Order</span>
          </label>
          <select id="boa-mode" class="boa-select">
            <option value="" disabled selected>-- Pilih jenis proses --</option>
            <option value="shopee_instan">Shopee - Instan & Sameday</option>
            <option value="tts_instan">TTS - Instan & Sameday</option>
            <option value="tts_kurir_internal">TTS - Kurir Internal</option>
            <option value="tts_ambil_langsung">TTS - Ambil Customer Langsung</option>
          </select>
        </div>

        <label class="boa-label" for="boa-orders">
          <span>No Order</span>
          <span id="boa-order-count" class="boa-pill-count">0</span>
        </label>
        <textarea id="boa-orders" class="boa-textarea" placeholder="1 nomor order per baris"></textarea>

        <div id="boa-notes-field" class="boa-field">
          <label class="boa-label" for="boa-notes">
            <span>Seller Notes</span>
          </label>
          <textarea id="boa-notes" class="boa-textarea" style="min-height: 66px;" placeholder="Opsional"></textarea>
        </div>

        <div id="boa-progress-wrap" class="boa-progress-wrap">
          <div class="boa-progress-text">
            <span id="boa-progress-label">0 / 0</span>
            <span id="boa-progress-percent">0%</span>
          </div>
          <div class="boa-progress-bar-bg">
            <div id="boa-progress-fill" class="boa-progress-bar-fill"></div>
          </div>
        </div>

        <div id="boa-result-box" class="boa-result-box">
          <div class="boa-result-header">
            <span id="boa-result-summary">Hasil</span>
            <button id="boa-copy-failed-btn" class="boa-copy-btn" type="button">Salin Gagal</button>
          </div>
          <div class="boa-table-wrap">
            <table class="boa-table">
              <thead id="boa-result-thead"></thead>
              <tbody id="boa-result-tbody"></tbody>
            </table>
          </div>
        </div>

        <div class="boa-actions">
          <button id="boa-start-btn" class="boa-btn-primary">Proses</button>
          <button id="boa-cancel-btn" class="boa-btn-secondary">Tutup</button>
        </div>
      </div>
    </div>
  `;

  pageDoc.body.insertAdjacentHTML("beforeend", modalHtml);

  const backdrop = pageDoc.getElementById("boa-backdrop");
  const cardOrder = pageDoc.getElementById("boa-card-order");
  const cardSi = pageDoc.getElementById("boa-card-si");
  const orderTypeField = pageDoc.getElementById("boa-order-type-field");
  const modeSelect = pageDoc.getElementById("boa-mode");
  const modeBadge = pageDoc.getElementById("boa-mode-badge");
  const ordersInput = pageDoc.getElementById("boa-orders");
  const countLabel = pageDoc.getElementById("boa-order-count");
  const notesField = pageDoc.getElementById("boa-notes-field");
  const notesInput = pageDoc.getElementById("boa-notes");
  const progressWrap = pageDoc.getElementById("boa-progress-wrap");
  const progressLabel = pageDoc.getElementById("boa-progress-label");
  const progressPercent = pageDoc.getElementById("boa-progress-percent");
  const progressFill = pageDoc.getElementById("boa-progress-fill");
  const resultBox = pageDoc.getElementById("boa-result-box");
  const resultSummary = pageDoc.getElementById("boa-result-summary");
  const resultThead = pageDoc.getElementById("boa-result-thead");
  const resultTbody = pageDoc.getElementById("boa-result-tbody");
  const copyFailedBtn = pageDoc.getElementById("boa-copy-failed-btn");
  const startBtn = pageDoc.getElementById("boa-start-btn");
  const cancelBtn = pageDoc.getElementById("boa-cancel-btn");

  const ORDER_ID_FIELD = "no_online_order";
  const SALES_PERSON_FIELD = "sales_person";
  const CUSTOMER_FIELD = "customer";
  const COURIER_FIELD = "courier";
  const AWB_FIELD = "awb_no";
  const SELLER_NOTES_FIELD = "seller_notes";
  const MARKETPLACE_COURIER_FIELD = "marketplace_courier";
  const SI_ORDER_STATUS_FIELD = "order_status";
  const SO_ORDER_STATUS_FIELD = "order_status";

  const MODE_CONFIG = {
    shopee_instan: {
      badge: "Shopee - Instan & Sameday",
      marketplaceCourier: null
    },
    tts_instan: {
      badge: "TTS - Instan & Sameday",
      marketplaceCourier: null
    },
    tts_kurir_internal: {
      badge: "TTS - Kurir Internal",
      marketplaceCourier: "Kurir Internal"
    },
    tts_ambil_langsung: {
      badge: "TTS - Ambil Customer Langsung",
      marketplaceCourier: "Ambil Customer Langsung"
    }
  };

  let activeTab = "order";
  let lastFailedOrders = [];

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function updateCount() {
    const lines = ordersInput.value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    countLabel.textContent = `${lines.length}`;
    return lines;
  }

  function setProgress(current, total) {
    progressWrap.classList.add("active");
    const pct = total > 0 ? Math.round((current / total) * 100) : 0;
    progressLabel.textContent = `${current} / ${total}`;
    progressPercent.textContent = `${pct}%`;
    progressFill.style.width = `${pct}%`;
  }

  function clearResultsAndProgress() {
    progressWrap.classList.remove("active");
    progressLabel.textContent = "0 / 0";
    progressPercent.textContent = "0%";
    progressFill.style.width = "0%";

    resultBox.classList.remove("active");
    resultThead.innerHTML = "";
    resultTbody.innerHTML = "";
    resultSummary.textContent = "Hasil";
    lastFailedOrders = [];
    copyFailedBtn.style.display = "none";
  }

  function resetBatchState(clearInputs = true, resetTab = false) {
    if (clearInputs) {
      modeSelect.value = "";
      ordersInput.value = "";
      notesInput.value = "";
      updateCount();
      if (resetTab) {
        setActiveTab("order", false);
      }
    }
    clearResultsAndProgress();
  }

  function setActiveTab(tabName, clearPreviousData = true) {
    if (startBtn.disabled) return;

    activeTab = tabName === "si" ? "si" : "order";
    const isSi = activeTab === "si";

    cardOrder.classList.toggle("active", !isSi);
    cardSi.classList.toggle("active", isSi);

    orderTypeField.classList.toggle("hidden", isSi);
    notesField.classList.toggle("hidden", isSi);
    startBtn.classList.toggle("si-btn", isSi);
    modeBadge.classList.toggle("si-mode", isSi);

    if (clearPreviousData) {
      modeSelect.value = "";
      ordersInput.value = "";
      notesInput.value = "";
      updateCount();
      clearResultsAndProgress();
    }

    if (isSi) {
      modeBadge.textContent = "Cek Status";
      startBtn.textContent = "Cek Status";
    } else {
      const config = MODE_CONFIG[modeSelect.value];
      modeBadge.textContent = config ? config.badge : "Proses Order";
      startBtn.textContent = "Proses";
    }
  }

  cardOrder.addEventListener("click", () => setActiveTab("order", true));
  cardSi.addEventListener("click", () => setActiveTab("si", true));

  modeSelect.addEventListener("change", () => {
    if (activeTab === "order") {
      const config = MODE_CONFIG[modeSelect.value];
      modeBadge.textContent = config ? config.badge : "Proses Order";
    }
  });

  setActiveTab("order", false);

  function combineSiAndSoStatus(siStatus, soOrderStatus) {
    const cleanSo = soOrderStatus ? String(soOrderStatus).trim() : "";
    const isSpecialSo = /^(cancelled|unpaid)$/i.test(cleanSo);
    const isSiMissingOrFailed =
      !siStatus ||
      siStatus === "-" ||
      siStatus === "Tidak ditemukan" ||
      siStatus.startsWith("Gagal cek");

    if (isSpecialSo && isSiMissingOrFailed) {
      return cleanSo;
    }

    if (isSpecialSo) {
      return `${siStatus} · ${cleanSo}`;
    }

    return siStatus || cleanSo || "-";
  }

  function isCancelledOrUnpaid(text) {
    return /\b(cancelled|unpaid)\b/i.test(String(text || ""));
  }

  function getSiStatusColorClass(siText, isFail) {
    if (isFail || isCancelledOrUnpaid(siText)) {
      return "boa-status-fail";
    }
    if (/\bpending\b/i.test(siText)) {
      return "boa-status-warn";
    }
    if (/\b(to pick|to pack|completed)\b/i.test(siText)) {
      return "boa-status-ok";
    }
    return "";
  }

  function renderResultsTable(results, isSiCheck = false) {
    const failedList = results.filter((r) => r.status === "Gagal");
    const successCount = results.length - failedList.length;
    lastFailedOrders = failedList.map((r) => r.orderId);

    resultBox.classList.add("active");
    resultSummary.textContent = isSiCheck
      ? `${successCount} dicek · ${failedList.length} gagal`
      : `${successCount} berhasil · ${failedList.length} gagal`;
    copyFailedBtn.style.display = lastFailedOrders.length > 0 ? "inline-block" : "none";

    if (isSiCheck) {
      resultThead.innerHTML = `
        <tr>
          <th>No Order</th>
          <th>Sales Person</th>
          <th>Courier Name</th>
          <th>Status SI</th>
          <th>Status Pick List</th>
        </tr>
      `;

      const orderedRows = [...failedList, ...results.filter((r) => r.status !== "Gagal")];
      resultTbody.innerHTML = orderedRows
        .map((row) => {
          const isFail = row.status === "Gagal";
          const rowClass = isFail ? ' class="boa-row-fail"' : "";
          const salesPersonText = row.salesPerson || "-";
          const courierNameText = row.courierName || "-";
          const siText = isFail
            ? row.error || "Gagal"
            : combineSiAndSoStatus(row.siStatus, row.soOrderStatus);

          const isCancelledOrUnpaidRow = isCancelledOrUnpaid(siText) || isCancelledOrUnpaid(row.soOrderStatus);
          const siClass = getSiStatusColorClass(siText, isFail);

          const pickListText =
            isFail || isCancelledOrUnpaidRow ? "-" : row.pickListStatus || "Pick List";
          const isPicked = !isFail && !isCancelledOrUnpaidRow && /^\d+\s+Pick List$/i.test(pickListText);
          const pickClass = isPicked ? "boa-pick-active" : "boa-pick-idle";
          const customerTooltip = row.customerFull || "-";

          return `
            <tr${rowClass}>
              <td>${escapeHtml(row.orderId)}</td>
              <td class="boa-sp-cell" title="${escapeHtml(customerTooltip)}">${escapeHtml(salesPersonText)}</td>
              <td>${escapeHtml(courierNameText)}</td>
              <td class="${siClass}">${escapeHtml(siText)}</td>
              <td class="${pickClass}">${escapeHtml(pickListText)}</td>
            </tr>
          `;
        })
        .join("");
      return;
    }

    resultThead.innerHTML = `
      <tr>
        <th>No Order</th>
        <th>Sales Person</th>
        <th>Status</th>
        <th>Keterangan</th>
        <th>Status SI</th>
      </tr>
    `;

    const orderedRows = [...failedList, ...results.filter((r) => r.status !== "Gagal")];
    resultTbody.innerHTML = orderedRows
      .map((row) => {
        const isFail = row.status === "Gagal";
        const rowClass = isFail ? ' class="boa-row-fail"' : "";
        const badgeClass = isFail ? "boa-status-fail" : "boa-status-ok";
        const detail = isFail ? row.error : "-";
        const siText = combineSiAndSoStatus(row.siStatus, row.soOrderStatus);
        const siClass = getSiStatusColorClass(siText, false);
        const salesPersonText = row.salesPerson || "-";
        const customerTooltip = row.customerFull || "-";

        return `
          <tr${rowClass}>
            <td>${escapeHtml(row.orderId)}</td>
            <td class="boa-sp-cell" title="${escapeHtml(customerTooltip)}">${escapeHtml(salesPersonText)}</td>
            <td class="${badgeClass}">${escapeHtml(row.status)}</td>
            <td>${escapeHtml(detail)}</td>
            <td class="${siClass}">${escapeHtml(siText)}</td>
          </tr>
        `;
      })
      .join("");
  }

  copyFailedBtn.addEventListener("click", async function () {
    if (lastFailedOrders.length === 0) return;
    const textToCopy = lastFailedOrders.join("\n");
    try {
      await navigator.clipboard.writeText(textToCopy);
      copyFailedBtn.textContent = "Tersalin";
      setTimeout(() => {
        copyFailedBtn.textContent = "Salin Gagal";
      }, 1500);
    } catch {
      prompt("Salin nomor order yang gagal:", textToCopy);
    }
  });

  ordersInput.addEventListener("input", updateCount);

  function openBatchOrderModal() {
    backdrop.classList.add("active");
    updateCount();
    setTimeout(() => {
      if (activeTab === "order") {
        modeSelect.focus();
      } else {
        ordersInput.focus();
      }
    }, 120);
  }

  pageWin.openBatchOrderModal = openBatchOrderModal;
  window.openBatchOrderModal = openBatchOrderModal;

  if (typeof GM_registerMenuCommand === "function") {
    GM_registerMenuCommand("Buka DISPON Bulk Order", openBatchOrderModal);
  }

  function closeModal() {
    backdrop.classList.remove("active");
    if (!startBtn.disabled) {
      resetBatchState(true, true);
    }
  }

  cancelBtn.addEventListener("click", closeModal);

  function getCookieValue(name) {
    const match = pageDoc.cookie.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]*)"));
    return match ? decodeURIComponent(match[1]) : null;
  }

  async function getCsrfToken(forceFresh = false) {
    if (!forceFresh) {
      if (pageWin.csrf_token && String(pageWin.csrf_token).trim()) {
        return String(pageWin.csrf_token).trim();
      }
      if (pageWin.frappe && pageWin.frappe.csrf_token && String(pageWin.frappe.csrf_token).trim()) {
        return String(pageWin.frappe.csrf_token).trim();
      }
      if (window.csrf_token && String(window.csrf_token).trim()) {
        return String(window.csrf_token).trim();
      }
      const cookieToken = getCookieValue("csrf_token");
      if (cookieToken && cookieToken.trim()) {
        return cookieToken.trim();
      }
      const metaTag = pageDoc.querySelector('meta[name="csrf-token"]');
      if (metaTag && metaTag.getAttribute("content")) {
        return metaTag.getAttribute("content").trim();
      }
    }

    try {
      const res = await fetch("/api/method/frappe.sessions.get_csrf_token", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" }
      });

      if (res.ok) {
        const data = await res.json();
        if (data && data.message) {
          const freshToken = String(data.message).trim();
          if (pageWin.frappe) pageWin.frappe.csrf_token = freshToken;
          pageWin.csrf_token = freshToken;
          return freshToken;
        }
      }
    } catch (_) {}

    const fallbackCookie = getCookieValue("csrf_token");
    return fallbackCookie ? fallbackCookie.trim() : null;
  }

  function extractSiStatus(row) {
    if (!row) return null;
    return row[SI_ORDER_STATUS_FIELD] || row.status || null;
  }

  async function querySalesInvoiceRows(filterJson, includeCourier = true) {
    const fields = includeCourier
      ? ["name", SI_ORDER_STATUS_FIELD, COURIER_FIELD]
      : ["name", SI_ORDER_STATUS_FIELD];

    const url =
      `/api/resource/Sales Invoice?fields=${encodeURIComponent(JSON.stringify(fields))}` +
      `&filters=${encodeURIComponent(JSON.stringify(filterJson))}` +
      `&limit_page_length=5`;

    const res = await fetch(url, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" }
    });

    if (!res.ok && includeCourier) {
      return querySalesInvoiceRows(filterJson, false);
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const json = await res.json();
    return json.data || [];
  }

  async function getSalesInvoiceDetails(orderId, soDocName) {
    try {
      let rows = await querySalesInvoiceRows([[ORDER_ID_FIELD, "=", orderId]], true);
      if (rows.length === 0 && soDocName) {
        rows = await querySalesInvoiceRows([["sales_order", "=", soDocName]], true);
      }

      if (rows.length > 0) {
        const statusVal = extractSiStatus(rows[0]);
        const courierVal = rows[0][COURIER_FIELD] || null;
        return {
          siStatus: statusVal || "Tidak ditemukan",
          courierName: courierVal || null
        };
      }

      return { siStatus: "Tidak ditemukan", courierName: null };
    } catch (err) {
      return { siStatus: `Gagal cek (${err.message})`, courierName: null };
    }
  }

  async function getSalesInvoiceStatus(orderId, soDocName) {
    const info = await getSalesInvoiceDetails(orderId, soDocName);
    return info.siStatus;
  }

  async function fetchCourierSafe(orderId, soDocName) {
    const candidateFields = [COURIER_FIELD, MARKETPLACE_COURIER_FIELD];
    try {
      const url =
        `/api/resource/Sales Order?fields=${encodeURIComponent(JSON.stringify(["name", ...candidateFields]))}` +
        `&filters=${encodeURIComponent(JSON.stringify([[ORDER_ID_FIELD, "=", orderId]]))}` +
        `&limit_page_length=1`;
      const res = await fetch(url, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" }
      });
      if (res.ok) {
        const json = await res.json();
        const rows = json.data || [];
        if (rows.length > 0) {
          for (const field of candidateFields) {
            if (rows[0][field]) return String(rows[0][field]).trim();
          }
        }
      }
    } catch (_) {}

    if (soDocName) {
      try {
        const docRes = await fetch(`/api/resource/Sales Order/${encodeURIComponent(soDocName)}`, {
          method: "GET",
          credentials: "include",
          headers: { Accept: "application/json" }
        });
        if (docRes.ok) {
          const docJson = await docRes.json();
          const d = docJson.data || {};
          for (const field of candidateFields) {
            if (d[field]) return String(d[field]).trim();
          }
        }
      } catch (_) {}
    }

    return null;
  }

  async function prefetchPickListMap(candidates, csrfToken) {
    const uniqueList = [...new Set((candidates || []).map((v) => String(v || "").trim()).filter(Boolean))];
    const mapByToken = new Map();
    if (uniqueList.length === 0) return mapByToken;

    const headers = {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      Accept: "application/json"
    };
    if (csrfToken) {
      headers["X-Frappe-CSRF-Token"] = csrfToken;
    }

    for (let i = 0; i < uniqueList.length; i += 25) {
      const chunk = uniqueList.slice(i, i + 25);
      try {
        const params = new URLSearchParams();
        params.set("doctype", "Pick List");
        params.set("fields", JSON.stringify(["`tabPick List`.`name`", "`tabPick List Item`.`sales_order`"]));
        params.set("filters", JSON.stringify([["Pick List Item", "sales_order", "in", chunk]]));
        params.set("page_length", "200");

        const res = await fetch("/api/method/frappe.desk.reportview.get", {
          method: "POST",
          credentials: "include",
          headers,
          body: params.toString()
        });

        if (!res.ok) continue;
        const json = await res.json();
        const msg = json.message || {};
        const values = Array.isArray(msg.values) ? msg.values : [];

        for (const row of values) {
          if (!Array.isArray(row) || row.length < 2) continue;
          const plName = row[0] ? String(row[0]).trim() : "";
          const soRef = row[1] ? String(row[1]).trim() : "";
          if (!plName || !soRef) continue;
          if (!mapByToken.has(soRef)) {
            mapByToken.set(soRef, new Set());
          }
          mapByToken.get(soRef).add(plName);
        }
      } catch (_) {}
    }

    return mapByToken;
  }

  function resolvePickListFromMap(pickMap, orderId, soDocName) {
    const matched = new Set();
    for (const token of [orderId, soDocName]) {
      const key = token ? String(token).trim() : "";
      if (!key || !pickMap.has(key)) continue;
      for (const plName of pickMap.get(key)) {
        matched.add(plName);
      }
    }
    return matched.size > 0 ? `${matched.size} Pick List` : "Pick List";
  }

  async function fetchSalesOrderBasic(orderId, includeOrderStatus = false) {
    const fields = includeOrderStatus
      ? ["name", SALES_PERSON_FIELD, CUSTOMER_FIELD, SO_ORDER_STATUS_FIELD]
      : ["name", SALES_PERSON_FIELD, CUSTOMER_FIELD];

    const searchUrl =
      `/api/resource/Sales Order?fields=${encodeURIComponent(JSON.stringify(fields))}` +
      `&filters=${encodeURIComponent(JSON.stringify([[ORDER_ID_FIELD, "=", orderId]]))}` +
      `&limit_page_length=1`;

    const searchRes = await fetch(searchUrl, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" }
    });

    if (!searchRes.ok && includeOrderStatus) {
      return fetchSalesOrderBasic(orderId, false);
    }

    if (!searchRes.ok) {
      throw new Error(`Cari gagal (${searchRes.status})`);
    }

    const searchData = await searchRes.json();
    const docs = searchData.data || [];
    if (docs.length === 0) {
      throw new Error("Order tidak ditemukan");
    }

    const doc = docs[0];
    return {
      docName: doc.name,
      salesPerson: doc[SALES_PERSON_FIELD] || "-",
      customerFull: doc[CUSTOMER_FIELD] || "-",
      soOrderStatus: doc[SO_ORDER_STATUS_FIELD] || ""
    };
  }

  async function sendPutWithCsrfRetry(docName, payload) {
    let csrfToken = await getCsrfToken(false);

    for (let attempt = 0; attempt < 2; attempt++) {
      const headers = {
        "Content-Type": "application/json",
        Accept: "application/json"
      };

      if (csrfToken) {
        headers["X-Frappe-CSRF-Token"] = csrfToken;
      }

      const updateRes = await fetch(`/api/resource/Sales Order/${encodeURIComponent(docName)}`, {
        method: "PUT",
        credentials: "include",
        headers,
        body: JSON.stringify(payload)
      });

      if (updateRes.ok) {
        return;
      }

      const errText = await updateRes.text();
      const isCsrfError =
        updateRes.status === 400 &&
        (errText.includes("CSRFTokenError") || errText.toLowerCase().includes("csrf"));

      if (isCsrfError && attempt === 0) {
        csrfToken = await getCsrfToken(true);
        continue;
      }

      throw new Error(`Simpan gagal (${updateRes.status}): ${errText}`);
    }
  }

  async function updateSalesOrder(orderId, sellerNotes, modeKey) {
    const config = MODE_CONFIG[modeKey];
    if (!config) {
      throw new Error("Jenis proses belum dipilih");
    }

    const { docName, salesPerson, customerFull, soOrderStatus } = await fetchSalesOrderBasic(orderId, true);

    const payload = {
      [AWB_FIELD]: orderId
    };

    if (config.marketplaceCourier) {
      payload[MARKETPLACE_COURIER_FIELD] = config.marketplaceCourier;
    }

    if (sellerNotes && sellerNotes.length > 0) {
      payload[SELLER_NOTES_FIELD] = sellerNotes;
    }

    await sendPutWithCsrfRetry(docName, payload);

    await sleep(300);
    const siOrderStatus = await getSalesInvoiceStatus(orderId, docName);

    return {
      docName,
      salesPerson,
      customerFull,
      soOrderStatus,
      siOrderStatus
    };
  }

  startBtn.addEventListener("click", async function () {
    const isSiCheck = activeTab === "si";
    const modeKey = modeSelect.value;

    if (!isSiCheck && !modeKey) {
      alert("Pilih jenis proses terlebih dahulu.");
      modeSelect.focus();
      return;
    }

    const orders = updateCount();
    const notes = isSiCheck ? "" : notesInput.value.trim();

    if (orders.length === 0) {
      alert("Masukkan minimal 1 nomor order.");
      return;
    }

    startBtn.disabled = true;
    startBtn.textContent = isSiCheck ? "Mengecek..." : "Memproses...";
    resetBatchState(false, false);
    setProgress(0, orders.length);

    let completedCount = 0;

    if (isSiCheck) {
      const prelimRows = new Array(orders.length);
      const allPickCandidates = new Set(orders);
      const concurrency = 4;

      for (let i = 0; i < orders.length; i += concurrency) {
        const slice = orders.slice(i, i + concurrency);
        await Promise.all(
          slice.map(async (orderId, offset) => {
            const idx = i + offset;
            try {
              const basic = await fetchSalesOrderBasic(orderId, true);
              allPickCandidates.add(basic.docName);
              const [siInfo, soCourier] = await Promise.all([
                getSalesInvoiceDetails(orderId, basic.docName),
                fetchCourierSafe(orderId, basic.docName)
              ]);
              prelimRows[idx] = {
                ok: true,
                orderId,
                docName: basic.docName,
                salesPerson: basic.salesPerson,
                customerFull: basic.customerFull,
                soOrderStatus: basic.soOrderStatus,
                courierName: soCourier || siInfo.courierName || "-",
                siStatus: siInfo.siStatus
              };
            } catch (err) {
              const siOrderStatus = await getSalesInvoiceStatus(orderId, null);
              prelimRows[idx] = {
                ok: false,
                orderId,
                error: err.message,
                siStatus: siOrderStatus
              };
            }
            completedCount += 1;
            setProgress(completedCount, orders.length);
          })
        );
      }

      const csrfToken = await getCsrfToken(false);
      const pickMap = await prefetchPickListMap([...allPickCandidates], csrfToken);

      const results = prelimRows.map((item) => {
        if (!item.ok) {
          console.error(`[GAGAL] ${item.orderId}:`, item.error);
          return {
            orderId: item.orderId,
            salesPerson: "-",
            customerFull: "-",
            courierName: "-",
            soOrderStatus: "",
            pickListStatus: "-",
            status: "Gagal",
            error: item.error,
            siStatus: item.siStatus
          };
        }

        const finalSiDisplay = combineSiAndSoStatus(item.siStatus, item.soOrderStatus);
        const pickListStatus = isCancelledOrUnpaid(finalSiDisplay) || isCancelledOrUnpaid(item.soOrderStatus)
          ? "-"
          : resolvePickListFromMap(pickMap, item.orderId, item.docName);
        console.log(
          `[CEK STATUS SI] ${item.orderId} | SP: ${item.salesPerson} | Courier: ${item.courierName} | Cust: ${item.customerFull} -> ${item.docName} | Status: ${finalSiDisplay} | ${pickListStatus}`
        );

        return {
          orderId: item.orderId,
          salesPerson: item.salesPerson,
          customerFull: item.customerFull,
          courierName: item.courierName,
          soOrderStatus: item.soOrderStatus,
          status: "Tercek",
          docName: item.docName,
          siStatus: item.siStatus,
          pickListStatus
        };
      });

      renderResultsTable(results, true);
    } else {
      const results = [];
      for (let i = 0; i < orders.length; i++) {
        const orderId = orders[i];
        try {
          const { docName, salesPerson, customerFull, soOrderStatus, siOrderStatus } = await updateSalesOrder(orderId, notes, modeKey);
          console.log(`[OK] [${modeKey}] ${orderId} | SP: ${salesPerson} | Cust: ${customerFull} -> ${docName} | SI: ${siOrderStatus}`, { notes });
          results.push({ orderId, salesPerson, customerFull, soOrderStatus, status: "Berhasil", docName, siStatus: siOrderStatus });
        } catch (err) {
          console.error(`[GAGAL] ${orderId}:`, err.message);
          const siOrderStatus = await getSalesInvoiceStatus(orderId, null);
          results.push({
            orderId,
            salesPerson: "-",
            customerFull: "-",
            soOrderStatus: "",
            status: "Gagal",
            error: err.message,
            siStatus: siOrderStatus
          });
        }
        completedCount += 1;
        setProgress(completedCount, orders.length);
      }
      renderResultsTable(results, false);
    }

    startBtn.disabled = false;
    setActiveTab(activeTab, false);
  });

  function handleShortcutKeydown(e) {
    if (e.ctrlKey && e.shiftKey && e.key && e.key.toLowerCase() === "k") {
      e.preventDefault();
      e.stopPropagation();
      openBatchOrderModal();
    }
  }

  pageDoc.addEventListener("keydown", handleShortcutKeydown, true);
  if (pageDoc !== document) {
    document.addEventListener("keydown", handleShortcutKeydown, true);
  }
})();
