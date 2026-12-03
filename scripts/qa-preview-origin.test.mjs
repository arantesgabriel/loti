import assert from 'node:assert/strict';
import test from 'node:test';
import { previewOrigin } from './qa-preview-origin.mjs';

test('accepts only the immutable Loti deployment host', () => {
  assert.equal(previewOrigin('https://loti-d1mith1t5-arantesgabriels-projects.vercel.app'), 'https://loti-d1mith1t5-arantesgabriels-projects.vercel.app');
  for (const value of [
    'https://dev.useloti.com', 'https://useloti.com',
    'https://loti-omega.vercel.app', 'http://loti-d1mith1t5-arantesgabriels-projects.vercel.app',
    'https://loti-d1mith1t5-arantesgabriels-projects.vercel.app.attacker.test',
    'https://attacker.test@loti-d1mith1t5-arantesgabriels-projects.vercel.app',
    'https://loti-d1mith1t5-arantesgabriels-projects.vercel.app:444',
    'https://loti-d1mith1t5-arantesgabriels-projects.vercel.app/login',
    'https://loti-d1mith1t5-arantesgabriels-projects.vercel.app/?x=1',
    'not a url',
  ]) assert.throws(() => previewOrigin(value));
});
