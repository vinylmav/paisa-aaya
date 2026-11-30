// The whole helpline, bundled. If the server cannot be reached — village network,
// a demo laptop on airplane mode — the app still answers from these files.
// Same data the server reads, so answers never disagree.

import sample from '../data/sample-beneficiaries.json';
import taPhrases from '../data/phrases.ta.json';
import hiPhrases from '../data/phrases.hi.json';
import enPhrases from '../data/phrases.en.json';
import taAnswers from '../data/answers.ta.json';
import hiAnswers from '../data/answers.hi.json';
import enAnswers from '../data/answers.en.json';
import taUi from '../data/ui.ta.json';
import hiUi from '../data/ui.hi.json';
import enUi from '../data/ui.en.json';

export const offlineBeneficiaries = sample.beneficiaries;
export const offlineDemo = sample.demo;

export const offlineContent = {
  ta: { phrases: taPhrases, answers: taAnswers, ui: taUi },
  hi: { phrases: hiPhrases, answers: hiAnswers, ui: hiUi },
  en: { phrases: enPhrases, answers: enAnswers, ui: enUi },
};

export const offlineConfig = {
  version: __APP_VERSION__,
  sarvam: false,
  call: null,
  callTo: null,
  sampleData: true,
  demo: sample.demo,
  demoAudio: {},
  offline: true,
};
