/**
 * Controlador principal del CV Web Interactivo de Gustavo Barillas.
 * Gestiona: pestañas (CV 1 página / Certificaciones por escuela), filtros por bloque y área,
 * cambio automático ES/EN, variantes (Principal / Backend / Soporte TI),
 * botón de WhatsApp dinámico, modal lightbox de fotografía, copia rápida de correo
 * y validación en vivo de ajuste a 1 sola página Carta.
 */
(function () {
  "use strict";

  const DATA = window.CV_DATA;
  const PORTFOLIO_CFG = window.PORTFOLIO_CONFIG || {
    url: "https://github.com/gbarillas-2026256",
    isLivePortfolio: false
  };
  if (!DATA) return;

  const VALID_LANGS = ["es", "en"];
  const VALID_VARIANTS = ["principal", "backend", "soporte"];
  const VALID_TABS = ["cv", "certs"];
  const VALID_FILTERS = ["all", "core", "ai", "cloud", "dev", "comp"];
  // Alto útil de hoja Carta (279.4 mm) con márgenes de 7.5 mm arriba/abajo ≈ 1000 px a 96 dpi.
  const LETTER_MAX_CONTENT_PX = 972;

  const state = {
    lang: "es",
    variant: "principal",
    tab: "cv",
    certFilter: "all",
    photoHidden: false,
    dragoOpen: false
  };

  const els = {
    body: document.body,
    toolbar: document.querySelector(".toolbar"),
    cvHeader: document.getElementById("cvHeader"),
    cvSheet: document.getElementById("cvSheet"),
    certsPanel: document.getElementById("certsPanel"),
    cvMain: document.querySelector(".cv-main"),
    headline: document.getElementById("cvHeadline"),
    summary: document.getElementById("summaryText"),
    whatsappBtn: document.getElementById("whatsappBtn"),
    downloadPdfLink: document.getElementById("downloadPdfLink"),
    togglePhotoBtn: document.getElementById("togglePhotoBtn"),
    printViewBtn: document.getElementById("printViewBtn"),
    toolbarStatus: document.getElementById("toolbarStatus"),
    pageStatus: document.getElementById("pageStatus"),
    stackList: document.getElementById("stackList"),
    stackReal: document.getElementById("stackReal"),
    stackLearning: document.getElementById("stackLearning"),
    stackSupport: document.getElementById("stackSupport"),
    expList: document.getElementById("expList"),
    expDev: document.getElementById("expDev"),
    expSupport: document.getElementById("expSupport"),
    photoTrigger: document.getElementById("photoModalTrigger"),
    photoDialog: document.getElementById("photoDialog"),
    closePhotoDialog: document.getElementById("closePhotoDialog"),
    emailDropdown: document.getElementById("emailDropdown"),
    emailTriggerBtn: document.getElementById("emailTriggerBtn"),
    emailMenu: document.getElementById("emailMenu"),
    emailPrintLink: document.getElementById("emailPrintLink"),
    gmailComposeLink: document.getElementById("gmailComposeLink"),
    mailtoComposeLink: document.getElementById("mailtoComposeLink"),
    copyEmailMenuBtn: document.getElementById("copyEmailMenuBtn"),
    copyToast: document.getElementById("copyToast"),
    dragoAssistant: document.getElementById("dragoAssistant"),
    dragoBubble: document.getElementById("dragoBubble"),
    dragoToggleBtn: document.getElementById("dragoToggleBtn"),
    dragoCloseBtn: document.getElementById("dragoCloseBtn"),
    dragoClosedImg: document.getElementById("dragoClosedImg"),
    dragoOpenImg: document.getElementById("dragoOpenImg"),
    dragoPortfolioLink: document.getElementById("dragoPortfolioLink"),
    openCertsTabBtn: document.getElementById("openCertsTabBtn"),
    backToCvBtn: document.getElementById("backToCvBtn"),
    tabButtons: Array.from(document.querySelectorAll("[data-tab-btn]")),
    langButtons: Array.from(document.querySelectorAll("[data-lang-btn]")),
    variantButtons: Array.from(document.querySelectorAll("[data-variant-btn]")),
    filterButtons: Array.from(document.querySelectorAll("[data-cert-filter]")),
    certBlocks: Array.from(document.querySelectorAll("[data-certs-block]")),
    scopedBlocks: Array.from(document.querySelectorAll("[data-for]")),
    i18nNodes: Array.from(document.querySelectorAll("[data-i18n]")),
    i18nAriaNodes: Array.from(document.querySelectorAll("[data-i18n-aria]")),
    i18nAltNodes: Array.from(document.querySelectorAll("[data-i18n-alt]"))
  };

  let toastTimer = null;
  let titleBeforePrint = document.title;

  /**
   * Actualiza los parámetros de URL sin recargar la página ni romper `file://`.
   */
  function syncUrlParams() {
    try {
      const params = new URLSearchParams(window.location.search);
      params.set("lang", state.lang);
      params.set("v", state.variant);
      params.set("tab", state.tab);
      window.history.replaceState(null, "", "?" + params.toString());
    } catch (_err) {
      // Silencio seguro si el entorno restringe replaceState
    }
  }

  /**
   * Mantiene el orden real del DOM alineado con la variante activa para lectores de pantalla y ATS.
   */
  function syncVariantDomOrder() {
    const isSupport = state.variant === "soporte";

    if (els.stackList && els.stackReal && els.stackLearning && els.stackSupport) {
      const stackOrder = isSupport
        ? [els.stackSupport, els.stackReal, els.stackLearning]
        : [els.stackReal, els.stackLearning, els.stackSupport];
      stackOrder.forEach((node) => els.stackList.appendChild(node));
    }

    if (els.expList && els.expDev && els.expSupport) {
      const expOrder = isSupport
        ? [els.expSupport, els.expDev]
        : [els.expDev, els.expSupport];
      expOrder.forEach((node) => els.expList.appendChild(node));
    }
  }

  /**
   * Verifica que el contenido del CV quepa en 1 página Carta para exportación limpia.
   * Solo aplica cuando la hoja CV está visible y renderizada a ancho Carta (>= 760 px).
   */
  function updatePageFitStatus() {
    if (!els.cvHeader || !els.cvMain || !els.pageStatus || !els.cvSheet) return;

    const dict = DATA[state.lang].strings;
    if (els.toolbarStatus) {
      els.toolbarStatus.hidden = state.tab !== "cv";
    }
    if (state.tab !== "cv") {
      els.pageStatus.dataset.measuredPx = "certs-tab";
      return;
    }

    const sheetWidth = els.cvSheet.getBoundingClientRect().width;
    if (sheetWidth < 760) {
      els.pageStatus.dataset.measuredPx = "mobile";
      return;
    }

    const headerTop = els.cvHeader.getBoundingClientRect().top;
    const mainBottom = els.cvMain.getBoundingClientRect().bottom;
    const contentHeight = Math.round(mainBottom - headerTop);
    const fitsOnePage = contentHeight <= LETTER_MAX_CONTENT_PX;

    els.pageStatus.textContent = fitsOnePage ? dict["ui.fitOk"] : dict["ui.fitWarn"];
    els.pageStatus.classList.toggle("status-pill--ok", fitsOnePage);
    els.pageStatus.classList.toggle("status-pill--warn", !fitsOnePage);
    els.pageStatus.dataset.measuredPx = String(contentHeight);
  }

  /**
   * Aplica filtro por bloque/categoría sobre las tarjetas y oculta escuelas y bloques vacíos.
   */
  function applyCertFilter() {
    els.filterButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.certFilter === state.certFilter));
    });

    els.certBlocks.forEach((block) => {
      const groups = Array.from(block.querySelectorAll("[data-school-group]"));
      let visibleGroupsInBlock = 0;

      groups.forEach((group) => {
        const cards = Array.from(group.querySelectorAll("[data-cert-tags]"));
        let visibleCards = 0;

        cards.forEach((card) => {
          const tags = (card.dataset.certTags || "").split(" ");
          const matches = state.certFilter === "all" || tags.includes(state.certFilter);
          card.hidden = !matches;
          if (matches) visibleCards += 1;
        });

        group.hidden = visibleCards === 0;
        if (visibleCards > 0) visibleGroupsInBlock += 1;
      });

      block.hidden = visibleGroupsInBlock === 0;
    });
  }

  /**
   * Aplica pestaña activa, idioma, variante, enlaces dinámicos y visibilidad de secciones.
   */
  function render() {
    const langPack = DATA[state.lang];
    const strings = langPack.strings;
    const isCertsTab = state.tab === "certs";

    document.documentElement.lang = langPack.htmlLang;
    document.title = isCertsTab ? langPack.certsTitle : langPack.variantTitles[state.variant];
    els.body.dataset.lang = state.lang;
    els.body.dataset.variant = state.variant;
    els.body.dataset.tab = state.tab;

    if (els.cvSheet) els.cvSheet.hidden = isCertsTab;
    if (els.certsPanel) els.certsPanel.hidden = !isCertsTab;

    els.tabButtons.forEach((btn) => {
      const active = btn.dataset.tabBtn === state.tab;
      btn.setAttribute("aria-selected", String(active));
      btn.setAttribute("tabindex", active ? "0" : "-1");
    });

    els.i18nNodes.forEach((node) => {
      const key = node.dataset.i18n;
      if (Object.prototype.hasOwnProperty.call(strings, key)) {
        node.textContent = strings[key];
      }
    });

    els.i18nAriaNodes.forEach((node) => {
      const key = node.dataset.i18nAria;
      if (Object.prototype.hasOwnProperty.call(strings, key)) {
        node.setAttribute("aria-label", strings[key]);
      }
    });

    els.i18nAltNodes.forEach((node) => {
      const key = node.dataset.i18nAlt;
      if (Object.prototype.hasOwnProperty.call(strings, key)) {
        node.setAttribute("alt", strings[key]);
      }
    });

    if (els.headline) {
      els.headline.textContent = langPack.headlines[state.variant];
    }
    if (els.summary) {
      els.summary.textContent = langPack.summaries[state.variant];
    }
    if (els.whatsappBtn) {
      els.whatsappBtn.href = langPack.whatsappHref;
    }
    if (els.gmailComposeLink) {
      els.gmailComposeLink.href = langPack.gmailHref;
    }
    if (els.mailtoComposeLink) {
      els.mailtoComposeLink.href = langPack.mailtoHref;
    }
    if (els.emailPrintLink) {
      els.emailPrintLink.href = langPack.mailtoHref;
    }
    if (els.downloadPdfLink) {
      const pdfHref = (langPack.pdfFiles && langPack.pdfFiles[state.variant]) || langPack.pdfFile;
      const pdfName = (langPack.pdfDownloadNames && langPack.pdfDownloadNames[state.variant]) || langPack.pdfDownloadName;
      els.downloadPdfLink.href = pdfHref;
      els.downloadPdfLink.setAttribute("download", pdfName);
    }
    if (els.dragoPortfolioLink) {
      els.dragoPortfolioLink.href = PORTFOLIO_CFG.url;
      const ctaSpan = els.dragoPortfolioLink.querySelector("span");
      if (ctaSpan) {
        ctaSpan.textContent = PORTFOLIO_CFG.isLivePortfolio ? strings["drago.ctaLive"] : strings["drago.ctaSoon"];
      }
    }
    if (els.togglePhotoBtn) {
      els.togglePhotoBtn.textContent = state.photoHidden ? strings["ui.showPhoto"] : strings["ui.hidePhoto"];
      els.togglePhotoBtn.setAttribute("aria-pressed", String(state.photoHidden));
    }

    syncVariantDomOrder();

    els.scopedBlocks.forEach((block) => {
      const allowed = (block.dataset.for || "").split(" ");
      block.hidden = !allowed.includes(state.variant);
    });

    els.langButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.langBtn === state.lang));
    });
    els.variantButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.variantBtn === state.variant));
    });

    applyCertFilter();
    requestAnimationFrame(updatePageFitStatus);
  }

  function setTab(nextTab) {
    state.tab = VALID_TABS.includes(nextTab) ? nextTab : "cv";
    render();
    syncUrlParams();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function setLang(nextLang) {
    state.lang = VALID_LANGS.includes(nextLang) ? nextLang : "es";
    render();
    syncUrlParams();
  }

  function setVariant(nextVariant) {
    const switchedFromCerts = state.tab !== "cv";
    state.variant = VALID_VARIANTS.includes(nextVariant) ? nextVariant : "principal";
    if (switchedFromCerts) {
      state.tab = "cv";
    }
    render();
    syncUrlParams();
    if (switchedFromCerts) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  function setCertFilter(nextFilter) {
    state.certFilter = VALID_FILTERS.includes(nextFilter) ? nextFilter : "all";
    applyCertFilter();
  }

  function showToast(message) {
    if (!els.copyToast) return;
    els.copyToast.textContent = message;
    els.copyToast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.copyToast.hidden = true;
    }, 2200);
  }

  function copyEmailToClipboard() {
    const email = "efrainbarillas19@gmail.com";
    const successText = DATA[state.lang].strings["ui.emailCopied"];

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(email).then(() => showToast(successText)).catch(() => fallbackCopy(email, successText));
    } else {
      fallbackCopy(email, successText);
    }
  }

  function isEmailMenuOpen() {
    return Boolean(els.emailMenu && !els.emailMenu.hidden);
  }

  function openEmailMenu() {
    if (!els.emailMenu || !els.emailTriggerBtn) return;
    els.emailMenu.hidden = false;
    els.emailTriggerBtn.setAttribute("aria-expanded", "true");
  }

  function closeEmailMenu(restoreFocus) {
    if (!els.emailMenu || !els.emailTriggerBtn) return;
    els.emailMenu.hidden = true;
    els.emailTriggerBtn.setAttribute("aria-expanded", "false");
    if (restoreFocus) {
      els.emailTriggerBtn.focus();
    }
  }

  function toggleEmailMenu() {
    if (isEmailMenuOpen()) {
      closeEmailMenu(false);
    } else {
      setDragoOpen(false, false);
      openEmailMenu();
    }
  }

  function setDragoOpen(open, restoreFocus) {
    state.dragoOpen = Boolean(open);
    if (!els.dragoAssistant || !els.dragoToggleBtn || !els.dragoBubble) return;

    els.dragoAssistant.dataset.open = String(state.dragoOpen);
    els.dragoToggleBtn.setAttribute("aria-expanded", String(state.dragoOpen));
    els.dragoBubble.hidden = !state.dragoOpen;

    if (els.dragoClosedImg) els.dragoClosedImg.hidden = state.dragoOpen;
    if (els.dragoOpenImg) els.dragoOpenImg.hidden = !state.dragoOpen;

    if (state.dragoOpen) {
      closeEmailMenu(false);
    } else if (restoreFocus) {
      els.dragoToggleBtn.focus();
    }
  }

  function fallbackCopy(text, successText) {
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    try {
      document.execCommand("copy");
      showToast(successText);
    } catch (_err) {
      // No-op si el navegador bloquea copia sin foco
    }
    document.body.removeChild(helper);
  }

  function openPhotoModal() {
    if (!els.photoDialog) return;
    if (typeof els.photoDialog.showModal === "function") {
      els.photoDialog.showModal();
    } else {
      els.photoDialog.setAttribute("open", "");
    }
  }

  function closePhotoModal() {
    if (!els.photoDialog) return;
    if (typeof els.photoDialog.close === "function") {
      els.photoDialog.close();
    } else {
      els.photoDialog.removeAttribute("open");
    }
    if (els.photoTrigger) {
      els.photoTrigger.focus();
    }
  }

  function bindEvents() {
    els.tabButtons.forEach((btn, idx) => {
      btn.addEventListener("click", () => setTab(btn.dataset.tabBtn));
      btn.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        let nextIdx = idx;
        if (event.key === "ArrowRight") nextIdx = (idx + 1) % els.tabButtons.length;
        else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + els.tabButtons.length) % els.tabButtons.length;
        else if (event.key === "Home") nextIdx = 0;
        else if (event.key === "End") nextIdx = els.tabButtons.length - 1;
        const targetBtn = els.tabButtons[nextIdx];
        if (targetBtn) {
          setTab(targetBtn.dataset.tabBtn);
          targetBtn.focus();
        }
      });
    });

    if (els.openCertsTabBtn) {
      els.openCertsTabBtn.addEventListener("click", () => setTab("certs"));
    }

    if (els.backToCvBtn) {
      els.backToCvBtn.addEventListener("click", () => setTab("cv"));
    }

    els.filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => setCertFilter(btn.dataset.certFilter));
    });

    els.langButtons.forEach((btn) => {
      btn.addEventListener("click", () => setLang(btn.dataset.langBtn));
    });

    els.variantButtons.forEach((btn) => {
      btn.addEventListener("click", () => setVariant(btn.dataset.variantBtn));
    });

    if (els.togglePhotoBtn && els.cvHeader) {
      els.togglePhotoBtn.addEventListener("click", () => {
        const switchedFromCerts = state.tab !== "cv";
        if (switchedFromCerts) {
          state.tab = "cv";
        }
        state.photoHidden = els.cvHeader.classList.toggle("no-photo");
        render();
        if (switchedFromCerts) {
          syncUrlParams();
          window.scrollTo({ top: 0, behavior: "auto" });
        }
      });
    }

    if (els.printViewBtn) {
      els.printViewBtn.addEventListener("click", () => {
        closeEmailMenu(false);
        window.print();
      });
    }

    if (els.emailTriggerBtn) {
      els.emailTriggerBtn.addEventListener("click", toggleEmailMenu);
    }

    if (els.copyEmailMenuBtn) {
      els.copyEmailMenuBtn.addEventListener("click", () => {
        copyEmailToClipboard();
        closeEmailMenu(true);
      });
    }

    if (els.gmailComposeLink) {
      els.gmailComposeLink.addEventListener("click", () => closeEmailMenu(false));
    }

    if (els.mailtoComposeLink) {
      els.mailtoComposeLink.addEventListener("click", () => closeEmailMenu(false));
    }

    document.addEventListener("click", (event) => {
      if (isEmailMenuOpen() && els.emailDropdown && !els.emailDropdown.contains(event.target)) {
        closeEmailMenu(false);
      }
      const clickedToolbar = Boolean(els.toolbar && els.toolbar.contains(event.target));
      if (state.dragoOpen && !clickedToolbar && els.dragoAssistant && !els.dragoAssistant.contains(event.target)) {
        setDragoOpen(false, false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (isEmailMenuOpen()) {
          closeEmailMenu(true);
        } else if (state.dragoOpen) {
          setDragoOpen(false, true);
        }
      }
    });

    if (els.dragoToggleBtn) {
      els.dragoToggleBtn.addEventListener("click", () => {
        setDragoOpen(!state.dragoOpen, false);
      });
    }

    if (els.dragoCloseBtn) {
      els.dragoCloseBtn.addEventListener("click", () => {
        setDragoOpen(false, true);
      });
    }

    if (els.photoTrigger) {
      els.photoTrigger.addEventListener("click", openPhotoModal);
    }

    if (els.closePhotoDialog) {
      els.closePhotoDialog.addEventListener("click", closePhotoModal);
    }

    if (els.photoDialog) {
      els.photoDialog.addEventListener("click", (event) => {
        if (event.target === els.photoDialog) {
          closePhotoModal();
        }
      });
      els.photoDialog.addEventListener("cancel", () => {
        if (els.photoTrigger) {
          window.setTimeout(() => els.photoTrigger.focus(), 0);
        }
      });
    }

    window.addEventListener("beforeprint", () => {
      titleBeforePrint = document.title;
      const langPack = DATA[state.lang];
      document.title = state.tab === "certs"
        ? (langPack.certsPdfTitle || langPack.certsTitle)
        : ((langPack.pdfTitles && langPack.pdfTitles[state.variant]) || langPack.variantTitles[state.variant]);
    });
    window.addEventListener("afterprint", () => {
      document.title = titleBeforePrint;
    });

    window.addEventListener("resize", updatePageFitStatus);
    window.addEventListener("load", updatePageFitStatus);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(updatePageFitStatus);
    }
  }

  function init() {
    const params = new URLSearchParams(window.location.search);
    const initialLang = params.get("lang");
    const initialVariant = params.get("v");
    const initialTab = params.get("tab");

    state.lang = VALID_LANGS.includes(initialLang) ? initialLang : "es";
    state.variant = VALID_VARIANTS.includes(initialVariant) ? initialVariant : "principal";
    state.tab = VALID_TABS.includes(initialTab) ? initialTab : "cv";

    bindEvents();
    render();
  }

  init();
})();
