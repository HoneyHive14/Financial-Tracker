function installButtonSounds() {
  const toggle = document.getElementById('sound-toggle');
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!toggle || !Audio) return;

  const preference = 'finance-tracker/button-sounds';
  const controls = 'button, a.button, .brand, .nav-item, .panel-link, .sync-alert a, input[type="checkbox"]';
  let enabled = true;
  let audio;
  try { enabled = localStorage.getItem(preference) !== 'off'; }
  catch { /* Keep the preference in memory if browser storage is blocked. */ }

  function renderSoundToggle() {
    const symbol = enabled
      ? '<path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>'
      : '<path d="m16 10 4 4m0-4-4 4"/>';
    toggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
      + 'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l4-4v14l-4-4H4z"/>'
      + symbol + '</svg><span class="sound-label" aria-hidden="true">Sound ' + (enabled ? 'on' : 'off') + '</span>';
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = enabled ? 'Mute button sounds' : 'Enable button sounds';
    toggle.hidden = false;
  }

  function playButtonSound() {
    try {
      audio ||= new Audio();
      function tap() {
        if (!enabled) return;
        const start = audio.currentTime;
        const end = start + 0.075;
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        tone.type = 'triangle';
        tone.frequency.setValueAtTime(680, start);
        tone.frequency.exponentialRampToValueAtTime(460, end);
        volume.gain.setValueAtTime(0.0001, start);
        volume.gain.exponentialRampToValueAtTime(0.055, start + 0.008);
        volume.gain.exponentialRampToValueAtTime(0.0001, end);
        tone.connect(volume);
        volume.connect(audio.destination);
        tone.onended = () => { tone.disconnect(); volume.disconnect(); };
        tone.start(start);
        tone.stop(end);
      }
      if (audio.state === 'running') tap();
      else audio.resume().then(tap).catch(() => {});
    } catch { /* Leave controls usable if the device cannot play audio. */ }
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(preference, enabled ? 'on' : 'off'); }
    catch { /* The setting still applies on this page. */ }
    renderSoundToggle();
    if (enabled) playButtonSound();
  });
  document.addEventListener('click', (event) => {
    if (!event.isTrusted || !enabled) return;
    const control = event.target.closest?.(controls);
    if (control && control !== toggle && !control.matches(':disabled, [aria-disabled="true"]')) playButtonSound();
  }, true);
  renderSoundToggle();
}

installButtonSounds();
