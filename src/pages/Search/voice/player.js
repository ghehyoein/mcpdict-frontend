// Match IPAVoice.swift: one synthesis in flight, only the latest tap may play.
export class DictionaryVoice {
  cache = new Map();
  serial = 0;

  cancel() {
    this.active?.notify('idle');
    this.active = null;
    if (this.source) {
      this.source.onended = null;
      this.source.stop();
      this.source = null;
    }
  }

  reset() {
    this.cancel();
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = null;
    this.version = null;
    this.pendingVersion = null;
    this.ready = false;
    this.current = null;
    this.context?.close().catch(() => {});
    this.context = null;
    this.cache.clear();
  }

  fail() {
    const job = this.active;
    this.reset();
    job?.notify('failed');
  }

  timeout(ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.fail(), ms);
  }

  play(request, notify) {
    this.cancel();
    if (!request.ipa.trim() || new TextEncoder().encode(request.ipa).length > 8192) {
      notify('unsupported');
      return;
    }
    const job = { request, notify, key: JSON.stringify(request), id: ++this.serial };
    this.active = job;
    try {
      // Unlock audio during the click, including on iOS Safari.
      this.context ??= new (window.AudioContext || window.webkitAudioContext)();
      this.context.resume().catch(() => { if (this.active === job) this.fail(); });
      const cached = this.cache.get(job.key);
      if (cached) {
        this.start(job, cached);
        return;
      }
      notify(this.ready ? 'synthesizing' : 'loading');
      this.withVersion(() => {
        if (job !== this.active) return;
        job.version = this.version;
        if (globalThis.caches) this.restore(job);
        else { this.prepare(); this.drain(); }
      });
    } catch {
      this.fail();
    }
  }

  // Resolve once per dictionary session, before opening a cache or a worker.
  withVersion(run) {
    if (this.version) return run();
    if (!this.pendingVersion) {
      this.timeout(20000);
      this.pendingVersion = fetch('/ipa/current.json', { cache: 'no-store' })
        .then(response => {
          if (!response.ok) throw Error('Missing IPA version');
          return response.json();
        })
        .then(({ version }) => {
          if (typeof version !== 'string' || !/^[a-f0-9]{40}-[a-f0-9]{12}$/.test(version)) {
            throw Error('Invalid IPA version');
          }
          return version;
        });
    }
    const pending = this.pendingVersion;
    return pending.then(version => {
      if (this.pendingVersion !== pending) return;
      this.version = version;
      run();
    }).catch(() => { if (this.pendingVersion === pending) this.fail(); });
  }

  prepare() {
    if (!this.version) return this.withVersion(() => this.prepare());
    if (!this.worker) {
      const worker = new Worker('/ipa/' + this.version + '/worker.js');
      this.worker = worker;
      this.timeout(180000);
      worker.onerror = () => { if (worker === this.worker) this.fail(); };
      worker.onmessage = ({ data }) => {
        if (worker === this.worker) this.receive(data);
      };
    }
  }

  async diskKey(job) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(job.key));
    return '/ipa/generated/' + job.version + '/' + Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  }

  async restore(job) {
    job.checking = true;
    try {
      const key = await this.diskKey(job);
      const cache = await caches.open('mcpdict-wav-' + job.version);
      const hit = await cache.match(key);
      if (hit && this.active === job) {
        const audio = await this.context.decodeAudioData(await hit.arrayBuffer());
        if (this.active === job) this.start(job, audio);
        return;
      }
    } catch { /* Synthesize normally when browser storage is unavailable. */ }
    if (this.active !== job) return;
    job.checking = false;
    try { this.prepare(); this.drain(); } catch { this.fail(); }
  }

  async save(job, wav) {
    try {
      const cache = await caches.open('mcpdict-wav-' + job.version);
      await cache.put(await this.diskKey(job), new Response(wav));
      const keys = await cache.keys();
      for (const expired of keys.slice(0, Math.max(0, keys.length - 128))) await cache.delete(expired);
    } catch { /* A full or disabled disk cache must not interrupt playback. */ }
  }

  drain() {
    const job = this.active;
    if (!this.ready || this.current || !job || job.checking || this.source) return;
    this.current = job;
    job.notify('synthesizing');
    this.timeout(25000);
    this.worker.postMessage({ ...job.request, id: job.id, sandhi: false });
  }

  async receive(data) {
    if (data.loadingProgress && !this.ready) { this.timeout(180000); return; }
    if (data.fatal) return this.fail();
    if (data.ready) {
      this.ready = true;
      this.timeout(300000);
      this.drain();
      return;
    }
    const job = this.current;
    if (!job || job.id !== data.id) return;
    let buffer;
    try {
      if (data.wav?.length > 44) {
        const bytes = data.wav.buffer;
        buffer = await this.context.decodeAudioData(bytes.slice(0));
        if (globalThis.caches) void this.save(job, bytes);
      }
    } catch { /* Treat invalid output like an unsupported reading. */ }
    if (this.current !== job) return;
    this.current = null;
    this.timeout(300000);
    if (buffer) {
      if (this.cache.size >= 16) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(job.key, buffer);
    }
    if (this.active?.key === job.key) {
      if (buffer) this.start(this.active, buffer);
      else {
        this.active.notify('unsupported');
        this.active = null;
      }
    } else this.drain();
  }

  start(job, buffer) {
    if (!this.current) this.timeout(300000);
    try {
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.context.destination);
      source.onended = () => {
        if (this.source !== source) return;
        this.source = null;
        this.active = null;
        job.notify('idle');
      };
      source.start();
      this.source = source;
      job.notify('playing');
    } catch {
      this.fail();
    }
  }
}

export const voice = new DictionaryVoice();
