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
      if (!this.worker) {
        const worker = new Worker('/ipa/29b5c32/worker.js?cache=1');
        this.worker = worker;
        this.timeout(180000);
        worker.onerror = () => { if (worker === this.worker) this.fail(); };
        worker.onmessage = ({ data }) => {
          if (worker === this.worker) this.receive(data);
        };
      }
      this.drain();
    } catch {
      this.fail();
    }
  }

  drain() {
    const job = this.active;
    if (!this.ready || this.current || !job || this.source) return;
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
      this.timeout(90000);
      this.drain();
      return;
    }
    const job = this.current;
    if (!job || job.id !== data.id) return;
    let buffer;
    try {
      if (data.wav?.length > 44) buffer = await this.context.decodeAudioData(data.wav.buffer);
    } catch { /* Treat invalid output like an unsupported reading. */ }
    if (this.current !== job) return;
    this.current = null;
    this.timeout(90000);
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
    if (!this.current) this.timeout(90000);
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
