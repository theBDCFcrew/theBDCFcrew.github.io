/**
 * 🎮 THE BDCF CREW — Built-In 12-Question Crew Application Module (v3.9.1)
 * Mounts into #bdcfJoinFormMount inside #tab-join.
 * Submits directly to Firestore collection `crew_applications` via window._bdcfFirebase.
 * Security: 100% esc() escaping, ZERO inline on*= handlers, honeypot trap,
 * in-flight submit lock, 30s localStorage cooldown, localhost-only ?demoAuth QA fallback.
 */

import {
  addDoc,
  collection,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const MOUNT_ID = 'bdcfJoinFormMount';
const GOOGLE_FORM_URL = 'https://forms.gle/oXgaNAtLArsshFyQ7';
const COOLDOWN_KEY = 'bdcf_join_last_submit_ts';
const COOLDOWN_MS = 30000;
const SOURCE_TAG = 'web-portal-v3.9.1';

const PLATFORM_OPTIONS = ['PC Enhanced', 'Xbox Series', 'PlayStation'];
const EQUIPMENT_OPTIONS = ['Mic', 'Headset', 'Webcam'];
const YES_NO_OPTIONS = ['Yes', 'No'];
const TIMEZONE_OPTIONS = [
  'Pacific Time Zone (PST): UTC-8.',
  'Mountain Time Zone (MST): UTC-7.',
  'Central Time Zone (CST): UTC-6.',
  'Eastern Time Zone (EST): UTC-5.',
  'Atlantic Time Zone (AST): UTC-4.'
];
const CONTRIBUTION_OPTIONS = ['Ground Shooter', 'Heists Knowledge', 'Air Fighter'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// ── Strict HTML Escaping (100% of dynamic content) ──
function esc(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function toast(msg, type = 'info', ms = 4200) {
  if (typeof window.firebaseToast === 'function') {
    window.firebaseToast(msg, type, ms);
  }
}

function isLocalhostDomain() {
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1';
}

function getDemoAuthParam() {
  if (!isLocalhostDomain()) return null;
  try {
    const p = (new URLSearchParams(window.location.search).get('demoAuth') || '').toLowerCase();
    if (p === 'commander' || p === 'crew' || p === 'signedout') return p;
  } catch (_) {}
  return null;
}

function isCooldownBypassed() {
  return Boolean(getDemoAuthParam());
}

function getRemainingCooldownSeconds() {
  if (isCooldownBypassed()) return 0;
  try {
    const raw = localStorage.getItem(COOLDOWN_KEY);
    const ts = raw ? parseInt(raw, 10) : 0;
    if (!Number.isFinite(ts) || ts <= 0) return 0;
    const elapsed = Date.now() - ts;
    if (elapsed >= COOLDOWN_MS || elapsed < 0) return 0;
    return Math.ceil((COOLDOWN_MS - elapsed) / 1000);
  } catch (_) {
    return 0;
  }
}

function recordSubmitCooldown() {
  try {
    localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
  } catch (_) {}
}

async function waitForFirestoreDb(timeoutMs = 4500) {
  if (window._bdcfFirebase && window._bdcfFirebase.db) {
    return window._bdcfFirebase.db;
  }
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (window._bdcfFirebase && window._bdcfFirebase.db) {
      return window._bdcfFirebase.db;
    }
  }
  return (window._bdcfFirebase && window._bdcfFirebase.db) || null;
}

// ── Module State ──
const demoSubmissions = [];

function createInitialFormState() {
  return {
    name: '',
    email: '',
    location: '',
    platform: 'Xbox Series',
    xboxTag: '',
    discord: '',
    equipment: [],
    partyChatAgreement: '',
    timeZone: '',
    referral: '',
    chainOfCommand: '',
    contributions: [],
    motivation: ''
  };
}

const state = {
  view: 'form', // 'form' | 'receipt'
  isSubmitting: false,
  form: createInitialFormState(),
  lastReceipt: null,
  savedVia: 'firestore' // 'firestore' | 'demo'
};

let delegatedBound = false;
let cooldownIntervalId = null;

function stopCooldownTimer() {
  if (cooldownIntervalId !== null) {
    clearInterval(cooldownIntervalId);
    cooldownIntervalId = null;
  }
}

function startCooldownTimer() {
  stopCooldownTimer();
  const updateCooldownUi = () => {
    const rem = getRemainingCooldownSeconds();
    const mount = document.getElementById(MOUNT_ID);
    if (!mount) {
      stopCooldownTimer();
      return;
    }

    if (state.view === 'receipt') {
      const btn = mount.querySelector('#jfSubmitAnotherBtn');
      if (btn) {
        if (rem > 0) {
          btn.disabled = true;
          btn.textContent = `Submit Another (${rem}s)`;
        } else {
          btn.disabled = false;
          btn.textContent = 'Submit Another';
        }
      }
    } else {
      const submitBtn = mount.querySelector('#jfSubmitBtn');
      const cooldownBanner = mount.querySelector('#jfCooldownBanner');
      if (submitBtn && !state.isSubmitting) {
        if (rem > 0) {
          submitBtn.disabled = true;
          submitBtn.textContent = `Please Wait (${rem}s)`;
        } else {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit Crew Application ➔';
        }
      }
      if (cooldownBanner) {
        if (rem > 0) {
          cooldownBanner.textContent = `Cooldown active: please wait ${rem} second${rem === 1 ? '' : 's'} before submitting another application.`;
          cooldownBanner.classList.add('is-visible');
        } else {
          cooldownBanner.textContent = '';
          cooldownBanner.classList.remove('is-visible');
        }
      }
    }

    if (rem <= 0) {
      stopCooldownTimer();
    }
  };

  updateCooldownUi();
  if (getRemainingCooldownSeconds() > 0) {
    cooldownIntervalId = setInterval(updateCooldownUi, 1000);
  }
}

// ── Renderers ──
function renderFallbackFooter() {
  return `
    <div class="jf-footer-fallback">
      Prefer the old Google Form?
      <a class="jf-fallback-link" href="${esc(GOOGLE_FORM_URL)}" target="_blank" rel="noopener noreferrer">Open it here</a>
    </div>
  `;
}

function renderPillButtons(groupKey, options, selectedVal) {
  return options
    .map((opt) => {
      const isSelected = selectedVal === opt;
      return `
        <button
          type="button"
          class="jf-pill-btn${isSelected ? ' is-selected' : ''}"
          data-jf-pill-group="${esc(groupKey)}"
          data-jf-pill-value="${esc(opt)}"
          aria-pressed="${isSelected ? 'true' : 'false'}"
        >
          <span class="jf-pill-dot" aria-hidden="true"></span>
          <span>${esc(opt)}</span>
        </button>
      `;
    })
    .join('');
}

function renderCheckboxPills(groupKey, options, selectedList) {
  return options
    .map((opt, idx) => {
      const checked = selectedList.includes(opt);
      const inputId = `jfCheck_${groupKey}_${idx}`;
      return `
        <label class="jf-check-pill${checked ? ' is-checked' : ''}" for="${esc(inputId)}">
          <input
            type="checkbox"
            class="jf-check-input"
            id="${esc(inputId)}"
            name="${esc(groupKey)}"
            value="${esc(opt)}"
            data-jf-check-group="${esc(groupKey)}"
            ${checked ? 'checked' : ''}
          />
          <span class="jf-check-box" aria-hidden="true">✓</span>
          <span>${esc(opt)}</span>
        </label>
      `;
    })
    .join('');
}

function renderFormView() {
  const f = state.form;
  const rem = getRemainingCooldownSeconds();
  const submitDisabled = state.isSubmitting || rem > 0;
  let submitLabel = 'Submit Crew Application ➔';
  if (state.isSubmitting) {
    submitLabel = '<span class="jf-spinner" aria-hidden="true"></span><span>Submitting Application...</span>';
  } else if (rem > 0) {
    submitLabel = esc(`Please Wait (${rem}s)`);
  } else {
    submitLabel = esc(submitLabel);
  }

  return `
    <div class="jf-card" id="bdcfJoinFormCard">
      <div class="jf-header">
        <div class="jf-header-left">
          <div class="jf-kicker">🎮 DIRECT RECRUITMENT PORTAL</div>
          <h3 class="jf-title">Official [BDCF] Crew Application</h3>
          <p class="jf-subtitle">Complete all required fields below to apply directly — no Google account required.</p>
        </div>
        <div class="jf-meta-pill">⚡ 12 QUESTIONS • ~1 MIN</div>
      </div>

      <form id="bdcfJoinApplicationForm" class="jf-form" novalidate>
        <!-- Honeypot Anti-Spam Field -->
        <div class="jf-hp-field" aria-hidden="true">
          <label for="jfWebsiteUrl">Website URL</label>
          <input type="text" id="jfWebsiteUrl" name="website_url" tabindex="-1" autocomplete="off" value="" />
        </div>

        <div class="jf-grid">
          <!-- 1. Name -->
          <div class="jf-field" data-jf-field="name">
            <label class="jf-label" for="jfName">
              <span class="jf-q-num">01.</span>
              <span>Name</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </label>
            <input
              type="text"
              id="jfName"
              name="name"
              class="jf-input"
              required
              maxlength="100"
              autocomplete="name"
              placeholder="Your name or nickname"
              value="${esc(f.name)}"
              aria-describedby="jfErr_name"
            />
            <span class="jf-field-error-msg" id="jfErr_name" role="alert"></span>
          </div>

          <!-- 2. Email -->
          <div class="jf-field" data-jf-field="email">
            <label class="jf-label" for="jfEmail">
              <span class="jf-q-num">02.</span>
              <span>Email</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </label>
            <input
              type="email"
              id="jfEmail"
              name="email"
              class="jf-input"
              required
              maxlength="140"
              autocomplete="email"
              placeholder="you@gmail.com"
              value="${esc(f.email)}"
              aria-describedby="jfHint_email jfErr_email"
            />
            <span class="jf-hint" id="jfHint_email">Used for Crew HQ login once approved!</span>
            <span class="jf-field-error-msg" id="jfErr_email" role="alert"></span>
          </div>

          <!-- 3. Location -->
          <div class="jf-field" data-jf-field="location">
            <label class="jf-label" for="jfLocation">
              <span class="jf-q-num">03.</span>
              <span>Location</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </label>
            <input
              type="text"
              id="jfLocation"
              name="location"
              class="jf-input"
              required
              maxlength="140"
              placeholder="City, State / Country"
              value="${esc(f.location)}"
              aria-describedby="jfErr_location"
            />
            <span class="jf-field-error-msg" id="jfErr_location" role="alert"></span>
          </div>

          <!-- 4a. Primary Platform -->
          <div class="jf-field" data-jf-field="platform">
            <span class="jf-label" id="jfLabel_platform">
              <span class="jf-q-num">04.</span>
              <span>Primary Platform</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </span>
            <div class="jf-pill-group" role="radiogroup" aria-labelledby="jfLabel_platform">
              ${renderPillButtons('platform', PLATFORM_OPTIONS, f.platform)}
            </div>
            <span class="jf-field-error-msg" id="jfErr_platform" role="alert"></span>
          </div>

          <!-- 4b. Xbox game tag? (Optional) -->
          <div class="jf-field" data-jf-field="xboxTag">
            <label class="jf-label" for="jfXboxTag">
              <span class="jf-q-num">04b.</span>
              <span>Xbox game tag?</span>
              <span class="jf-opt-tag">Optional</span>
            </label>
            <input
              type="text"
              id="jfXboxTag"
              name="xboxTag"
              class="jf-input"
              maxlength="80"
              placeholder="Optional — your Xbox or GTA Gamertag"
              value="${esc(f.xboxTag)}"
              aria-describedby="jfHint_xboxTag"
            />
            <span class="jf-hint-muted" id="jfHint_xboxTag">Leave blank if you play on PC Enhanced or PlayStation.</span>
          </div>

          <!-- 5. Discord username -->
          <div class="jf-field" data-jf-field="discord">
            <label class="jf-label" for="jfDiscord">
              <span class="jf-q-num">05.</span>
              <span>Discord username</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </label>
            <input
              type="text"
              id="jfDiscord"
              name="discord"
              class="jf-input"
              required
              maxlength="80"
              placeholder="e.g. username or handle"
              value="${esc(f.discord)}"
              aria-describedby="jfErr_discord"
            />
            <span class="jf-field-error-msg" id="jfErr_discord" role="alert"></span>
          </div>

          <!-- 6. Do you have the following? -->
          <div class="jf-field" data-jf-field="equipment">
            <span class="jf-label" id="jfLabel_equipment">
              <span class="jf-q-num">06.</span>
              <span>Do you have the following?</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </span>
            <div class="jf-check-group" role="group" aria-labelledby="jfLabel_equipment">
              ${renderCheckboxPills('equipment', EQUIPMENT_OPTIONS, f.equipment)}
            </div>
            <span class="jf-field-error-msg" id="jfErr_equipment" role="alert"></span>
          </div>

          <!-- 7. Party chat agreement -->
          <div class="jf-field" data-jf-field="partyChatAgreement">
            <span class="jf-label" id="jfLabel_partyChat">
              <span class="jf-q-num">07.</span>
              <span>Do you agree to be in a party chat when playing with other members?</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </span>
            <div class="jf-pill-group" role="radiogroup" aria-labelledby="jfLabel_partyChat">
              ${renderPillButtons('partyChatAgreement', YES_NO_OPTIONS, f.partyChatAgreement)}
            </div>
            <span class="jf-field-error-msg" id="jfErr_partyChatAgreement" role="alert"></span>
          </div>

          <!-- 8. What time zone are you in? -->
          <div class="jf-field jf-col-full" data-jf-field="timeZone">
            <span class="jf-label" id="jfLabel_timeZone">
              <span class="jf-q-num">08.</span>
              <span>What time zone are you in?</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </span>
            <div class="jf-pill-group jf-pill-group-tz" role="radiogroup" aria-labelledby="jfLabel_timeZone">
              ${renderPillButtons('timeZone', TIMEZONE_OPTIONS, f.timeZone)}
            </div>
            <span class="jf-field-error-msg" id="jfErr_timeZone" role="alert"></span>
          </div>

          <!-- 9. Referral (Optional) -->
          <div class="jf-field" data-jf-field="referral">
            <label class="jf-label" for="jfReferral">
              <span class="jf-q-num">09.</span>
              <span>Referral: (person or place)</span>
              <span class="jf-opt-tag">Optional</span>
            </label>
            <input
              type="text"
              id="jfReferral"
              name="referral"
              class="jf-input"
              maxlength="140"
              placeholder="Who referred you or where did you find us?"
              value="${esc(f.referral)}"
            />
          </div>

          <!-- 10. Can follow chain of command? -->
          <div class="jf-field" data-jf-field="chainOfCommand">
            <span class="jf-label" id="jfLabel_chainOfCommand">
              <span class="jf-q-num">10.</span>
              <span>Can follow chain of command?</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </span>
            <div class="jf-pill-group" role="radiogroup" aria-labelledby="jfLabel_chainOfCommand">
              ${renderPillButtons('chainOfCommand', YES_NO_OPTIONS, f.chainOfCommand)}
            </div>
            <span class="jf-field-error-msg" id="jfErr_chainOfCommand" role="alert"></span>
          </div>

          <!-- 11. What can you bring to the crew? -->
          <div class="jf-field jf-col-full" data-jf-field="contributions">
            <span class="jf-label" id="jfLabel_contributions">
              <span class="jf-q-num">11.</span>
              <span>What can you bring to the crew?</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </span>
            <div class="jf-check-group" role="group" aria-labelledby="jfLabel_contributions">
              ${renderCheckboxPills('contributions', CONTRIBUTION_OPTIONS, f.contributions)}
            </div>
            <span class="jf-field-error-msg" id="jfErr_contributions" role="alert"></span>
          </div>

          <!-- 12. Why do you want to join the crew? -->
          <div class="jf-field jf-col-full" data-jf-field="motivation">
            <label class="jf-label" for="jfMotivation">
              <span class="jf-q-num">12.</span>
              <span>Why do you want to join the crew?</span>
              <span class="jf-req" aria-hidden="true">*</span>
            </label>
            <textarea
              id="jfMotivation"
              name="motivation"
              class="jf-textarea"
              required
              maxlength="1200"
              rows="3"
              placeholder="Tell us about your GTA Online playstyle, goals, and why you want to roll with The BDCF Crew..."
              aria-describedby="jfErr_motivation"
            >${esc(f.motivation)}</textarea>
            <span class="jf-field-error-msg" id="jfErr_motivation" role="alert"></span>
          </div>
        </div>

        <div id="jfErrorBanner" class="jf-banner jf-banner-error" role="alert" aria-live="polite"></div>
        <div id="jfCooldownBanner" class="jf-banner jf-banner-warn${rem > 0 ? ' is-visible' : ''}" role="status" aria-live="polite">${
          rem > 0
            ? esc(`Cooldown active: please wait ${rem} second${rem === 1 ? '' : 's'} before submitting another application.`)
            : ''
        }</div>

        <div class="jf-actions-row">
          <p class="jf-privacy-note">
            Fields marked <span class="jf-req">*</span> are required. Reviewed directly by BDCF Officers &amp; Commander inside Crew HQ.
          </p>
          <button type="submit" id="jfSubmitBtn" class="jf-submit-btn" ${submitDisabled ? 'disabled' : ''}>
            ${submitLabel}
          </button>
        </div>
      </form>

      ${renderFallbackFooter()}
    </div>
  `;
}

function renderReceiptView() {
  const r = state.lastReceipt || {};
  const rem = getRemainingCooldownSeconds();
  const anotherDisabled = rem > 0;
  const anotherLabel = anotherDisabled ? `Submit Another (${rem}s)` : 'Submit Another';

  return `
    <div class="jf-card" id="bdcfJoinReceiptCard">
      <div class="jf-receipt">
        <div class="jf-receipt-icon" aria-hidden="true">✓</div>
        <div class="jf-receipt-badge">APPLICATION RECEIVED • PENDING REVIEW</div>
        ${
          state.savedVia === 'demo'
            ? '<div class="jf-receipt-demo-tag">🧪 Localhost Demo QA Mode</div>'
            : ''
        }
        <h3 class="jf-receipt-title">You're on the Roster Queue!</h3>
        <p class="jf-receipt-sub">
          Your application has been sent straight to The BDCF Crew Officers. Keep an eye on Discord and Rockstar Social Club for your official <strong>[BDCF]</strong> invite.
        </p>

        <div class="jf-receipt-grid" aria-label="Application Confirmation Summary">
          <div class="jf-receipt-item">
            <span class="jf-receipt-key">Name</span>
            <span class="jf-receipt-val" data-jf-receipt="name">${esc(r.name)}</span>
          </div>
          <div class="jf-receipt-item">
            <span class="jf-receipt-key">Gamertag</span>
            <span class="jf-receipt-val" data-jf-receipt="gamertag">${esc(r.gamertag)}</span>
          </div>
          <div class="jf-receipt-item">
            <span class="jf-receipt-key">Platform</span>
            <span class="jf-receipt-val" data-jf-receipt="platform">${esc(r.platform)}</span>
          </div>
          <div class="jf-receipt-item">
            <span class="jf-receipt-key">Discord</span>
            <span class="jf-receipt-val" data-jf-receipt="discord">${esc(r.discord)}</span>
          </div>
          <div class="jf-receipt-item jf-receipt-item-full">
            <span class="jf-receipt-key">Time Zone</span>
            <span class="jf-receipt-val" data-jf-receipt="timeZone">${esc(r.timeZone)}</span>
          </div>
        </div>

        <button type="button" id="jfSubmitAnotherBtn" class="jf-secondary-btn" ${anotherDisabled ? 'disabled' : ''}>
          ${esc(anotherLabel)}
        </button>
      </div>

      ${renderFallbackFooter()}
    </div>
  `;
}

function render() {
  const mount = document.getElementById(MOUNT_ID);
  if (!mount) return;
  mount.innerHTML = state.view === 'receipt' ? renderReceiptView() : renderFormView();
  startCooldownTimer();
}

// ── Inline Validation Helpers ──
function setFieldError(mount, fieldKey, message) {
  const fieldEl = mount.querySelector(`[data-jf-field="${fieldKey}"]`);
  const errEl = mount.querySelector(`#jfErr_${fieldKey}`);
  if (!fieldEl) return;

  const inputEl = fieldEl.querySelector('.jf-input, .jf-textarea');
  if (message) {
    fieldEl.classList.add('jf-has-error');
    if (errEl) errEl.textContent = message;
    if (inputEl) inputEl.setAttribute('aria-invalid', 'true');
  } else {
    fieldEl.classList.remove('jf-has-error');
    if (errEl) errEl.textContent = '';
    if (inputEl) inputEl.removeAttribute('aria-invalid');
  }
}

function showFormErrorBanner(mount, msg) {
  const banner = mount.querySelector('#jfErrorBanner');
  if (!banner) return;
  if (msg) {
    banner.textContent = msg;
    banner.classList.add('is-visible');
  } else {
    banner.textContent = '';
    banner.classList.remove('is-visible');
  }
}

function syncTextInputsIntoState(mount) {
  const getVal = (id) => {
    const el = mount.querySelector(`#${id}`);
    return el ? el.value : '';
  };
  state.form.name = getVal('jfName');
  state.form.email = getVal('jfEmail');
  state.form.location = getVal('jfLocation');
  state.form.xboxTag = getVal('jfXboxTag');
  state.form.discord = getVal('jfDiscord');
  state.form.referral = getVal('jfReferral');
  state.form.motivation = getVal('jfMotivation');
}

function validateAllFields(mount) {
  syncTextInputsIntoState(mount);
  const f = state.form;
  const errors = {};

  if (!f.name.trim()) {
    errors.name = 'Please enter your name.';
  }

  const emailTrim = f.email.trim();
  if (!emailTrim) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_REGEX.test(emailTrim)) {
    errors.email = 'Please enter a valid email address (e.g. name@gmail.com).';
  }

  if (!f.location.trim()) {
    errors.location = 'Please enter your location.';
  }

  if (!PLATFORM_OPTIONS.includes(f.platform)) {
    errors.platform = 'Please choose your primary platform.';
  }

  if (!f.discord.trim()) {
    errors.discord = 'Please enter your Discord username.';
  }

  if (!Array.isArray(f.equipment) || f.equipment.length < 1) {
    errors.equipment = 'Select at least one item you have (Mic, Headset, or Webcam).';
  }

  if (!YES_NO_OPTIONS.includes(f.partyChatAgreement)) {
    errors.partyChatAgreement = 'Please select Yes or No for party chat agreement.';
  }

  if (!TIMEZONE_OPTIONS.includes(f.timeZone)) {
    errors.timeZone = 'Please select your time zone.';
  }

  if (!YES_NO_OPTIONS.includes(f.chainOfCommand)) {
    errors.chainOfCommand = 'Please select Yes or No for following chain of command.';
  }

  if (!Array.isArray(f.contributions) || f.contributions.length < 1) {
    errors.contributions = 'Select at least one skill you can bring to the crew.';
  }

  if (!f.motivation.trim()) {
    errors.motivation = 'Please tell us why you want to join the crew.';
  }

  const allValidatedKeys = [
    'name',
    'email',
    'location',
    'platform',
    'discord',
    'equipment',
    'partyChatAgreement',
    'timeZone',
    'chainOfCommand',
    'contributions',
    'motivation'
  ];

  let firstErrorKey = null;
  allValidatedKeys.forEach((key) => {
    const msg = errors[key] || '';
    setFieldError(mount, key, msg);
    if (msg && !firstErrorKey) firstErrorKey = key;
  });

  const errorCount = Object.keys(errors).length;
  if (errorCount > 0) {
    showFormErrorBanner(
      mount,
      `Please fix the ${errorCount} highlighted field${errorCount === 1 ? '' : 's'} above before submitting.`
    );
    const firstField = mount.querySelector(`[data-jf-field="${firstErrorKey}"]`);
    if (firstField) {
      firstField.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const focusable = firstField.querySelector('input, textarea, button');
      if (focusable && typeof focusable.focus === 'function') {
        focusable.focus({ preventScroll: true });
      }
    }
    return false;
  }

  showFormErrorBanner(mount, '');
  return true;
}

function setSubmittingUi(mount, busy) {
  state.isSubmitting = busy;
  const btn = mount.querySelector('#jfSubmitBtn');
  if (!btn) return;
  if (busy) {
    btn.disabled = true;
    btn.innerHTML = '<span class="jf-spinner" aria-hidden="true"></span><span>Submitting Application...</span>';
  } else {
    const rem = getRemainingCooldownSeconds();
    btn.disabled = rem > 0;
    btn.textContent = rem > 0 ? `Please Wait (${rem}s)` : 'Submit Crew Application ➔';
  }
}

// ── Submit Flow ──
async function handleFormSubmit(mount) {
  if (state.isSubmitting) return;

  // Honeypot anti-spam trap: silently abort without Firestore write if populated
  const hpInput = mount.querySelector('#jfWebsiteUrl');
  if (hpInput && hpInput.value.trim().length > 0) {
    return;
  }

  // Cooldown guard
  const rem = getRemainingCooldownSeconds();
  if (rem > 0) {
    startCooldownTimer();
    return;
  }

  // Validate all 12 questions
  if (!validateAllFields(mount)) {
    return;
  }

  const f = state.form;
  const name = f.name.trim();
  const email = f.email.trim();
  const location = f.location.trim();
  const platform = f.platform;
  const xboxTag = f.xboxTag.trim();
  const discord = f.discord.trim();
  const gamertag = xboxTag || discord || name;
  const equipment = [...f.equipment];
  const partyChatAgreement = f.partyChatAgreement;
  const timeZone = f.timeZone;
  const referral = f.referral.trim();
  const chainOfCommand = f.chainOfCommand;
  const contributions = [...f.contributions];
  const motivation = f.motivation.trim();

  const basePayload = {
    name,
    email,
    location,
    platform,
    gamertag,
    xboxTag,
    discord,
    equipment,
    partyChatAgreement,
    timeZone,
    referral,
    chainOfCommand,
    contributions,
    motivation,
    status: 'pending',
    source: SOURCE_TAG
  };

  setSubmittingUi(mount, true);
  showFormErrorBanner(mount, '');

  const demoParam = getDemoAuthParam();
  const finishWithDemoFallback = () => {
    const demoPayload = {
      ...basePayload,
      submittedAt: new Date().toISOString()
    };
    demoSubmissions.push(demoPayload);
    window.dispatchEvent(new CustomEvent('bdcf:demo-application-submitted', { detail: demoPayload }));
    state.isSubmitting = false;
    state.savedVia = 'demo';
    state.lastReceipt = demoPayload;
    state.view = 'receipt';
    render();
    toast('✅ Application submitted (Localhost QA Demo Mode)', 'success', 3600);
  };

  try {
    const db = await waitForFirestoreDb(demoParam ? 600 : 4500);

    // On localhost with ?demoAuth=commander|crew|signedout and no real Firebase auth session,
    // use the localhost demo event path cleanly if Firestore isn't available or to keep QA isolated.
    if (demoParam && (!db || !window._bdcfFirebase?.auth?.currentUser)) {
      finishWithDemoFallback();
      return;
    }

    if (!db) {
      throw new Error('Firebase Firestore is not initialized yet. Please refresh and try again.');
    }

    const firestorePayload = {
      ...basePayload,
      submittedAt: serverTimestamp()
    };

    await addDoc(collection(db, 'crew_applications'), firestorePayload);

    recordSubmitCooldown();
    state.isSubmitting = false;
    state.savedVia = 'firestore';
    state.lastReceipt = basePayload;
    state.view = 'receipt';
    render();
    toast('🎮 Application received! BDCF Officers will review it shortly.', 'success', 4500);
  } catch (err) {
    if (demoParam) {
      finishWithDemoFallback();
      return;
    }
    console.error('[BDCF Join Form] Firestore submission failed:', err);
    setSubmittingUi(mount, false);
    const errMsg =
      err && err.code === 'permission-denied'
        ? 'Submission was blocked by server permissions. Please double-check all required fields or try the Google Form link below.'
        : 'Could not send your application right now. Check your connection and try again, or use the Google Form link below.';
    showFormErrorBanner(mount, errMsg);
    toast('⚠️ Application failed to send. Please try again.', 'error', 5000);
  }
}

// ── Delegated Events (Zero Inline Handlers) ──
function bindDelegatedEvents() {
  if (delegatedBound) return;
  const mount = document.getElementById(MOUNT_ID);
  if (!mount) return;
  delegatedBound = true;

  mount.addEventListener('click', (e) => {
    const pillBtn = e.target.closest('[data-jf-pill-group]');
    if (pillBtn) {
      const groupKey = pillBtn.getAttribute('data-jf-pill-group');
      const val = pillBtn.getAttribute('data-jf-pill-value') || '';
      if (!groupKey) return;

      state.form[groupKey] = val;

      const groupWrap = pillBtn.closest('.jf-pill-group');
      if (groupWrap) {
        groupWrap.querySelectorAll('[data-jf-pill-group]').forEach((btn) => {
          const active = btn === pillBtn;
          btn.classList.toggle('is-selected', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      }

      setFieldError(mount, groupKey, '');
      return;
    }

    const anotherBtn = e.target.closest('#jfSubmitAnotherBtn');
    if (anotherBtn) {
      if (getRemainingCooldownSeconds() > 0) return;
      state.form = createInitialFormState();
      state.lastReceipt = null;
      state.view = 'form';
      render();
    }
  });

  mount.addEventListener('change', (e) => {
    const target = e.target;
    if (!target || target.type !== 'checkbox') return;
    const groupKey = target.getAttribute('data-jf-check-group');
    if (!groupKey) return;

    const checkedVals = [];
    mount.querySelectorAll(`input[type="checkbox"][data-jf-check-group="${groupKey}"]`).forEach((cb) => {
      const label = cb.closest('.jf-check-pill');
      if (label) label.classList.toggle('is-checked', cb.checked);
      if (cb.checked) checkedVals.push(cb.value);
    });

    state.form[groupKey] = checkedVals;
    if (checkedVals.length > 0) {
      setFieldError(mount, groupKey, '');
    }
  });

  mount.addEventListener('input', (e) => {
    const target = e.target;
    if (!target || !target.name) return;
    const name = target.name;
    if (Object.prototype.hasOwnProperty.call(state.form, name)) {
      state.form[name] = target.value;
    }

    if (name === 'email') {
      if (EMAIL_REGEX.test(target.value.trim())) {
        setFieldError(mount, 'email', '');
      }
    } else if (name === 'name' || name === 'location' || name === 'discord' || name === 'motivation') {
      if (target.value.trim().length > 0) {
        setFieldError(mount, name, '');
      }
    }
  });

  mount.addEventListener('submit', (e) => {
    const form = e.target.closest('#bdcfJoinApplicationForm');
    if (!form) return;
    e.preventDefault();
    handleFormSubmit(mount);
  });
}

// ── Bootstrap ──
function initJoinForm() {
  const mount = document.getElementById(MOUNT_ID);
  if (!mount) return;
  bindDelegatedEvents();
  render();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initJoinForm);
} else {
  initJoinForm();
}
