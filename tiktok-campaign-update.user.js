// ==UserScript==
// @name         DISPON TikTok Campaign Withdraw
// @namespace    https://seller-id.tokopedia.com/
// @version      1.0
// @description  Auto withdraw semua produk status Disetujui dari Campaign TikTok/Tokopedia · made by catja
// @author       catja
// @match        *://seller-id.tokopedia.com/promotion/campaign/detail/*
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @run-at       document-end
// ==/UserScript==

(function () {
  "use strict";

  const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
  const pageDoc = pageWin.document || document;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let isRunning = false;
  let shouldStop = false;

  // --- CSS UI (Tema TikTok/Tokopedia Gelap-Teal senada dengan Seller Center) ---
  const css = `
    #dtc-backdrop {
      position: fixed;
      inset: 0;
      z-index: 999999;
      background: rgba(15, 23, 42, 0.48);
      backdrop-filter: blur(3px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    #dtc-backdrop.active { display: flex; }

    #dtc-modal {
      width: 100%;
      max-width: 520px;
      background: #ffffff;
      color: #1e293b;
      border-radius: 14px;
      border: 1px solid #d1fae5;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.2);
      padding: 18px 20px;
    }

    .dtc-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 12px;
      margin-bottom: 14px;
      border-bottom: 1px solid #e2e8f0;
    }
    .dtc-title {
      font-size: 15.5px;
      font-weight: 800;
      color: #0f766e;
    }
    .dtc-creator {
      display: inline-block;
      margin-top: 3px;
      padding: 1.5px 8px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      color: #0f766e;
      background: #ccfbf1;
      border: 1px solid #99f6e4;
    }
    .dtc-close {
      background: #f8fafc;
      color: #475569;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 5px 11px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .dtc-info-box {
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 12px;
      color: #115e59;
      margin-bottom: 14px;
      line-height: 1.45;
    }

    .dtc-field-row {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-bottom: 12px;
      font-size: 12px;
    }
    .dtc-field-row label {
      font-weight: 700;
      color: #334155;
      min-width: 110px;
    }
    .dtc-input {
      flex: 1;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 12.5px;
      color: #0f172a;
      outline: none;
    }
    .dtc-input:focus { border-color: #0d9488; }

    .dtc-progress-wrap {
      display: none;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 12px;
    }
    .dtc-progress-wrap.active { display: block; }
    .dtc-progress-meta {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      font-weight: 700;
      color: #0f766e;
      margin-bottom: 6px;
    }
    .dtc-progress-track {
      width: 100%;
      height: 8px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
    }
    .dtc-progress-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #0d9488, #14b8a6);
      border-radius: 999px;
      transition: width 0.25s ease;
    }

    .dtc-log {
      background: #0f172a;
      color: #e2e8f0;
      border-radius: 8px;
      padding: 9px 11px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      max-height: 140px;
      overflow-y: auto;
      line-height: 1.5;
      margin-bottom: 14px;
      display: none;
    }
    .dtc-log.active { display: block; }

    .dtc-actions {
      display: flex;
      gap: 9px;
    }
    .dtc-btn {
      flex: 1;
      border: none;
      border-radius: 9px;
      padding: 10px 14px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .dtc-btn-primary {
      background: #0d9488;
      color: #ffffff;
    }
    .dtc-btn-primary:hover:not(:disabled) { background: #0f766e; }
    .dtc-btn-danger {
      background: #ef4444;
      color: #ffffff;
      display: none;
    }
    .dtc-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  `;

  if (typeof GM_addStyle === "function") {
    GM_addStyle(css);
  } else {
    const st = pageDoc.createElement("style");
    st.textContent = css;
    pageDoc.head.appendChild(st);
  }

  // --- Helper Interaksi DOM ---
  function appendLog(logEl, msg) {
    logEl.classList.add("active");
    const ts = new Date().toLocaleTimeString("id-ID", { hour12: false });
    logEl.innerHTML += `[${ts}] ${msg}<br/>`;
    logEl.scrollTop = logEl.scrollHeight;
  }

  function findButtonByText(textRegex, root = pageDoc) {
    const btns = Array.from(root.querySelectorAll("button, [role='button']"));
    return btns.find((el) => {
      if (el.closest("#dtc-backdrop")) return false;
      const t = (el.textContent || "").trim();
      return textRegex.test(t) && el.offsetParent !== null;
    });
  }

  function findApprovedTab() {
    const els = Array.from(pageDoc.querySelectorAll("div, span, button, [role='tab']"));
    return els.find((el) => {
      if (el.closest("#dtc-backdrop")) return false;
      const t = (el.textContent || "").trim();
      return /^Disetujui(\s+\d+)?$/i.test(t) && el.children.length <= 2 && el.offsetParent !== null;
    });
  }

  function getApprovedCountFromTab() {
    const tab = findApprovedTab();
    if (!tab) return null;
    const m = (tab.textContent || "").match(/Disetujui\s+(\d+)/i);
    return m ? Number(m[1]) : null;
  }

  function getSelectAllCheckbox() {
    const thead = pageDoc.querySelector("table thead");
    if (thead) {
      const cb = thead.querySelector('input[type="checkbox"]');
      if (cb) return cb;
      const wrapper = thead.querySelector('[role="checkbox"], .arco-checkbox, .theme-arco-checkbox');
      if (wrapper) return wrapper;
    }
    const label = Array.from(pageDoc.querySelectorAll("th, div, span")).find((el) => {
      if (el.closest("#dtc-backdrop")) return false;
      const t = (el.textContent || "").trim();
      return /^Nama Produk$/i.test(t) && el.offsetParent !== null;
    });
    if (label && label.parentElement) {
      return label.parentElement.querySelector('input[type="checkbox"], [role="checkbox"], .arco-checkbox');
    }
    return null;
  }

  function countRowCheckboxes() {
    const rows = pageDoc.querySelectorAll("table tbody tr");
    if (rows.length > 0) return rows.length;
    return 0;
  }

  async function waitForCondition(fn, timeoutMs = 6000, intervalMs = 250) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const res = fn();
      if (res) return res;
      await sleep(intervalMs);
    }
    return null;
  }

  // --- UI Modal ---
  function initUi() {
    if (!pageDoc.body || pageDoc.getElementById("dtc-backdrop")) return;

    const html = `
      <div id="dtc-backdrop">
        <div id="dtc-modal">
          <div class="dtc-header">
            <div>
              <div class="dtc-title">DISPON TikTok Campaign Withdraw</div>
              <span class="dtc-creator">✦ made by catja</span>
            </div>
            <button id="dtc-close" class="dtc-close" type="button">Tutup</button>
          </div>

          <div class="dtc-info-box">
            <strong>Fungsi 1 — Auto Withdraw Semua PID "Disetujui"</strong><br/>
            Script otomatis pindah ke tab <b>Disetujui</b>, mencentang <b>Select All</b>, mengklik <b>Penarikan Massal → Oke</b>, lalu mengulang otomatis sampai semua halaman habis.
          </div>

          <div class="dtc-field-row">
            <label for="dtc-delay">Jeda per batch (ms)</label>
            <input id="dtc-delay" class="dtc-input" type="number" min="1000" step="500" value="2500" />
          </div>

          <div id="dtc-progress-wrap" class="dtc-progress-wrap">
            <div class="dtc-progress-meta">
              <span id="dtc-progress-label">Menyiapkan...</span>
              <span id="dtc-progress-pct">0%</span>
            </div>
            <div class="dtc-progress-track">
              <div id="dtc-progress-fill" class="dtc-progress-fill"></div>
            </div>
          </div>

          <div id="dtc-log" class="dtc-log"></div>

          <div class="dtc-actions">
            <button id="dtc-start-btn" class="dtc-btn dtc-btn-primary" type="button">Mulai Withdraw All</button>
            <button id="dtc-stop-btn" class="dtc-btn dtc-btn-danger" type="button">Berhenti</button>
          </div>
        </div>
      </div>
    `;

    pageDoc.body.insertAdjacentHTML("beforeend", html);

    const backdrop = pageDoc.getElementById("dtc-backdrop");
    const closeBtn = pageDoc.getElementById("dtc-close");
    const delayInput = pageDoc.getElementById("dtc-delay");
    const progressWrap = pageDoc.getElementById("dtc-progress-wrap");
    const progressLabel = pageDoc.getElementById("dtc-progress-label");
    const progressPct = pageDoc.getElementById("dtc-progress-pct");
    const progressFill = pageDoc.getElementById("dtc-progress-fill");
    const logEl = pageDoc.getElementById("dtc-log");
    const startBtn = pageDoc.getElementById("dtc-start-btn");
    const stopBtn = pageDoc.getElementById("dtc-stop-btn");

    function setProgress(done, total, label) {
      progressWrap.classList.add("active");
      const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
      progressFill.style.width = `${pct}%`;
      progressPct.textContent = `${pct}%`;
      if (label) progressLabel.textContent = label;
    }

    function openModal() {
      backdrop.classList.add("active");
    }

    function closeModal() {
      if (isRunning) {
        shouldStop = true;
      }
      backdrop.classList.remove("active");
    }

    closeBtn.addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });

    stopBtn.addEventListener("click", () => {
      shouldStop = true;
      appendLog(logEl, "Perintah berhenti diterima, menunggu batch aktif selesai...");
    });

    startBtn.addEventListener("click", async () => {
      if (isRunning) return;
      isRunning = true;
      shouldStop = false;
      logEl.innerHTML = "";
      startBtn.disabled = true;
      stopBtn.style.display = "block";

      const delayMs = Math.max(1000, Number(delayInput.value) || 2500);

      try {
        // 1. Pindah ke tab Disetujui
        const approvedTab = findApprovedTab();
        if (approvedTab) {
          approvedTab.click();
          appendLog(logEl, "Memilih tab 'Disetujui'...");
          await sleep(1200);
        }

        const initialTotal = getApprovedCountFromTab();
        const estimatedTotal = initialTotal && initialTotal > 0 ? initialTotal : 0;
        let withdrawnBatch = 0;

        if (initialTotal === 0) {
          setProgress(1, 1, "Tidak ada produk di tab Disetujui (0).");
          appendLog(logEl, "Selesai: Tab Disetujui sudah kosong (0 produk).");
          return;
        }

        appendLog(logEl, `Terdeteksi ${estimatedTotal || "beberapa"} produk status Disetujui.`);
        setProgress(0, estimatedTotal || 1, "Memulai penarikan massal...");

        let maxSafetyLoops = 50;
        while (!shouldStop && maxSafetyLoops-- > 0) {
          const remaining = getApprovedCountFromTab();
          if (remaining === 0) {
            appendLog(logEl, "Semua produk Disetujui telah ditarik (0 tersisa).");
            setProgress(estimatedTotal || 1, estimatedTotal || 1, "Selesai (0 tersisa)!");
            break;
          }

          const rowCount = countRowCheckboxes();
          if (rowCount === 0) {
            appendLog(logEl, "Tidak ada baris produk di halaman ini. Berhenti.");
            break;
          }

          // 2. Select All
          const selectAllEl = getSelectAllCheckbox();
          if (!selectAllEl) {
            appendLog(logEl, "Gagal menemukan checkbox 'Select All'. Berhenti.");
            break;
          }

          selectAllEl.click();
          await sleep(500);

          // 3. Klik tombol "Penarikan Massal"
          const withdrawBtn = await waitForCondition(
            () => {
              const btn = findButtonByText(/Penarikan\s+Massal/i);
              return btn && !btn.disabled && btn.getAttribute("aria-disabled") !== "true" ? btn : null;
            },
            4000
          );

          if (!withdrawBtn) {
            appendLog(logEl, "Tombol 'Penarikan Massal' tidak aktif/ditemukan. Coba ulang...");
            break;
          }

          withdrawBtn.click();
          await sleep(600);

          // 4. Klik tombol konfirmasi "Oke" di modal pop-up
          const confirmBtn = await waitForCondition(() => {
            const modals = Array.from(pageDoc.querySelectorAll('[role="dialog"], .arco-modal, .theme-arco-modal'));
            for (const m of modals) {
              if (m.closest("#dtc-backdrop")) continue;
              const ok = findButtonByText(/^Oke$|^OK$|^Konfirmasi$/i, m);
              if (ok) return ok;
            }
            return findButtonByText(/^Oke$/i);
          }, 5000);

          if (!confirmBtn) {
            appendLog(logEl, "Tombol konfirmasi 'Oke' tidak muncul. Berhenti.");
            break;
          }

          confirmBtn.click();
          withdrawnBatch += 1;

          const doneCount =
            estimatedTotal > 0 && remaining !== null
              ? Math.max(0, estimatedTotal - Math.max(0, remaining - rowCount))
              : withdrawnBatch;

          setProgress(
            estimatedTotal > 0 ? doneCount : withdrawnBatch,
            estimatedTotal > 0 ? estimatedTotal : withdrawnBatch + 1,
            `Batch #${withdrawnBatch} terkirim · menunggu refresh...`
          );
          appendLog(logEl, `Batch #${withdrawnBatch} dikonfirmasi (${rowCount} baris). Menunggu ${delayMs}ms...`);

          await sleep(delayMs);
        }

        if (shouldStop) {
          appendLog(logEl, "Proses dihentikan oleh pengguna.");
        }
      } catch (err) {
        appendLog(logEl, `Error: ${err.message}`);
      } finally {
        isRunning = false;
        shouldStop = false;
        startBtn.disabled = false;
        stopBtn.style.display = "none";
      }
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
      GM_registerMenuCommand("Buka DISPON TikTok Campaign Withdraw", openModal);
    }
  }

  initUi();
})();
