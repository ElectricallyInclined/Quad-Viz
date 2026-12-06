import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Quaternion } from 'three';
import { buildDrone, groundHeight } from '../src/drone.js';
import { readFlightCsv, setAircraftOrientation } from '../src/flights.js';
import { createOverlay } from '../src/overlay.js';

const flight = readFlightCsv([
  'time_s,x_m,y_m,z_m,roll_deg,pitch_deg,yaw_deg',
  '0.25,1,2,3,170,0,0',
  '0.75,3,6,7,-170,0,0',
].join('\n'), 'Reference');

test('samples by time in the primary coordinate frame and takes the short rotation', () => {
  const overlay = createOverlay(new Scene());
  overlay.load(flight);
  assert.equal(overlay.sample(0.5), true);
  assert.deepEqual(overlay.root.position.toArray(), [4, groundHeight + 5, 2]);
  const expected = setAircraftOrientation(new Quaternion(), [180, 0, 0]);
  assert.ok(overlay.root.quaternion.angleTo(expected) < 1e-7);
});

test('seeking works in either direction and never holds a missing pose', () => {
  const overlay = createOverlay(new Scene());
  assert.equal(overlay.sample(0), false);
  overlay.load(flight);
  assert.equal(overlay.sample(0.1), false);
  assert.equal(overlay.sample(0.75 + 1e-14), true);
  assert.equal(overlay.sample(0.8), false);
  assert.equal(overlay.sample(0.25), true);
  assert.equal(overlay.root.position.z, 1);
  overlay.load({ keyframes: [flight.keyframes[1]] });
  assert.equal(overlay.sample(0.25), false);
  assert.equal(overlay.sample(0.75), true);
});

test('tint and opacity affect only the comparison drone', () => {
  const scene = new Scene();
  const primary = buildDrone(scene);
  const overlay = createOverlay(scene);
  const original = primary.root.getObjectByName('Top battery').material;
  const color = original.color.clone();
  const body = overlay.root.getObjectByName('Top battery').material;
  overlay.style('#00cfff', 0.55);
  assert.equal(body.color.getHexString(), '00cfff');
  assert.equal(body.opacity, 0.55);
  assert.equal(body.depthWrite, false);
  overlay.style('#ff3366', 1);
  assert.equal(body.transparent, false);
  assert.equal(body.depthWrite, true);
  assert.ok(original.color.equals(color));
  assert.equal(original.opacity, 1);
  overlay.root.traverse(object => assert.equal(object.castShadow, false));
});
