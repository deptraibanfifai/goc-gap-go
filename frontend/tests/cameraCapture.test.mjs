import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getCameraCaptureSize } from '../src/utils/cameraCapture.js';

test('camera capture scales large landscape and portrait frames without upscaling', () => {
  assert.deepEqual(getCameraCaptureSize(4000, 3000), { width: 2560, height: 1920 });
  assert.deepEqual(getCameraCaptureSize(1080, 1920), { width: 1080, height: 1920 });
});

test('camera capture rejects dimensions before the camera is ready', () => {
  assert.equal(getCameraCaptureSize(0, 1080), null);
});
