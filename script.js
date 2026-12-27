const watch = document.getElementById('watch');
const statusLine = document.getElementById('status');
const siteCount = 20;
let activeScan;

async function checkSite(site, controller) {
  const timeout = setTimeout(() => controller.abort(), 14000);
  try {
    const response = await fetch(`/api/scan?site=${site}`, {
      cache: 'no-store',
      signal: controller.signal
    });
    if (!response.ok) throw new Error('Gateway unavailable');
    const result = await response.json();
    if (result.site !== site || typeof result.available !== 'boolean') throw new Error('Invalid check');
    return result.available;
  } finally {
    clearTimeout(timeout);
  }
}

async function findSite() {
  if (watch.disabled) return;
  watch.disabled = true;
  const controller = new AbortController();
  activeScan = controller;
  try {
    for (let site = 1; site <= siteCount; site++) {
      statusLine.textContent = `Checking site ${site} of ${siteCount}…`;
      const available = await checkSite(site, controller);
      if (activeScan !== controller) return;
      if (available) {
        window.location.assign(`https://newtubu${site}.vercel.app/`);
        return;
      }
    }
    statusLine.textContent = 'All sites are unavailable. Try again shortly.';
  } catch {
    if (activeScan !== controller) return;
    statusLine.textContent = 'The check was interrupted. Press Watch now to retry.';
  } finally {
    if (activeScan === controller) activeScan = null;
  }
  watch.disabled = false;
}

watch.addEventListener('click', findSite);
window.addEventListener('pagehide', () => {
  activeScan?.abort();
  activeScan = null;
});
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    watch.disabled = false;
    statusLine.textContent = '';
  }
});
watch.disabled = false;
