import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { readFileSync, rmSync } from 'node:fs';
import { compileFunction } from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, '.test-build');
let automation;
let pluginDefs;
let projectUtils;

before(async () => {
  await build({
    entryPoints: [
      path.join(root, 'src/audio/automation.ts'),
      path.join(root, 'src/audio/pluginDefs.ts'),
      path.join(root, 'src/projectUtils.ts'),
    ],
    outdir: outDir,
    format: 'esm',
    bundle: true,
    platform: 'node',
    logLevel: 'silent',
  });
  const load = (name) => import(pathToFileURL(path.join(outDir, 'audio', name)).href);
  automation = await load('automation.js');
  pluginDefs = await load('pluginDefs.js');
  projectUtils = await import(pathToFileURL(path.join(outDir, 'projectUtils.js')).href);
});

test.after(() => rmSync(outDir, { recursive: true, force: true }));

test('automationValueAt: empty curve defaults to unity gain', () => {
  assert.equal(automation.automationValueAt([], 3.2), 1);
});

test('automationValueAt: clamps to first/last point and interpolates linearly', () => {
  const points = [
    { id: 'b', time: 2, value: 0.5 },
    { id: 'a', time: 1, value: 1 },
  ];
  assert.equal(automation.automationValueAt(points, 0), 1);
  assert.equal(automation.automationValueAt(points, 1.5), 0.75);
  assert.equal(automation.automationValueAt(points, 5), 0.5);
});

test('scheduleAutomation: writes unity when there are no points', () => {
  const calls = [];
  const param = { setValueAtTime: (v, t) => calls.push(['set', v, t]), linearRampToValueAtTime: (v, t) => calls.push(['ramp', v, t]) };
  automation.scheduleAutomation(param, [], 1, 0, 4);
  assert.deepEqual(calls, [['set', 1, 1]]);
});

test('scheduleAutomation: ramps only through points inside the window', () => {
  const calls = [];
  const param = { setValueAtTime: (v, t) => calls.push(['set', v, t]), linearRampToValueAtTime: (v, t) => calls.push(['ramp', v, t]) };
  const points = [{ id: '1', time: 0.5, value: 0.5 }, { id: '2', time: 1, value: 0.8 }, { id: '3', time: 5, value: 0.2 }];
  automation.scheduleAutomation(param, points, 10, 0.25, 2);
  // Before the first point the curve holds the first value, then ramps through in-window points.
  assert.deepEqual(calls, [['set', 0.5, 10], ['ramp', 0.5, 10.25], ['ramp', 0.8, 10.75]]);
});

test('every plugin definition has valid, in-range defaults and unique keys', () => {
  for (const definition of pluginDefs.PLUGIN_LIST) {
    const keys = definition.params.map((param) => param.key);
    assert.equal(new Set(keys).size, keys.length, `${definition.type} has duplicate param keys`);
    for (const param of definition.params) {
      assert.ok(param.min <= param.defaultValue && param.defaultValue <= param.max, `${definition.type}.${param.key} default out of range`);
    }
  }
});

test('createPlugin fills every default parameter', () => {
  for (const definition of pluginDefs.PLUGIN_LIST) {
    const plugin = pluginDefs.createPlugin(definition.type);
    assert.equal(plugin.enabled, true);
    for (const param of definition.params) {
      assert.equal(plugin.params[param.key], param.defaultValue);
    }
  }
});

test('Bit Bandit exposes sample-rate reduction with a safe default', () => {
  const crusher = pluginDefs.PLUGIN_DEFINITIONS.bitcrusher;
  const rate = crusher.params.find((param) => param.key === 'rate');
  assert.ok(rate, 'rate parameter is missing');
  assert.ok(rate.defaultValue >= rate.min && rate.defaultValue <= rate.max);
});

test('formatParamValue renders human-readable units', () => {
  assert.equal(pluginDefs.formatParamValue(0.5, '%'), '50%');
  assert.equal(pluginDefs.formatParamValue(2500, 'Hz'), '2.50 kHz');
  assert.equal(pluginDefs.formatParamValue(0.012, 's'), '12 ms');
  assert.equal(pluginDefs.formatParamValue(12000, 'Hz'), '12.0 kHz');
});

test('snapTime aligns to the musical grid and passes through when snap is off', () => {
  const bar = projectUtils.getBarDuration(120);
  assert.equal(bar, 2);
  assert.equal(projectUtils.snapTime(2.3, 'bar', 120), 2);
  assert.equal(projectUtils.snapTime(2.3, 'off', 120), 2.3);
  assert.equal(projectUtils.snapTime(0.6, '1/4', 120), 0.5);
});

test('every BandLab-inspired effect is registered with parameters', () => {
  const expected = [
    'digiComp', 'fbkComp', 'gtrSqueeze', 'multiBandComp', 'shaper',
    'dDelay', 'filterEcho', 'vocalVerb', 'shimmer', 'tapeSim',
    'deltaDriver', 'valveScreamer', 'distortionPlus', 'buzzface', 'fuzzScreamer',
    'houseOfMetal', 'mousepro', 'puffPie',
    'phaser', 'vibeToo', 'flanger', 'tremolo', 'autoPan', 'ottawa', 'gater',
    'harmonizer', 'voiceCleaner',
  ];
  for (const type of expected) {
    const definition = pluginDefs.PLUGIN_DEFINITIONS[type];
    assert.ok(definition, `${type} is not registered`);
    assert.ok(definition.params.length > 0, `${type} has no parameters`);
    assert.ok(definition.name.length > 0, `${type} has no display name`);
  }
});

test('worklet source compiles and registers every processor', () => {
  const source = readFileSync(path.join(root, 'src/audio/worklets.ts'), 'utf8');
  const marker = 'const WORKLET_SOURCE = `';
  const start = source.indexOf(marker) + marker.length;
  const end = source.indexOf('`;', start);
  assert.ok(start > marker.length - 1 && end > start, 'WORKLET_SOURCE template literal not found');
  const code = source.slice(start, end);
  // compileFunction parses the worklet module without executing it, so a
  // syntax error in the injected processor string fails the suite.
  compileFunction(code, [], { filename: 'nova-worklets.js' });
  for (const name of ['nova-autotune', 'nova-gate', 'nova-deesser', 'nova-peak-limiter', 'nova-bitcrusher', 'nova-pitch-shift', 'nova-autowah']) {
    assert.ok(code.includes(`registerProcessor('${name}'`), `${name} is not registered`);
  }
});

test('Ping Pong Delay exposes tempo-synced left/right divisions', () => {
  const definition = pluginDefs.PLUGIN_DEFINITIONS.delay;
  const left = definition.params.find((param) => param.key === 'leftDelay');
  const right = definition.params.find((param) => param.key === 'rightDelay');
  assert.ok(left?.options?.some((option) => option.label === '1/4'));
  assert.ok(right?.options?.some((option) => option.label === '1/8T'));
  assert.ok(definition.params.some((param) => param.key === 'mix'));
  assert.ok(definition.params.some((param) => param.key === 'feedback'));
  assert.ok(definition.params.some((param) => param.key === 'cutoff'));
  assert.ok(definition.params.some((param) => param.key === 'spread'));
});
