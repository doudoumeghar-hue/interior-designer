// ── State ──────────────────────────────────────────────────────────────────────
const state = {
  style:      'scandinave',
  color:      'neutre',
  furniture:  'canape_l',
  bbq:        true,
  parasol:    true,
  mur_vegetal: true,
  rangement:  false,
  plantes:    true,
  eclairage:  false,
  currentPreset: '1',
  uploadedBase64: null,
};

// ── Option selectors ────────────────────────────────────────────────────────────
document.querySelectorAll('[data-group]').forEach(btn => {
  btn.addEventListener('click', () => {
    const { group, value } = btn.dataset;
    document.querySelectorAll(`[data-group="${group}"]`).forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state[group] = value;
  });
});

// ── Extra checkboxes ────────────────────────────────────────────────────────────
document.querySelectorAll('.extra input[type=checkbox]').forEach(cb => {
  cb.addEventListener('change', () => { state[cb.name] = cb.checked; });
});

// ── Preset selection ────────────────────────────────────────────────────────────
document.querySelectorAll('.preset-thumb').forEach(thumb => {
  thumb.addEventListener('click', () => {
    document.querySelectorAll('.preset-thumb').forEach(t => t.classList.remove('active'));
    thumb.classList.add('active');
    state.currentPreset = thumb.dataset.preset;
    state.uploadedBase64 = null;
    document.getElementById('originalImg').src = `/presets/${state.currentPreset}.jpg`;
  });
});

// ── File upload ─────────────────────────────────────────────────────────────────
document.getElementById('fileInput').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    state.uploadedBase64 = ev.target.result;
    state.currentPreset = null;
    document.getElementById('originalImg').src = ev.target.result;
    document.querySelectorAll('.preset-thumb').forEach(t => t.classList.remove('active'));
  };
  reader.readAsDataURL(file);
  e.target.value = '';
});

// ── Helpers ─────────────────────────────────────────────────────────────────────
function showError(msg) {
  const bar = document.getElementById('errorBar');
  document.getElementById('errorMsg').textContent = msg;
  bar.style.display = 'flex';
}

async function presetToBase64(presetId) {
  const res = await fetch(`/presets/${presetId}.jpg`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ── Generate ─────────────────────────────────────────────────────────────────────
async function generate() {
  const btn      = document.getElementById('generateBtn');
  const overlay  = document.getElementById('loadingOverlay');
  const errorBar = document.getElementById('errorBar');

  btn.disabled = true;
  overlay.style.display = 'flex';
  errorBar.style.display = 'none';

  try {
    // Resolve image base64
    const imageBase64 = state.uploadedBase64 || await presetToBase64(state.currentPreset || '1');

    const options = {
      style:      state.style,
      color:      state.color,
      furniture:  state.furniture,
      bbq:        state.bbq,
      parasol:    state.parasol,
      mur_vegetal: state.mur_vegetal,
      rangement:  state.rangement,
      plantes:    state.plantes,
      eclairage:  state.eclairage,
    };

    const res = await fetch('/api/generate', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ imageBase64, options }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Erreur serveur (${res.status})`);

    // Show result
    const resultImg         = document.getElementById('resultImg');
    const resultPlaceholder = document.getElementById('resultPlaceholder');
    const resultBar         = document.getElementById('resultBar');

    resultImg.src           = data.imageUrl + '?t=' + Date.now();
    resultImg.style.display = 'block';
    resultPlaceholder.style.display = 'none';
    resultBar.style.display = 'flex';

    document.getElementById('promptText').textContent = data.prompt;

    // Download
    document.getElementById('downloadBtn').onclick = () => {
      const a = document.createElement('a');
      a.href = data.imageUrl;
      a.download = `terrace-${state.style}-${state.color}.png`;
      a.click();
    };

  } catch (err) {
    showError(err.message);
  } finally {
    btn.disabled = false;
    overlay.style.display = 'none';
  }
}

document.getElementById('generateBtn').addEventListener('click', generate);
document.getElementById('regenerateBtn')?.addEventListener('click', generate);
