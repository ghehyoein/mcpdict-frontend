// Browser worker adapted from mcpdict-ipa-tts/dev/ipa.html.in (GPL-3.0-or-later).
// See LICENSE.txt for source revisions and notices. Only fetch our own assets.
const loadFile = self.fetch.bind(self);
const directory = new URL('./', self.location.href);
const sessions = {};
let py, bridge;

// Versioned resources are identical for all dialects. Only cache verified bytes.
const checksums = {
  "engine.zip": "d5b54ed0c9b0aa3ae104d5e4ae66eda519f886400b363ea0d624dd523f1043fc",
  "ipa_oral.py.txt": "5eaedf1154acfde74a1cf0c6ba0820b868be846fdd3ae7ffb0dd5d542998d9f9",
  "ipa_request.py.in.txt": "c19e43c5a809776b0cfeafb29756ae14ab8761e6876a7d9a0b459b4ceaee894c",
  "ipa2tract_lite.onnx.bin": "b17609c60934df3872dacf37a4122b8f8f7da0311858d43d1690ef72fb547207",
  "numpy-2.0.2-cp312-cp312-pyodide_2024_0_wasm32.whl.bin": "967509805c92151b77665f44f09fce35e66e859dd1cdf3ef8d1e11cb069b7b58",
  "ort-wasm-simd-threaded.mjs.bin": "32a41226f3295157304ccc60ef2933f49f3b56b002e2a88caeff0c9c77c2ffba",
  "ort-wasm-simd-threaded.wasm.bin": "d2ea23e8af7a5bd304137beeea82f8affd741d5e0ca9dbda60e2e5ba77ed9393",
  "ort.wasm.min.js": "65e09376df69107e881b5c34d2d37aed333a366b6d941073ec518168e269b87d",
  "pyodide-lock.json.bin": "69064e045724f84eb99c81e2c936f9f222c7a99e9e436b62b57e7bb7b6431028",
  "pyodide.asm.js": "6b4c90de5b7172873f04f21884d0e9d2274e305fe32116558fe3e4fbe3618d51",
  "pyodide.asm.wasm.bin": "007877923a6b8a1417a6621ee978afdb3c67f6354c95396d4be2cd61a235633b",
  "pyodide.js": "b4cb23a53aba19c221659b9fb40a2f18281d685691dc06647fb0afd0681baf98",
  "python_stdlib.zip.bin": "5341b3529ad940b0a81ce3f7279eb5bc977775c4f6cf03ce3615d00e5a88f1f1",
  "tract2vox_lite.onnx.bin": "40b7c57ce0f8ac1f6f9fe9b22a2cd61c88a3ca9c3cec6bbaae65d427bd616701"
};
const storage = (async () => {
  try { return await self.caches.open('mcpdict-ipa-' + directory.pathname.split('/').filter(Boolean).pop()); }
  catch { return null; }
})();
let lastProgress = 0;
function progress() {
  if (Date.now() - lastProgress > 2000) {
    lastProgress = Date.now();
    postMessage({ loadingProgress: true });
  }
}

async function resource(name) {
  const url = new URL(name, directory);
  const cache = await storage;
  const saved = await cache?.match(url).catch(() => null);
  if (saved) { progress(); return saved; }
  const result = await loadFile(url, { cache: 'force-cache' });
  if (!result.ok) throw Error('Missing voice resource: ' + name);
  const reader = result.body.getReader();
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    progress();
  }
  const body = new Blob(chunks, { type: result.headers.get('Content-Type') || 'application/octet-stream' });
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await body.arrayBuffer()));
  const hash = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (hash !== checksums[name]) throw Error('Invalid voice resource: ' + name);
  const response = new Response(body);
  if (cache) await cache.put(url, response.clone()).catch(() => {});
  return response;
}

async function unpack(name) {
  const file = await resource(name + '.bin');
  const type = name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
  return new Response(file.body.pipeThrough(new DecompressionStream('gzip')), {
    headers: { 'Content-Type': type },
  });
}

self.infer = async (name, feeds) => {
  const session = sessions[name];
  const inputs = {};
  for (const key of session.inputNames) {
    const arr = feeds.get(key);
    const buffer = arr.getBuffer('f32');
    try {
      inputs[key] = new ort.Tensor('float32', buffer.data.slice(), Array.from(buffer.shape));
    } finally {
      buffer.release();
      arr.destroy();
    }
  }
  const out = (await session.run(inputs))[session.outputNames[0]];
  return { data: out.data, dims: Array.from(out.dims) };
};

async function initModels() {
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  const code = await (await unpack('ort-wasm-simd-threaded.mjs')).text();
  const mjs = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try {
    ort.env.wasm.wasmPaths = { mjs, wasm: directory + 'ort-wasm-simd-threaded.wasm' };
    const names = ['ipa2tract_lite.onnx', 'tract2vox_lite.onnx'];
    const models = await Promise.all(names.map(async name => (await unpack(name)).arrayBuffer()));
    for (const [index, name] of names.entries()) {
      const bytes = models[index];
      sessions[name] = await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'] });
    }
  } finally {
    URL.revokeObjectURL(mjs);
  }
}

async function initReader() {
  const [runtime, source, oral, request] = await Promise.all([
    loadPyodide({ indexURL: directory.href, packages: ['numpy'] }),
    resource('engine.zip').then(file => file.arrayBuffer()),
    resource('ipa_oral.py.txt').then(file => file.text()),
    resource('ipa_request.py.in.txt').then(file => file.text()),
  ]);
  py = runtime;
  bridge = request;
  py.unpackArchive(new Uint8Array(source), 'zip', { extractDir: '/engine' });
  py.runPython("import sys\nsys.path.insert(0, '/engine')\nfrom render import Reader, save\nfrom mcpdict import readings\nr = Reader()");
  py.runPython(oral + '\ninstall()');
}

async function start() {
  const scripts = await Promise.all(['pyodide.js', 'pyodide.asm.js', 'ort.wasm.min.js'].map(async name => {
    const response = await resource(name);
    return URL.createObjectURL(new Blob([await response.blob()], { type: 'text/javascript' }));
  }));
  try { importScripts(...scripts); }
  finally { scripts.forEach(url => URL.revokeObjectURL(url)); }
  self.fetch = req => {
    const url = new URL(req.url || req, directory);
    if (!url.href.startsWith(directory.href)) throw Error('Unexpected runtime URL');
    return unpack(url.pathname.split('/').pop());
  };
  await Promise.all([initModels(), initReader()]);
  self.onmessage = async ({ data }) => {
    try {
      // Table text is data, never part of the Python program.
      py.globals.set('request_json', JSON.stringify(data));
      await py.runPythonAsync(bridge);
      const wav = py.FS.readFile('/speech.wav');
      py.FS.unlink('/speech.wav');
      postMessage({ id: data.id, wav }, [wav.buffer]);
    } catch {
      postMessage({ id: data.id, error: true });
    }
  };
  postMessage({ ready: true });
}
start().catch(error => {
  console.error('IPA engine initialization failed', error);
  postMessage({ fatal: true });
});
