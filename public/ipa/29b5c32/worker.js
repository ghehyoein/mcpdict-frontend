// Browser worker adapted from mcpdict-ipa-tts/dev/ipa.html.in (GPL-3.0-or-later).
// See LICENSE.txt for source revisions and notices. Only fetch our own assets.
const loadFile = self.fetch.bind(self);
const directory = new URL('./', self.location.href);
const sessions = {};
let py, bridge;

async function resource(name) {
  const result = await loadFile(new URL(name, directory));
  if (!result.ok) throw Error('Missing voice resource: ' + name);
  return result;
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
    for (const name of ['ipa2tract_lite.onnx', 'tract2vox_lite.onnx']) {
      const bytes = await (await unpack(name)).arrayBuffer();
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
  importScripts('pyodide.js', 'pyodide.asm.js', 'ort.wasm.min.js');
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
