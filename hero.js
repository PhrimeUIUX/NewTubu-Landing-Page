// Native trailer overrides use the same TMDB-based series IDs as NewTubu.
// The bundled MP4s are the picture tracks of the publishers' promotional videos.
const nativeFeatures = [
  {
    id: 'anime-73223', title: 'Black Clover', originalTitle: 'ブラッククローバー',
    details: ['2017', 'Anime', 'Fantasy'],
    synopsis: 'Asta was born without magic. His best friend Yuno is a prodigy. Both dream of becoming the Wizard King.',
    artwork: '/assets/black-clover.webp', logo: '/assets/black-clover-title.webp',
    // Publisher PV: https://x.com/bclover_PR/status/907065145808920576
    sources: [
      { type: 'video/mp4', url: '/assets/anime-73223.mp4' },
      { type: 'application/vnd.apple.mpegurl', url: 'https://video.twimg.com/ext_tw_video/907064636842713088/pu/pl/1280x720/UG1uDIDaKPHeNClr.m3u8' }
    ]
  },
  {
    id: 'anime-85937', title: 'Demon Slayer: Kimetsu no Yaiba', originalTitle: '鬼滅の刃',
    details: ['2019', 'Anime', 'Fantasy'],
    synopsis: 'After a demon attack changes his family forever, Tanjiro sets out to find a cure for his little sister Nezuko.',
    artwork: '/assets/demon-slayer.webp', logo: '/assets/demon-slayer-title.webp',
    // Publisher PV: https://x.com/kimetsu_off/status/1167391513434710021
    sources: [
      { type: 'video/mp4', url: '/assets/anime-85937.mp4' },
      { type: 'application/vnd.apple.mpegurl', url: 'https://video.twimg.com/ext_tw_video/1167380760296189952/pu/pl/1280x720/47bn2VPw0xLE_oCA.m3u8' }
    ]
  }
];

const posterHoldMs = 5000;
const artworkRotationMs = 8000;
const playbackTimeoutMs = 12000;

export function startHero(apiBase) {
  const stage = document.getElementById('trailer-stage');
  const backdrop = document.querySelector('.backdrop');
  const heading = document.getElementById('feature-title');
  const original = document.querySelector('.original-title');
  const watch = document.getElementById('watch');
  const soundButton = document.getElementById('trailer-sound');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let entries = nativeFeatures;
  let current = entries[0];
  let video = null;
  let preferMuted = false;
  let sourceIndex = 0;
  let inView = true;
  let pageActive = true;
  let revealTimer, advanceTimer, stallTimer;

  function canAnimate() {
    return pageActive && inView && !document.hidden && !motion.matches && !watch.disabled;
  }

  // Track metadata is exposed differently by Safari, Firefox and Chromium.
  function hasSoundtrack(media) {
    if (media.audioTracks) return media.audioTracks.length > 0;
    if (typeof media.mozHasAudio === 'boolean') return media.mozHasAudio;
    if (typeof media.webkitAudioDecodedByteCount === 'number') return media.webkitAudioDecodedByteCount > 0;
    return true;
  }

  function updateSoundButton() {
    const hasAudio = video && sourceIndex === 0 && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && hasSoundtrack(video);
    soundButton.hidden = !video || !hasAudio || !canAnimate();
    if (soundButton.hidden) return;
    const label = video.muted ? 'Unmute trailer' : 'Mute trailer';
    soundButton.dataset.muted = String(video.muted);
    soundButton.setAttribute('aria-label', label);
    soundButton.title = label;
  }

  async function playVideo(media) {
    try {
      await media.play();
    } catch (error) {
      if (media !== video || !canAnimate() || error.name === 'AbortError') return;
      if (!media.muted && error.name === 'NotAllowedError') {
        preferMuted = true;
        media.muted = true;
        updateSoundButton();
        return playVideo(media);
      }
      fallback(media);
    }
  }

  soundButton.addEventListener('click', () => {
    if (!video || soundButton.hidden) return;
    preferMuted = !video.muted;
    video.muted = preferMuted;
    updateSoundButton();
    if (video.paused) void playVideo(video);
  });

  function clearTimers() {
    clearTimeout(revealTimer);
    clearTimeout(advanceTimer);
    clearTimeout(stallTimer);
  }

  function removeVideo() {
    const old = video;
    video = null;
    updateSoundButton();
    if (!old) return;
    old.pause();
    old.removeAttribute('src');
    old.load();
    old.remove();
  }

  function renderTitle(entry) {
    if (backdrop.getAttribute('src') !== entry.artwork) backdrop.src = entry.artwork || '/assets/gateway-sunset.webp';
    original.textContent = entry.originalTitle === entry.title ? '' : entry.originalTitle || '';
    original.hidden = !original.textContent;
    original.lang = entry.id.startsWith('anime-') ? 'ja' : 'ko';
    document.querySelector('.series-details').textContent = entry.details.join('  ·  ');
    document.querySelector('.synopsis').textContent = entry.synopsis || '';
    if (entry.logo && heading.querySelector('img')?.getAttribute('src') === entry.logo) return;
    heading.textContent = entry.title;
    if (!entry.logo) return;
    const logo = new Image();
    logo.alt = entry.title;
    logo.onload = () => { if (current.id === entry.id) heading.replaceChildren(logo); };
    logo.src = entry.logo;
  }

  function advance() {
    if (!canAnimate()) return;
    clearTimers();
    removeVideo();
    const next = entries.findIndex(entry => entry.id === current.id) + 1;
    current = entries[next % entries.length];
    sourceIndex = 0;
    renderTitle(current);
    sync();
  }

  function fallback(media) {
    if (media !== video) return;
    sourceIndex++;
    clearTimers();
    removeVideo();
    sync();
  }

  function waitForPlayback(media) {
    clearTimeout(revealTimer);
    clearTimeout(stallTimer);
    media.classList.remove('visible');
    if (canAnimate()) stallTimer = setTimeout(() => fallback(media), playbackTimeoutMs);
  }

  function createVideo() {
    const media = document.createElement('video');
    // Use the native file's own mix. The alternate HLS rendition contains picture only.
    media.defaultMuted = preferMuted || sourceIndex > 0;
    media.muted = media.defaultMuted;
    media.addEventListener('volumechange', () => { if (media === video) updateSoundButton(); });
    media.addEventListener('loadeddata', () => { if (media === video) updateSoundButton(); });
    media.addEventListener('timeupdate', () => {
      if (media === video && soundButton.hidden && canAnimate()) updateSoundButton();
    });
    media.playsInline = true;
    media.disablePictureInPicture = true;
    media.preload = 'auto';
    media.addEventListener('playing', () => {
      if (media !== video || !canAnimate()) return;
      clearTimeout(stallTimer);
      clearTimeout(revealTimer);
      revealTimer = setTimeout(() => {
        if (media === video && canAnimate() && !media.paused) media.classList.add('visible');
      }, posterHoldMs);
    });
    media.addEventListener('waiting', () => { if (media === video) waitForPlayback(media); });
    media.addEventListener('ended', () => { if (media === video) advance(); });
    media.addEventListener('error', () => fallback(media));
    media.src = current.sources[sourceIndex].url;
    stage.append(media);
    video = media;
    updateSoundButton();
    return media;
  }

  function sync() {
    updateSoundButton();
    if (!canAnimate()) {
      clearTimers();
      if (video) {
        video.classList.remove('visible');
        video.pause();
      }
      return;
    }
    if (!navigator.onLine || !current.sources?.[sourceIndex]) {
      clearTimers();
      removeVideo();
      advanceTimer = setTimeout(advance, artworkRotationMs);
      return;
    }
    // Safari can use the publisher's separate HLS picture rendition if the local MP4 fails.
    if (!video && sourceIndex > 0 && !document.createElement('video').canPlayType(current.sources[sourceIndex].type)) {
      sourceIndex++;
      return sync();
    }
    const media = video || createVideo();
    if (media.ended) return advance();
    if (!media.paused) return;
    waitForPlayback(media);
    void playVideo(media);
  }

  backdrop.addEventListener('error', () => {
    if (backdrop.getAttribute('src') !== '/assets/gateway-sunset.webp') backdrop.src = '/assets/gateway-sunset.webp';
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .51;
    sync();
  }, { threshold: .51 }).observe(stage);
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  window.addEventListener('pagehide', () => { pageActive = false; sync(); });
  window.addEventListener('pageshow', () => { pageActive = true; sync(); });
  new MutationObserver(sync).observe(watch, { attributes: true, attributeFilter: ['disabled'] });

  sync();
  // Keep the current playback position when fresh catalog metadata arrives.
  fetch(apiBase + '/featured', { signal: AbortSignal.timeout(7000) })
    .then(async response => {
      if (!response.ok) return;
      const featured = await response.json();
      if (!Array.isArray(featured) || !featured.length) return;
      const native = nativeFeatures.map(entry => {
        const live = featured.find(item => item.id === entry.id);
        return live ? { ...entry, title: live.title, originalTitle: live.originalTitle, details: live.details, synopsis: live.synopsis || entry.synopsis } : entry;
      });
      entries = [...native, ...featured.filter(item => !native.some(entry => entry.id === item.id))];
      current = entries.find(entry => entry.id === current.id) || current;
      renderTitle(current);
    }).catch(() => { /* Bundled features remain available when the catalog is offline. */ });
}
