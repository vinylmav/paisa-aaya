import { useEffect, useRef, useState } from 'react';
import { ivrKey, ivrStart } from '../shared/ivr.js';
import { speak, stopSpeaking } from './speech.js';
import { Icon } from './icons.jsx';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
const DTMF = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477], 7: [852, 1209], 8: [852, 1336], 9: [852, 1477], '*': [941, 1209], 0: [941, 1336], '#': [941, 1477] };

let toneCtx;
function tone(key) {
  try {
    toneCtx ??= new AudioContext();
    const t = toneCtx.currentTime;
    const gain = toneCtx.createGain();
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.setValueAtTime(0, t + 0.12);
    gain.connect(toneCtx.destination);
    for (const f of DTMF[key]) {
      const osc = toneCtx.createOscillator();
      osc.frequency.value = f;
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + 0.13);
    }
  } catch {
    // Tones are decoration.
  }
}

const mmss = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Call mode: the app behaves like a keypad phone calling the helpline. Runs in the browser with
 * no keys; with a Sarvam calling agent configured, it can also ring a real phone.
 */
export function CallMode({ config, contents, lang, api, registerCallback, onToast }) {
  const ui = contents[lang].ui;
  const [from, setFrom] = useState(config.demo[lang]);
  const [call, setCall] = useState(null); // { step, digits, caption, started }
  const [choose, setChoose] = useState(null);
  const [now, setNow] = useState(Date.now());
  const ivr = useRef(null);
  const token = useRef(0);

  const ctx = {
    answers: Object.fromEntries(Object.entries(contents).map(([l, c]) => [l, c.answers])),
    lookup: api.lookup,
    registerCallback,
  };

  useEffect(() => setFrom(config.demo[lang]), [lang, config]);
  useEffect(() => {
    if (!call) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [call]);
  useEffect(() => () => hangUp(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const sync = (patch) => setCall((c) => c && { ...c, step: ivr.current?.step, digits: ivr.current?.digits, ...patch });

  async function play(say, end) {
    const t = ++token.current;
    for (const s of say) {
      if (t !== token.current) return;
      sync({ caption: s.text });
      await speak(s.text, s.lang);
    }
    if (end && t === token.current) setTimeout(hangUp, 600);
  }

  function dial() {
    const r = ivrStart(from, ctx);
    ivr.current = r.state;
    setCall({ started: Date.now(), step: r.state.step, digits: '', caption: '' });
    play(r.say);
  }

  async function press(key) {
    tone(key);
    if (!ivr.current || ivr.current.step === 'ended') return;
    token.current += 1;
    stopSpeaking();
    const r = await ivrKey(ivr.current, key, ctx);
    ivr.current = r.state;
    sync({});
    play(r.say, r.end);
  }

  function hangUp() {
    token.current += 1;
    stopSpeaking();
    ivr.current = null;
    setCall(null);
  }

  async function ringReal(person) {
    setChoose(null);
    // A shared phone picks who first, so the real call only carries one person's details.
    if (!person) {
      const matches = await api.lookup(from).catch(() => []);
      if (!matches.length) return onToast('That number is not in the sample data.');
      if (matches.length > 1) return setChoose(matches.map((m) => ({ id: m.id, name: m.name[lang] ?? m.name.en })));
      person = matches[0].id;
    }
    try {
      const r = await api.startCall(from, lang, person);
      onToast(`Sarvam is ringing ${r.to} as ${r.name}.`);
    } catch (err) {
      onToast(`Call failed: ${err.message}`);
    }
    return undefined;
  }

  if (call) {
    return (
      <div className="phone" role="dialog" aria-label={ui.call_mode} data-testid="call-screen">
        <div className="phone__top">
          <span className="phone__mark">₹</span>
          <div>
            <p className="phone__name">Paisa Aaya</p>
            <p className="phone__timer">{mmss(now - call.started)}</p>
          </div>
        </div>
        <p className="phone__caption" data-testid="call-caption">
          {call.caption}
        </p>
        {call.step === 'enter_id' && (
          <output className="phone__digits" data-testid="call-digits">
            {call.digits || '·'}
          </output>
        )}
        <div className="phone__pad">
          {KEYS.map((k) => (
            <button type="button" key={k} onClick={() => press(k)} aria-label={`key ${k}`}>
              {k}
            </button>
          ))}
        </div>
        <button type="button" className="phone__end" onClick={hangUp} aria-label={ui.call_end}>
          <Icon name="phoneDown" size={24} />
          <span>{ui.call_end}</span>
        </button>
      </div>
    );
  }

  return (
    <section className="dial" data-testid="call-mode">
      <p className="dial__hint">{ui.call_hint}</p>
      <label className="dial__from">
        <span>{ui.calling_from}</span>
        <input
          inputMode="numeric"
          value={from}
          onChange={(e) => setFrom(e.target.value.replace(/[^\d+ ]/g, ''))}
          data-testid="calling-from"
        />
      </label>
      <button type="button" className="dial__call" onClick={dial} data-testid="dial">
        <Icon name="phone" size={30} strokeWidth={2} />
        <span>{ui.call_dial}</span>
      </button>
      {config.call === 'sarvam' && (
        <>
          <button type="button" className="dial__real" onClick={() => ringReal()}>
            <Icon name="phoneDown" size={18} />
            {ui.call_real}
            <small>→ {config.callTo}</small>
          </button>
          {choose && (
            <div className="actions actions--list">
              <p className="actions__title">{ui.who_for}</p>
              {choose.map((c) => (
                <button type="button" key={c.id} onClick={() => ringReal(c.id)}>
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
