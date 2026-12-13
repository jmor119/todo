// Audio is held in memory until explicit save. Never place clips in list JSON.
window.LoopsAudio = function (ui) {
  'use strict';
  let current,
    sequence = 0,
    stream,
    recorder,
    audioURL,
    timer,
    pending,
    sending = false;
  function release() {
    clearTimeout(timer);
    if (recorder?.state === 'recording') recorder.stop();
    stream?.getTracks().forEach((track) => track.stop());
    stream = recorder = null;
  }
  function clear() {
    sequence++;
    release();
    if (audioURL) URL.revokeObjectURL(audioURL);
    audioURL = current = pending = null;
    sending = false;
  }
  const btn = (name, text, css = '') => ui.act(name, text, '', css);
  const formats = ['audio/webm', 'audio/ogg', 'audio/mp4'];
  function render(blob) {
    if (audioURL) URL.revokeObjectURL(audioURL);
    const available =
      window.MediaRecorder &&
      navigator.mediaDevices?.getUserMedia &&
      formats.some((m) => MediaRecorder.isTypeSupported(m));
    const options = available
      ? btn('recordNote', blob ? 'Record again' : 'Start recording', 'soft')
      : '<p>Recording needs a supported browser with microphone access.</p>';
    const player = blob ? '<audio controls aria-label="Private voice note" style="width:100%"></audio>' : '';
    ui.modal(
      'audio',
      'Private voice note',
      '<blockquote>' +
        ui.esc(current.title) +
        '</blockquote>' +
        player +
        '<p>One clip per task · up to 30 seconds or 192 KiB. Audio stays private and is excluded from list exports, AI and sharing.</p>' +
        '<div class="inline">' +
        options +
        (pending
          ? btn('saveNote', current.exists ? 'Replace saved clip' : 'Save recording', 'primary')
          : '') +
        (current.exists ? btn('eraseNote', 'Delete saved clip', 'link danger') : '') +
        '</div>',
      '',
    );
    if (blob) {
      audioURL = URL.createObjectURL(blob);
      document.querySelector('#sheet audio').src = audioURL;
    }
  }
  async function open(item) {
    clear();
    const id = sequence;
    const x = await ui.store.memo({ id: item.id, action: 'load' });
    if (sequence !== id) return;
    current = { id: item.id, title: item.title, version: x.version, exists: !!x.audio };
    render(
      x.audio ? new Blob([Uint8Array.from(atob(x.audio), (c) => c.charCodeAt(0))], { type: x.format }) : null,
    );
  }
  async function start() {
    if (sending || !current) return;
    const id = ++sequence;
    sending = true;
    ui.modal('audio', 'Record a note', '<p>Allow microphone access to record up to 30 seconds.</p>', '');
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (id !== sequence) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = mic;
      const mimeType = formats.find((m) => MediaRecorder.isTypeSupported(m)),
        parts = [];
      recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24000 });
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      recorder.onstop = () => {
        if (id !== sequence) return;
        release();
        const clip = new Blob(parts, { type: mimeType });
        if (!clip.size || clip.size > 192 * 1024) {
          pending = null;
          render(null);
          ui.error(Error('Clip unavailable or too large. Try a shorter note.'));
          return;
        }
        pending = clip;
        render(clip);
      };
      recorder.onerror = () => {
        if (id === sequence) {
          release();
          ui.error(Error('Could not finish recording.'));
        }
      };
      recorder.start();
      ui.modal(
        'audio',
        'Recording…',
        '<p>Recording stops after 30 seconds. Review your clip before saving.</p>' +
          btn('stopNote', 'Stop and listen', 'primary'),
        '',
      );
      timer = setTimeout(release, 30000);
    } catch {
      if (id === sequence) {
        release();
        ui.error(Error('No microphone available. Check permission and try again.'));
      }
    } finally {
      if (id === sequence) sending = false;
    }
  }
  async function save(erase) {
    if (sending || !current || (!erase && !pending)) return;
    if (
      (erase || current.exists) &&
      !confirm(erase ? 'Delete this private recording?' : 'Replace the saved recording?')
    )
      return;
    const id = sequence,
      clip = pending;
    sending = true;
    try {
      const req = { id: current.id, version: current.version, action: erase ? 'erase' : 'record' };
      if (!erase) {
        const bytes = new Uint8Array(await clip.arrayBuffer());
        let value = '';
        for (let n = 0; n < bytes.length; n += 4096)
          value += String.fromCharCode(...bytes.subarray(n, n + 4096));
        req.audio = btoa(value);
        req.format = clip.type;
      }
      if (id !== sequence) return;
      await ui.store.memo(req);
      if (id === sequence) {
        ui.close();
        ui.flash(erase ? 'Voice note deleted.' : 'Voice note saved privately.');
      }
    } finally {
      if (id === sequence) sending = false;
    }
  }
  return { open, start, stop: release, save, clear };
};
