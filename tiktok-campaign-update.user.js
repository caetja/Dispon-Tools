// ==UserScript==
// @name         DISPON TikTok Campaign Update
// @namespace    https://seller-id.tokopedia.com/
// @version      1.3
// @description  Auto withdraw semua produk status Disetujui (force 100/halaman + tunggu proses selesai) · made by catja
// @author       catja
// @match        *://seller-id.tokopedia.com/promotion/campaign/detail/*
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @run-at       document-end
// @updateURL    https://raw.githubusercontent.com/caetja/Dispon-Tools/main/dispon-tiktok-campaign-update.user.js
// @downloadURL  https://raw.githubusercontent.com/caetja/Dispon-Tools/main/dispon-tiktok-campaign-update.user.js
// ==/UserScript==

(function () {
  "use strict";

  const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
  const pageDoc = pageWin.document || document;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let isRunning = false;
  let shouldStop = false;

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
      max-width: 540px;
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
      margin-bottom: 10px;
      font-size: 12px;
    }
    .dtc-field-row label {
      font-weight: 700;
      color: #334155;
      min-width: 145px;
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
      max-height: 165px;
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

  function appendLog(logEl, msg) {
    logEl.classList.add("active");
    const ts = new Date().toLocaleTimeString("id-ID", { hour12: false });
    logEl.innerHTML += `[${ts}] ${msg}<br/>`;
    logEl.scrollTop = logEl.scrollHeight;
  }

  function fireClick(el) {
    if (!el) return;
    ["pointerdown", "mousedown", "mouseup", "click"].forEach((type) => {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: pageWin }));
    });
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
    return null;
  }

  function countRows() {
    return pageDoc.querySelectorAll("table tbody tr").length;
  }

  function hasProcessingBanner() {
    const els = Array.from(pageDoc.querySelectorAll("div, span, p"));
    return els.some((el) => {
      if (el.closest("#dtc-backdrop")) return false;
      const t = (el.textContent || "").trim();
      return /sedang diproses|jangan mengajukan permintaan/i.test(t) && el.offsetParent !== null;
    });
  }

  async function waitForCondition(fn, timeoutMs = 8000, intervalMs = 250) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const res = fn();
      if (res) return res;
      await sleep(intervalMs);
    }
    return null;
  }

  function findPageSizeTrigger() {
    const triggers = Array.from(pageDoc.querySelectorAll("div, span, button")).filter((el) => {
      if (el.closest("#dtc-backdrop")) return false;
      const t = (el.textContent || "").trim();
      return /^(10|20|30|40|50|100)\s*\/\s*halaman$/i.test(t) && el.children.length <= 2 && el.offsetParent !== null;
    });
    return triggers[0] || null;
  }

  function findOption100() {
    const candidates = Array.from(pageDoc.querySelectorAll("li, div, span, option, [role='option']"));
    return candidates.find((el) => {
      if (el.closest("#dtc-backdrop")) return false;
      const t = (el.textContent || "").trim();
      const isMatch = /^100\s*\/\s*halaman$/i.test(t) && el.children.length <= 2 && el.offsetParent !== null;
      if (!isMatch) return false;
      // Hindari memilih trigger utama yang sudah ada di bawah tabel kalau bukan item dropdown terbuka
      const inDropdown = Boolean(
        el.closest(".arco-select-popup, .theme-arco-select-popup, .arco-dropdown, [role='listbox'], ul")
      );
      return inDropdown || el.tagName === "LI" || el.tagName === "OPTION";
    });
  }

  async function forcePageSize100(logEl) {
    const prevRows = countRows();
    for (let attempt = 1; attempt <= 4; attempt++) {
      const trigger = findPageSizeTrigger();
      if (!trigger) {
        await sleep(500);
        continue;
      }

      const txt = (trigger.textContent || "").trim();
      if (/^100\s*\/\s*halaman$/i.test(txt) && countRows() > 20) {
        return true;
      }

      trigger.scrollIntoView({ block: "center" });
      fireClick(trigger);
      await sleep(550);

      const opt100 = findOption100();
      if (opt100) {
        fireClick(opt100);
        appendLog(logEl, `Memaksa 100/halaman (percobaan ${attempt})...`);

        const updated = await waitForCondition(() => {
          const cur = findPageSizeTrigger();
          const curTxt = cur ? (cur.textContent || "").trim() : "";
          const rows = countRows();
          return /^100\s*\/\s*halaman$/i.test(curTxt) && (rows > prevRows || rows >= 25);
        }, 8000, 350);

        if (updated) {
          await sleep(1000);
          appendLog(logEl, `Aktif 100/halaman (${countRows()} baris).`);
          return true;
        }
      } else {
        fireClick(pageDoc.body);
      }
      await sleep(700);
    }

    appendLog(logEl, "Peringatan: gagal memastikan 100/halaman, lanjut dengan ukuran aktif.");
    return false;
  }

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
            <strong>Fungsi 1 — Auto Withdraw Force 100/Halaman</strong><br/>
            Selalu memaksa <b>100/halaman</b> sebelum tarik massal, menunggu banner proses selesai, centang <b>Select All</b>, klik <b>Penarikan Massal → Oke</b>.
          </div>

          <div class="dtc-field-row">
            <label for="dtc-delay">Jeda per batch (ms)</label>
            <input id="dtc-delay" class="dtc-input" type="number" min="2500" step="500" value="4000" />
          </div>

          <div class="dtc-field-row">
            <label for="dtc-retries">Max retry per batch</label>
            <input id="dtc-retries" class="dtc-input" type="number" min="1" max="15" value="8" />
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
    const retriesInput = pageDoc.getElementById("dtc-retries");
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
      if (isRunning) shouldStop = true;
      backdrop.classList.remove("active");
    }

    closeBtn.addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });

    stopBtn.addEventListener("click", () => {
      shouldStop = true;
      appendLog(logEl, "Perintah berhenti diterima...");
    });

    startBtn.addEventListener("click", async () => {
      if (isRunning) return;
      isRunning = true;
      shouldStop = false;
      logEl.innerHTML = "";
      startBtn.disabled = true;
      stopBtn.style.display = "block";

      const delayMs = Math.max(2500, Number(delayInput.value) || 4000);
      const maxRetries = Math.max(1, Math.min(15, Number(retriesInput.value) || 8));

      try {
        const approvedTab = findApprovedTab();
        if (approvedTab) {
          fireClick(approvedTab);
          appendLog(logEl, "Memilih tab 'Disetujui'...");
          await sleep(1400);
        }

        await forcePageSize100(logEl);

        const initialTotal = getApprovedCountFromTab();
        const estimatedTotal = initialTotal && initialTotal > 0 ? initialTotal : 0;
        if (initialTotal === 0) {
          setProgress(1, 1, "Tidak ada produk di tab Disetujui (0).");
          appendLog(logEl, "Selesai: Tab Disetujui sudah kosong.");
          return;
        }

        appendLog(logEl, `Terdeteksi ${estimatedTotal || "beberapa"} produk Disetujui.`);
        setProgress(0, estimatedTotal || 1, "Memulai penarikan massal...");

        let withdrawnBatch = 0;
        let consecutiveErrors = 0;
        let safetyLoops = 120;

        while (!shouldStop && safetyLoops-- > 0) {
          if (hasProcessingBanner()) {
            appendLog(logEl, "Menunggu banner 'sedang diproses' selesai...");
            await sleep(2500);
            continue;
          }

          const remaining = getApprovedCountFromTab();
          if (remaining === 0) {
            setProgress(estimatedTotal || 1, estimatedTotal || 1, "Selesai (0 tersisa)!");
            appendLog(logEl, "Semua produk Disetujui telah ditarik.");
            break;
          }

          if (remaining !== null && remaining > 20 && countRows() <= 20) {
            await forcePageSize100(logEl);
          }

          const rowCount = await waitForCondition(() => (countRows() > 0 ? countRows() : null), 7000, 300);
          if (!rowCount) {
            consecutiveErrors += 1;
            appendLog(logEl, `Baris belum muncul (retry ${consecutiveErrors}/${maxRetries})...`);
            await sleep(delayMs);
            if (consecutiveErrors >= maxRetries) break;
            continue;
          }

          const selectAllEl = getSelectAllCheckbox();
          if (!selectAllEl) {
            consecutiveErrors += 1;
            appendLog(logEl, `Checkbox Select All belum siap (retry ${consecutiveErrors}/${maxRetries})...`);
            await sleep(delayMs);
            if (consecutiveErrors >= maxRetries) break;
            continue;
          }

          fireClick(selectAllEl);
          await sleep(650);

          const withdrawBtn = await waitForCondition(
            () => {
              const btn = findButtonByText(/Penarikan\s+Massal/i);
              return btn && !btn.disabled && btn.getAttribute("aria-disabled") !== "true" ? btn : null;
            },
            5000,
            250
          );

          if (!withdrawBtn) {
            consecutiveErrors += 1;
            appendLog(logEl, `Tombol 'Penarikan Massal' belum aktif (retry ${consecutiveErrors}/${maxRetries})...`);
            await sleep(delayMs);
            if (consecutiveErrors >= maxRetries) break;
            continue;
          }

          fireClick(withdrawBtn);
          await sleep(750);

          const confirmBtn = await waitForCondition(() => {
            const modals = Array.from(pageDoc.querySelectorAll('[role="dialog"], .arco-modal, .theme-arco-modal'));
            for (const m of modals) {
              if (m.closest("#dtc-backdrop")) continue;
              const ok = findButtonByText(/^Oke$|^OK$|^Konfirmasi$/i, m);
              if (ok) return ok;
            }
            return findButtonByText(/^Oke$/i);
          }, 5000, 250);

          if (!confirmBtn) {
            consecutiveErrors += 1;
            appendLog(logEl, `Modal 'Oke' tidak muncul (retry ${consecutiveErrors}/${maxRetries})...`);
            await sleep(delayMs);
            if (consecutiveErrors >= maxRetries) break;
            continue;
          }

          fireClick(confirmBtn);
          consecutiveErrors = 0;
          withdrawnBatch += 1;

          const doneCount =
            estimatedTotal > 0 && remaining !== null
              ? Math.max(0, estimatedTotal - Math.max(0, remaining - rowCount))
              : withdrawnBatch;

          setProgress(
            estimatedTotal > 0 ? doneCount : withdrawnBatch,
            estimatedTotal > 0 ? estimatedTotal : withdrawnBatch + 1,
            `Batch #${withdrawnBatch} terkirim · jeda ${delayMs}ms`
          );
          appendLog(logEl, `Batch #${withdrawnBatch} OK (${rowCount} baris).`);

          await sleep(delayMs);
        }

        if (shouldStop) appendLog(logEl, "Dihentikan oleh pengguna.");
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
