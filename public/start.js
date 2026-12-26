const startup = document.getElementById('startup');
const statusMessage = document.getElementById('status');
const retry = document.getElementById('retry');

function showStartupError(message) {
  statusMessage.textContent = message;
  retry.hidden = false;
}

if (location.protocol === 'file:') {
  statusMessage.textContent = 'LightRig needs a local web server. Run npm start in the LightRig folder, then open the studio.';
  document.getElementById('open-local').hidden = false;
} else {
  retry.addEventListener('click', () => location.reload());
  const timeout = setTimeout(() => {
    showStartupError('Still waiting for the studio controls. Check your connection to the server.');
  }, 12000);

  startup.addEventListener('studio-started', ({ detail }) => {
    clearTimeout(timeout);
    if (detail) showStartupError(detail);
    else startup.hidden = true;
  }, { once: true });

  import('./modules/light-rig/main.js').catch(error => {
    clearTimeout(timeout);
    console.error('LightRig startup failed', error);
    showStartupError('The studio files could not load. Reload the page or open LightRig on its local server.');
    if (location.hostname !== 'localhost') document.getElementById('open-local').hidden = false;
  });
}
