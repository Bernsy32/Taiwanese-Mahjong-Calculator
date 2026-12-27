// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { loadApiKey, saveApiKey, setupLink, takeKeyFromLink } from './apiKey';

afterEach(() => { saveApiKey(''); history.replaceState(null, '', '/'); });

it('a setup link saves the key and clears it from the address bar', () => {
  const link = setupLink('sk-ant-test+key/=');
  expect(link).toContain('#key=');
  history.replaceState(null, '', new URL(link).pathname + new URL(link).hash);
  expect(takeKeyFromLink()).toBe('sk-ant-test+key/=');
  expect(loadApiKey()).toBe('sk-ant-test+key/=');
  expect(location.hash).toBe('');
});

it('a normal visit leaves the stored key alone', () => {
  saveApiKey('kept');
  expect(takeKeyFromLink()).toBe('');
  expect(loadApiKey()).toBe('kept');
});
