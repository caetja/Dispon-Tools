// ==UserScript==
// @name         DISPON Shopee Campaign Update
// @namespace    https://seller.shopee.co.id/
// @version      2.3
// @description  Sync Harga Co-Fund, Scan All Page & Take Down Campaign Shopee dengan progress bar · made by catja
// @author       catja
// @match        *://seller.shopee.co.id/portal/marketing/cmt-product/campaign/*
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @grant        unsafeWindow
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/caetja/Dispon-Tools/main/dispon-shopee-campaign-update.user.js
// @downloadURL  https://raw.githubusercontent.com/caetja/Dispon-Tools/main/dispon-shopee-campaign-update.user.js
// ==/UserScript==

(function () {
  "use strict";

  const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
  const pageDoc = pageWin.document || document;

  const THRESHOLD_SELISIH = 2000;
  const SHOPEE_PRICE_SCALE = 100000;
  const STORAGE_API_URL_KEY = "dispon_scu_webapp_url_v1";
  const DEFAULT_TAKEDOWN_REASON = "Ingin mengubah produk";

  const apiVariantsByModelId = new Map();
  let capturedSessionId = "";
  let capturedSpcCds = "";

  function extractSessionIdFromString(str) {
    if (!str) return "";
    const m = String(str).match(/\/session\/(\d+)/);
    return m ? m[1] : "";
  }

  function resolveSessionId(manualLink) {
    const fromManual = extractSessionIdFromString(manualLink);
    if (fromManual) return fromManual;

    const fromCurrentUrl = extractSessionIdFromString(pageWin.location.href || window.location.href);
    if (fromCurrentUrl) return fromCurrentUrl;

    return String(capturedSessionId || "").trim();
  }

  function getSpcCds() {
    if (capturedSpcCds) return capturedSpcCds;
    const match = (pageDoc.cookie || "").match(/(?:^|;\s*)SPC_CDS=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : "";
  }

  function mapNominateStatusLabel(rawStatus) {
    if (rawStatus === null || rawStatus === undefined || rawStatus === "") return "-";
    if (typeof rawStatus === "string") {
      const s = rawStatus.trim();
      if (!s) return "-";
      if (/approv|disetujui|active|online/i.test(s)) return "Disetujui";
      if (/reject|ditolak|declin/i.test(s)) return "Ditolak";
      if (/pend|review|menunggu/i.test(s)) return "Menunggu";
      return s;
    }
    const code = Number(rawStatus);
    if (code === 30 || code === 2 || code === 3) return "Disetujui";
    if (code === 1 || code === 10) return "Menunggu";
    if (code === 4 || code === 5 || code === 20) return "Ditolak";
    return String(rawStatus);
  }

  function parseShopeeScaledPrice(rawVal) {
    if (rawVal === null || rawVal === undefined) return NaN;
    const num = Number(String(rawVal).replace(/[^0-9.-]/g, ""));
    if (!Number.isFinite(num) || num <= 0) return NaN;
    return num >= 100000000 ? Math.round(num / SHOPEE_PRICE_SCALE) : Math.round(num);
  }

  function captureUrlMeta(reqUrl) {
    if (!reqUrl) return;
    try {
      const u = new URL(reqUrl, pageWin.location.origin);
      const cds = u.searchParams.get("SPC_CDS");
      if (cds) capturedSpcCds = cds;
    } catch (_) {}
  }

  function captureRequestPayloadMeta(rawBody) {
    if (!rawBody || typeof rawBody !== "string") return;
    try {
      const parsed = JSON.parse(rawBody);
      if (parsed && parsed.session_id) {
        capturedSessionId = String(parsed.session_id);
      }
    } catch (_) {}
  }

  function ingestShopeeApiPayload(jsonData) {
    if (!jsonData || typeof jsonData !== "object") return;

    const walkObj = (obj) => {
      if (!obj || typeof obj !== "object") return;
      if (Array.isArray(obj)) {
        for (let i = 0; i < obj.length; i++) walkObj(obj[i]);
        return;
      }

      if (obj.session_id) capturedSessionId = String(obj.session_id);

      const modelId = obj.model_id !== undefined && obj.model_id !== null ? String(obj.model_id).trim() : "";
      if (/^\d{6,}$/.test(modelId)) {
        const rawCampaign =
          obj.campaign_price ?? obj.seller_offer_price ?? obj.discount_price ?? obj.original_price;
        const campaignPrice = parseShopeeScaledPrice(rawCampaign);
        const rawNomStatus =
          obj.nominate_status ?? obj.status_text ?? obj.review_status ?? obj.entity_status ?? obj.status;

        const rawNomId =
          obj.nomination_id ??
          obj.nominated_id ??
          obj.entity_id ??
          (obj.id && String(obj.id) !== modelId ? obj.id : "");

        const existing = apiVariantsByModelId.get(modelId) || {};
        if (!Number.isNaN(campaignPrice)) {
          apiVariantsByModelId.set(modelId, {
            sku: modelId,
            nominationId: rawNomId ? String(rawNomId).trim() : existing.nominationId || "",
            campaignPrice,
            statusNominasi: mapNominateStatusLabel(rawNomStatus)
          });
        }
      }

      const keys = Object.keys(obj);
      for (let i = 0; i < keys.length; i++) {
        const val = obj[keys[i]];
        if (val && typeof val === "object") {
          walkObj(val);
        }
      }
    };

    walkObj(jsonData);
  }

  if (typeof pageWin.fetch === "function") {
    const origFetch = pageWin.fetch.bind(pageWin);
    pageWin.fetch = async function (...args) {
      try {
        const reqUrl = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
        captureUrlMeta(reqUrl);
        if (args[1] && args[1].body) {
          captureRequestPayloadMeta(args[1].body);
        }
      } catch (_) {}

      const res = await origFetch(...args);
      try {
        const reqUrl = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
        if (/nominated_entity_list|campaign.*list|product.*list/i.test(reqUrl)) {
          const clone = res.clone();
          clone
            .json()
            .then((data) => ingestShopeeApiPayload(data))
            .catch(() => {});
        }
      } catch (_) {}
      return res;
    };
  }

  if (pageWin.XMLHttpRequest && pageWin.XMLHttpRequest.prototype) {
    const origOpen = pageWin.XMLHttpRequest.prototype.open;
    const origSend = pageWin.XMLHttpRequest.prototype.send;

    pageWin.XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      this._dscuUrl = String(url || "");
      captureUrlMeta(this._dscuUrl);
      return origOpen.call(this, method, url, ...rest);
    };

    pageWin.XMLHttpRequest.prototype.send = function (...args) {
      if (args[0]) {
        captureRequestPayloadMeta(args[0]);
      }
      if (/nominated_entity_list|campaign.*list|product.*list/i.test(this._dscuUrl || "")) {
        this.addEventListener("load", function () {
          try {
            if (this.responseText) {
              ingestShopeeApiPayload(JSON.parse(this.responseText));
            }
          } catch (_) {}
        });
      }
      return origSend.apply(this, args);
    };
  }

  async function sendOptOutBatch(nominationIds, sessionId) {
    const spcCds = getSpcCds();
    const endpoint = spcCds
      ? `https://seller.shopee.co.id/api/mkt/cmt/nominated/opt_out?SPC_CDS=${encodeURIComponent(spcCds)}&SPC_CDS_VER=2`
      : `https://seller.shopee.co.id/api/mkt/cmt/nominated/opt_out?SPC_CDS_VER=2`;

    const payload = {
      session_id: String(sessionId),
      nomination_ids: nominationIds,
      reason: DEFAULT_TAKEDOWN_REASON
    };

    const resp = await pageWin.fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const json = await resp.json().catch(() => null);
    if (resp.ok && json && (json.code === 0 || json.error === 0 || json.message === "success" || json.msg === "success")) {
      return { ok: true, label: "Berhasil" };
    }
    const errLabel = json?.message || json?.msg || `HTTP ${resp.status}`;
    return { ok: false, label: `Gagal (${errLabel})` };
  }

  async function executeShopeeTakeDown(skusList, metaBySku, sessionId, onProgress) {
    const results = new Map();
    const validPairs = [];
    const total = skusList.length;
    let done = 0;

    for (const sku of skusList) {
      const meta = metaBySku.get(sku);
      if (meta && meta.nominationId) {
        validPairs.push({ sku, nomId: String(meta.nominationId) });
      } else {
        results.set(sku, "ID Kosong");
        done += 1;
        if (typeof onProgress === "function") onProgress(done, total, sku);
      }
    }

    if (validPairs.length === 0) {
      return results;
    }

    if (!sessionId) {
      for (const pair of validPairs) {
        results.set(pair.sku, "Session ID Kosong");
        done += 1;
        if (typeof onProgress === "function") onProgress(done, total, pair.sku);
      }
      return results;
    }

    // Proses per item/batch kecil agar progress bar bergerak nyata & stabil
    const chunkSize = 5;
    for (let i = 0; i < validPairs.length; i += chunkSize) {
      const chunk = validPairs.slice(i, i + chunkSize);
      const nomIds = chunk.map((x) => x.nomId);

      try {
        const res = await sendOptOutBatch(nomIds, sessionId);
        chunk.forEach((x) => results.set(x.sku, res.label));
      } catch (_) {
        chunk.forEach((x) => results.set(x.sku, "Error Network"));
      }

      done += chunk.length;
      if (typeof onProgress === "function") {
        onProgress(Math.min(done, total), total, chunk[chunk.length - 1].sku);
      }
    }

    return results;
  }

  function initUi() {
    if (!pageDoc.body || pageDoc.getElementById("dscu-backdrop")) return;

    const css = `
      #dscu-backdrop {
        position: fixed;
        inset: 0;
        z-index: 999999;
        background: rgba(15, 23, 42, 0.35);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 14px;
        font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }

      #dscu-backdrop.active {
        display: flex;
      }

      #dscu-modal {
        width: 100%;
        max-width: 1020px;
        max-height: 88vh;
        overflow-y: auto;
        background: #ffffff;
        color: #1e293b;
        border-radius: 14px;
        border: 1px solid #fed7aa;
        box-shadow: 0 18px 45px rgba(15, 23, 42, 0.18);
        padding: 16px 18px;
      }

      .dscu-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 9px 14px;
        margin-bottom: 11px;
        border-radius: 10px;
        background: #fff7ed;
        border: 1px solid #ffedd5;
      }

      .dscu-header-left {
        display: flex;
        align-items: center;
        gap: 9px;
        flex-wrap: wrap;
      }

      .dscu-title {
        margin: 0;
        font-size: 16px;
        font-weight: 800;
        color: #7c2d12;
      }

      .dscu-creator {
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 700;
        color: #9a3412;
        background: #ffedd5;
        border: 1px solid #fdba74;
      }

      .dscu-close {
        background: #ffffff;
        color: #7c2d12;
        border: 1px solid #fed7aa;
        border-radius: 7px;
        padding: 5px 11px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }

      .dscu-close:hover {
        background: #fff7ed;
      }

      .dscu-box {
        background: #fff7ed;
        border: 1px solid #ffedd5;
        border-radius: 10px;
        padding: 10px 13px;
        margin-bottom: 10px;
      }

      .dscu-field-group {
        margin-bottom: 8px;
      }

      .dscu-field-group:last-of-type {
        margin-bottom: 0;
      }

      .dscu-box-label {
        font-size: 11.5px;
        font-weight: 700;
        color: #7c2d12;
        margin-bottom: 4px;
        display: flex;
        justify-content: space-between;
      }

      .dscu-input-row {
        display: flex;
        gap: 7px;
        flex-wrap: wrap;
      }

      .dscu-input {
        flex: 1 1 320px;
        border: 1px solid #fed7aa;
        border-radius: 8px;
        background: #ffffff;
        color: #0f172a;
        font-size: 12px;
        padding: 6px 10px;
        outline: none;
      }

      .dscu-input:focus {
        border-color: #fb923c;
      }

      .dscu-btn {
        border: none;
        border-radius: 8px;
        padding: 6px 12px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }

      .dscu-btn-primary {
        background: #f97316;
        color: #ffffff;
      }

      .dscu-btn-soft {
        background: #ffffff;
        color: #9a3412;
        border: 1px solid #fed7aa;
      }

      .dscu-btn-danger {
        background: #ef4444;
        color: #ffffff;
      }

      .dscu-btn:disabled {
        opacity: 0.48;
        cursor: not-allowed;
      }

      .dscu-status {
        margin-top: 5px;
        font-size: 11.5px;
        color: #64748b;
        min-height: 15px;
      }

      .dscu-progress-wrap {
        display: none;
        background: #fff7ed;
        border: 1px solid #fed7aa;
        border-radius: 10px;
        padding: 8px 12px;
        margin-bottom: 10px;
      }

      .dscu-progress-wrap.active {
        display: block;
      }

      .dscu-progress-meta {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 11.5px;
        font-weight: 700;
        color: #7c2d12;
        margin-bottom: 5px;
      }

      .dscu-progress-track {
        width: 100%;
        height: 8px;
        background: #ffedd5;
        border-radius: 999px;
        overflow: hidden;
      }

      .dscu-progress-fill {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #f97316 0%, #ea580c 100%);
        border-radius: 999px;
        transition: width 0.2s ease;
      }

      .dscu-out-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 6px 2px 9px;
        font-size: 12px;
      }

      .dscu-stats {
        display: flex;
        align-items: center;
        gap: 12px;
        font-weight: 700;
        color: #334155;
      }

      .dscu-stat-same {
        color: #16a34a;
      }

      .dscu-stat-diff {
        color: #dc2626;
      }

      .dscu-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }

      .dscu-filter-group {
        display: inline-flex;
        background: #fff7ed;
        border: 1px solid #fed7aa;
        border-radius: 8px;
        padding: 2px;
        gap: 2px;
      }

      .dscu-filter-pill {
        border: none;
        background: transparent;
        color: #7c2d12;
        font-size: 11.5px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 6px;
        cursor: pointer;
      }

      .dscu-filter-pill.active {
        background: #ffffff;
        color: #ea580c;
        font-weight: 700;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
      }

      .dscu-table-wrap {
        max-height: 350px;
        overflow-y: auto;
        overflow-x: hidden;
        border: 1px solid #ffedd5;
        border-radius: 10px;
        background: #ffffff;
      }

      .dscu-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11.5px;
        table-layout: fixed;
      }

      .dscu-table th,
      .dscu-table td {
        padding: 6px 6px;
        border-bottom: 1px solid #fff7ed;
        text-align: left;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .dscu-table th {
        position: sticky;
        top: 0;
        background: #fff7ed;
        color: #7c2d12;
        font-weight: 700;
        border-bottom: 1px solid #ffedd5;
        z-index: 1;
      }

      .dscu-diff-pos {
        color: #16a34a;
        font-weight: 700;
      }

      .dscu-diff-neg {
        color: #dc2626;
        font-weight: 700;
      }

      .dscu-aksi-td {
        color: #dc2626;
        font-weight: 700;
      }

      .dscu-aksi-keep {
        color: #16a34a;
        font-weight: 700;
      }
    `;

    if (typeof GM_addStyle === "function") {
      GM_addStyle(css);
    } else {
      const s = pageDoc.createElement("style");
      s.textContent = css;
      pageDoc.head.appendChild(s);
    }

    const savedApiUrl = typeof GM_getValue === "function" ? GM_getValue(STORAGE_API_URL_KEY, "") : "";

    const html = `
      <div id="dscu-backdrop">
        <div id="dscu-modal">
          <div class="dscu-header">
            <div class="dscu-header-left">
              <h2 class="dscu-title">DISPON Shopee Campaign Update</h2>
              <span class="dscu-creator">✦ made by catja</span>
            </div>
            <button id="dscu-close" class="dscu-close" type="button">Tutup</button>
          </div>

          <div class="dscu-box">
            <div class="dscu-field-group">
              <div class="dscu-box-label">
                <span>URL Database</span>
                <span id="dscu-sku-count">0 Model ID</span>
              </div>
              <div class="dscu-input-row">
                <input id="dscu-url" class="dscu-input" type="url" placeholder="https://script.google.com/macros/s/.../exec" />
                <button id="dscu-sync-btn" class="dscu-btn dscu-btn-primary" type="button">Sync Now</button>
                <button id="dscu-all-pages-btn" class="dscu-btn dscu-btn-soft" type="button">Scan All Page</button>
              </div>
            </div>

            <div class="dscu-field-group">
              <div class="dscu-box-label">
                <span>Link Campaign</span>
              </div>
              <div class="dscu-input-row">
                <input id="dscu-campaign-link" class="dscu-input" type="url" placeholder="https://seller.shopee.co.id/portal/marketing/cmt-product/campaign/..." />
              </div>
            </div>

            <div id="dscu-status" class="dscu-status"></div>
          </div>

          <div id="dscu-progress-wrap" class="dscu-progress-wrap">
            <div class="dscu-progress-meta">
              <span id="dscu-progress-label">Memproses Take Down...</span>
              <span id="dscu-progress-pct">0% (0/0)</span>
            </div>
            <div class="dscu-progress-track">
              <div id="dscu-progress-fill" class="dscu-progress-fill"></div>
            </div>
          </div>

          <div id="dscu-out-bar" class="dscu-out-bar" style="display: none;">
            <div class="dscu-stats">
              <span id="dscu-same-stat" class="dscu-stat-same">Harga Sama: 0</span>
              <span id="dscu-diff-stat" class="dscu-stat-diff">Harga Beda: 0</span>
            </div>
            <div class="dscu-controls">
              <div class="dscu-filter-group" role="group" aria-label="Filter Aksi">
                <button class="dscu-filter-pill active" data-aksi="ALL" type="button">Semua</button>
                <button class="dscu-filter-pill" data-aksi="Take Down" type="button">Take Down</button>
                <button class="dscu-filter-pill" data-aksi="Keep" type="button">Keep</button>
              </div>
              <button id="dscu-td-btn" class="dscu-btn dscu-btn-danger" type="button" disabled>Take Down (0)</button>
            </div>
          </div>

          <div id="dscu-table-wrap" class="dscu-table-wrap" style="display: none;">
            <table class="dscu-table">
              <colgroup>
                <col style="width: 28px;" />
                <col style="width: 108px;" />
                <col style="width: 96px;" />
                <col style="width: 165px;" />
                <col style="width: 92px;" />
                <col style="width: 106px;" />
                <col style="width: 106px;" />
                <col style="width: 96px;" />
                <col style="width: 84px;" />
              </colgroup>
              <thead>
                <tr>
                  <th><input id="dscu-check-all" type="checkbox" title="Pilih baris tampil" /></th>
                  <th>Model ID</th>
                  <th>Kode VEF</th>
                  <th>Nama Produk</th>
                  <th>Status Nominasi</th>
                  <th>Harga Campaign</th>
                  <th>Harga Hari Ini</th>
                  <th>Selisih</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody id="dscu-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    pageDoc.body.insertAdjacentHTML("beforeend", html);

    const backdrop = pageDoc.getElementById("dscu-backdrop");
    const closeBtn = pageDoc.getElementById("dscu-close");
    const urlInput = pageDoc.getElementById("dscu-url");
    const campaignLinkInput = pageDoc.getElementById("dscu-campaign-link");
    const syncBtn = pageDoc.getElementById("dscu-sync-btn");
    const allPagesBtn = pageDoc.getElementById("dscu-all-pages-btn");
    const skuCountEl = pageDoc.getElementById("dscu-sku-count");
    const statusEl = pageDoc.getElementById("dscu-status");
    const progressWrap = pageDoc.getElementById("dscu-progress-wrap");
    const progressLabelEl = pageDoc.getElementById("dscu-progress-label");
    const progressPctEl = pageDoc.getElementById("dscu-progress-pct");
    const progressFillEl = pageDoc.getElementById("dscu-progress-fill");
    const outBar = pageDoc.getElementById("dscu-out-bar");
    const sameStatEl = pageDoc.getElementById("dscu-same-stat");
    const diffStatEl = pageDoc.getElementById("dscu-diff-stat");
    const filterPills = [...pageDoc.querySelectorAll(".dscu-filter-pill")];
    const tdBtn = pageDoc.getElementById("dscu-td-btn");
    const tableWrap = pageDoc.getElementById("dscu-table-wrap");
    const checkAllBox = pageDoc.getElementById("dscu-check-all");
    const tbody = pageDoc.getElementById("dscu-tbody");

    if (savedApiUrl) urlInput.value = savedApiUrl;

    let sheetMap = new Map();
    let allRows = [];
    let activeFilter = "ALL";
    const selectedSkus = new Set();
    const actionStatusBySku = new Map();

    function setProgress(done, total, text) {
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      progressWrap.classList.add("active");
      progressFillEl.style.width = `${pct}%`;
      progressPctEl.textContent = `${pct}% (${done}/${total})`;
      if (text) progressLabelEl.textContent = text;
    }

    function resetProgress() {
      progressWrap.classList.remove("active");
      progressFillEl.style.width = "0%";
      progressPctEl.textContent = "0% (0/0)";
      progressLabelEl.textContent = "Memproses Take Down...";
    }

    function escapeHtml(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function formatRp(num) {
      if (typeof num !== "number" || Number.isNaN(num)) return "-";
      return "Rp" + Math.round(num).toLocaleString("id-ID");
    }

    function fetchSheetData(url) {
      return new Promise((resolve, reject) => {
        if (typeof GM_xmlhttpRequest === "function") {
          GM_xmlhttpRequest({
            method: "GET",
            url,
            onload: (resp) => {
              if (resp.status < 200 || resp.status >= 300) {
                reject(new Error(`HTTP ${resp.status}`));
                return;
              }
              try {
                const data = JSON.parse(resp.responseText);
                if (!data || !data.ok || !Array.isArray(data.items)) {
                  reject(new Error(data?.error || "JSON tidak valid"));
                  return;
                }
                const map = new Map();
                for (let i = 0; i < data.items.length; i++) {
                  const row = data.items[i];
                  const sku = String(row.sku || "").trim();
                  if (!/^\d{6,}$/.test(sku)) continue;
                  const price =
                    row.todayPrice === null || row.todayPrice === undefined || row.todayPrice === ""
                      ? null
                      : Number(row.todayPrice);
                  const validPrice = typeof price === "number" && Number.isFinite(price) ? Math.round(price) : null;
                  map.set(sku, {
                    kodeVef: String(row.kodeVef || "").trim(),
                    namaProduk: String(row.namaProduk || "").trim(),
                    todayPrice: validPrice,
                    rawStatus: row.rawStatus || (validPrice !== null ? "OK" : "ERROR")
                  });
                }
                resolve(map);
              } catch (e) {
                reject(new Error(e.message));
              }
            },
            onerror: () => reject(new Error("Gagal terhubung ke URL"))
          });
        } else {
          fetch(url, { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
            .then((data) => {
              if (!data || !data.ok || !Array.isArray(data.items)) {
                throw new Error(data?.error || "JSON tidak valid");
              }
              const map = new Map();
              for (let i = 0; i < data.items.length; i++) {
                const row = data.items[i];
                const sku = String(row.sku || "").trim();
                if (!/^\d{6,}$/.test(sku)) continue;
                const price =
                  row.todayPrice === null || row.todayPrice === undefined || row.todayPrice === ""
                    ? null
                    : Number(row.todayPrice);
                const validPrice = typeof price === "number" && Number.isFinite(price) ? Math.round(price) : null;
                map.set(sku, {
                  kodeVef: String(row.kodeVef || "").trim(),
                  namaProduk: String(row.namaProduk || "").trim(),
                  todayPrice: validPrice,
                  rawStatus: row.rawStatus || (validPrice !== null ? "OK" : "ERROR")
                });
              }
              resolve(map);
            })
            .catch(reject);
        }
      });
    }

    urlInput.addEventListener("change", () => {
      if (typeof GM_setValue === "function") {
        GM_setValue(STORAGE_API_URL_KEY, urlInput.value.trim());
      }
    });

    function buildComparisons(map) {
      const rows = [];
      let sameCount = 0;
      let diffCount = 0;

      apiVariantsByModelId.forEach((v, sku) => {
        const entry = map.get(sku);
        const hasToday = entry && typeof entry.todayPrice === "number" && !Number.isNaN(entry.todayPrice);
        const hasCampaign = typeof v.campaignPrice === "number" && !Number.isNaN(v.campaignPrice);

        let todayText = entry?.rawStatus || "-";
        let diffText = "-";
        let diffClass = "";
        let aksi = "Keep";

        if (hasToday) {
          todayText = formatRp(entry.todayPrice);
        }

        if (hasToday && hasCampaign) {
          const diff = v.campaignPrice - entry.todayPrice;
          diffText = (diff > 0 ? "+" : "") + formatRp(diff);
          if (diff > 0) diffClass = "dscu-diff-pos";
          else if (diff < 0) diffClass = "dscu-diff-neg";

          if (Math.abs(diff) > THRESHOLD_SELISIH) {
            aksi = "Take Down";
            diffCount += 1;
          } else {
            aksi = "Keep";
            sameCount += 1;
          }
        } else {
          sameCount += 1;
        }

        rows.push({
          sku,
          kodeVef: entry?.kodeVef || "-",
          namaProduk: entry?.namaProduk || "-",
          statusNominasi: v.statusNominasi || "-",
          campaignPrice: v.campaignPrice,
          todayText,
          diffText,
          diffClass,
          aksi
        });
      });

      sameStatEl.textContent = `Harga Sama: ${sameCount}`;
      diffStatEl.textContent = `Harga Beda: ${diffCount}`;
      return rows;
    }

    function updateTdButton() {
      tdBtn.textContent = `Take Down (${selectedSkus.size})`;
      tdBtn.disabled = selectedSkus.size === 0;
    }

    function renderTable() {
      const filtered = activeFilter === "ALL" ? allRows : allRows.filter((r) => r.aksi === activeFilter);

      tbody.innerHTML = filtered
        .map((r) => {
          const checked = selectedSkus.has(r.sku) ? "checked" : "";
          const overridden = actionStatusBySku.get(r.sku);
          const actionText = overridden || r.aksi;
          const isOk = overridden === "Berhasil";
          const aksiClass = isOk
            ? "dscu-aksi-keep"
            : r.aksi === "Take Down"
              ? "dscu-aksi-td"
              : "dscu-aksi-keep";

          return `
            <tr>
              <td><input class="dscu-cb" type="checkbox" data-sku="${escapeHtml(r.sku)}" ${checked} /></td>
              <td title="${escapeHtml(r.sku)}"><strong>${escapeHtml(r.sku)}</strong></td>
              <td title="${escapeHtml(r.kodeVef)}">${escapeHtml(r.kodeVef)}</td>
              <td title="${escapeHtml(r.namaProduk)}">${escapeHtml(r.namaProduk)}</td>
              <td title="${escapeHtml(r.statusNominasi)}">${escapeHtml(r.statusNominasi)}</td>
              <td title="${formatRp(r.campaignPrice)}">${formatRp(r.campaignPrice)}</td>
              <td title="${escapeHtml(r.todayText)}">${escapeHtml(r.todayText)}</td>
              <td class="${escapeHtml(r.diffClass)}" title="${escapeHtml(r.diffText)}">${escapeHtml(r.diffText)}</td>
              <td class="${aksiClass}" title="${escapeHtml(actionText)}">${escapeHtml(actionText)}</td>
            </tr>
          `;
        })
        .join("");

      const cbs = [...tbody.querySelectorAll(".dscu-cb")];
      cbs.forEach((cb) => {
        cb.addEventListener("change", () => {
          const sku = cb.getAttribute("data-sku");
          if (cb.checked) selectedSkus.add(sku);
          else selectedSkus.delete(sku);
          updateTdButton();
          checkAllBox.checked = cbs.length > 0 && cbs.every((x) => x.checked);
        });
      });

      checkAllBox.checked = cbs.length > 0 && cbs.every((x) => x.checked);
      outBar.style.display = "flex";
      tableWrap.style.display = "block";
      updateTdButton();
    }

    checkAllBox.addEventListener("change", () => {
      const cbs = [...tbody.querySelectorAll(".dscu-cb")];
      cbs.forEach((cb) => {
        cb.checked = checkAllBox.checked;
        const sku = cb.getAttribute("data-sku");
        if (checkAllBox.checked) selectedSkus.add(sku);
        else selectedSkus.delete(sku);
      });
      updateTdButton();
    });

    filterPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        filterPills.forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        activeFilter = pill.getAttribute("data-aksi") || "ALL";
        renderTable();
      });
    });

    async function runSyncAndCompare(showAlertIfEmpty = true) {
      const url = urlInput.value.trim();
      if (!url) {
        if (showAlertIfEmpty) statusEl.textContent = "Masukkan URL Database terlebih dahulu.";
        return;
      }
      if (typeof GM_setValue === "function") {
        GM_setValue(STORAGE_API_URL_KEY, url);
      }

      resetProgress();
      syncBtn.disabled = true;
      syncBtn.textContent = "Syncing...";
      statusEl.textContent = "Menyinkronkan data...";

      try {
        sheetMap = await fetchSheetData(url);
        skuCountEl.textContent = `${sheetMap.size} Model ID`;
        allRows = buildComparisons(sheetMap);
        renderTable();
        statusEl.textContent = `Total Model ID terbaca: ${allRows.length}`;
      } catch (err) {
        statusEl.textContent = `Gagal sync: ${err.message}`;
      } finally {
        syncBtn.disabled = false;
        syncBtn.textContent = "Sync Now";
      }
    }

    syncBtn.addEventListener("click", () => runSyncAndCompare(true));

    allPagesBtn.addEventListener("click", async () => {
      const prevOpen = backdrop.classList.contains("active");
      backdrop.classList.remove("active");
      allPagesBtn.disabled = true;

      try {
        const visitedPages = new Set();
        for (let step = 0; step < 25; step++) {
          const pageButtons = [...pageDoc.querySelectorAll("button, li, a")].filter((el) => {
            if (el.closest("#dscu-backdrop")) return false;
            const t = (el.textContent || "").trim();
            return /^\d+$/.test(t) && Number(t) >= 1 && Number(t) <= 50;
          });

          const nextBtn = pageButtons.find((btn) => {
            const num = Number((btn.textContent || "").trim());
            const isActive =
              btn.getAttribute("aria-current") === "page" ||
              /active|selected|current/i.test(btn.className || "");
            return !isActive && !visitedPages.has(num);
          });

          if (!nextBtn) break;
          const targetNum = Number((nextBtn.textContent || "").trim());
          visitedPages.add(targetNum);
          nextBtn.click();
          await new Promise((r) => setTimeout(r, 900));
        }
      } finally {
        allPagesBtn.disabled = false;
        if (prevOpen) backdrop.classList.add("active");
      }

      if (sheetMap.size > 0) {
        allRows = buildComparisons(sheetMap);
        renderTable();
        statusEl.textContent = `Scan all page selesai: ${allRows.length} Model ID`;
      } else {
        await runSyncAndCompare(false);
      }
    });

    tdBtn.addEventListener("click", async () => {
      if (selectedSkus.size === 0) return;
      const list = [...selectedSkus];
      const sessionId = resolveSessionId(campaignLinkInput.value.trim());

      tdBtn.disabled = true;
      tdBtn.textContent = "Processing...";
      setProgress(0, list.length, `Memproses Take Down (${list.length} Model ID)...`);
      statusEl.textContent = "";

      const resMap = await executeShopeeTakeDown(list, apiVariantsByModelId, sessionId, (done, total, lastSku) => {
        setProgress(done, total, `Take Down Model ID ${lastSku}...`);
      });

      let okCount = 0;
      resMap.forEach((st, sku) => {
        actionStatusBySku.set(sku, st);
        if (st === "Berhasil") okCount += 1;
      });

      setProgress(list.length, list.length, `Selesai: ${okCount}/${list.length} berhasil`);
      selectedSkus.clear();
      renderTable();
      statusEl.textContent = `Take Down selesai: ${okCount}/${list.length} berhasil`;
    });

    function clearSessionData() {
      sheetMap = new Map();
      allRows = [];
      selectedSkus.clear();
      actionStatusBySku.clear();
      activeFilter = "ALL";
      filterPills.forEach((p, idx) => p.classList.toggle("active", idx === 0));
      tbody.innerHTML = "";
      outBar.style.display = "none";
      tableWrap.style.display = "none";
      checkAllBox.checked = false;
      skuCountEl.textContent = "0 Model ID";
      statusEl.textContent = "";
      resetProgress();
      updateTdButton();
    }

    function openModal() {
      clearSessionData();
      campaignLinkInput.value = pageWin.location.href || window.location.href || "";
      backdrop.classList.add("active");
    }

    function closeModal() {
      backdrop.classList.remove("active");
      clearSessionData();
    }

    closeBtn.addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });

    pageDoc.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.shiftKey && String(e.key || "").toUpperCase() === "K") {
        e.preventDefault();
        if (backdrop.classList.contains("active")) closeModal();
        else openModal();
      } else if (e.key === "Escape" && backdrop.classList.contains("active")) {
        closeModal();
      }
    });

    if (typeof GM_registerMenuCommand === "function") {
      GM_registerMenuCommand("Buka DISPON Shopee Campaign Update", openModal);
    }
  }

  if (pageDoc.readyState === "loading") {
    pageDoc.addEventListener("DOMContentLoaded", initUi);
  } else {
    initUi();
  }
})();
