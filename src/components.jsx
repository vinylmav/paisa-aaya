import { useEffect, useRef, useState } from 'react';
import { STATUS, formatAmount, formatDay, paymentVars, latestPayment } from '../shared/render.js';

export function MicButton({ phase, label, onPress, disabled }) {
  const icon = { listening: '■', thinking: '…', speaking: '🔊' }[phase] ?? '🎤';
  return (
    <button
      type="button"
      className={`mic mic--${phase}`}
      onClick={onPress}
      disabled={disabled}
      aria-label={label}
      data-testid="mic"
    >
      <span className="mic__icon" aria-hidden>{icon}</span>
      <span className="mic__label">{label}</span>
    </button>
  );
}

export function AnswerCard({ person, lang, content, callback, onReplay }) {
  const p = latestPayment(person);
  const meta = STATUS[p.status] ?? STATUS.processing;
  const v = paymentVars(person, lang, content.answers);
  const mark = { ok: '✓', wait: '⏳', bad: '✕' }[meta.tone];
  return (
    <section className={`card card--${meta.tone}`} data-testid="answer-card" aria-live="polite">
      <div className="card__head">
        <span className="card__mark" aria-hidden>{mark}</span>
        <div>
          <div className="card__label">{content.ui[meta.label]}</div>
          <div className="card__who">{v.name} · {v.scheme}</div>
        </div>
      </div>
      <div className="card__amount">₹{formatAmount(p.amount)}</div>
      <dl className="card__facts">
        <div><dt>{content.ui.period}</dt><dd>{v.dates}</dd></div>
        <div><dt>{content.ui.bank}</dt><dd>{v.bank} ••{person.last4}</dd></div>
        {p.creditedOn && <div><dt>{content.ui.credited_on}</dt><dd>{formatDay(p.creditedOn, lang)}</dd></div>}
      </dl>
      {meta.step && (
        <div className="card__step">
          <div className="card__icons" aria-hidden>{meta.icons.map((i, n) => <span key={n}>{i}</span>)}</div>
          <div className="card__steptext">{content.ui[meta.step]}</div>
        </div>
      )}
      {callback && <div className="card__callback">📞 {content.ui.callback_waiting}</div>}
      <button type="button" className="card__replay" onClick={onReplay}>🔁 {content.ui.ask_repeat}</button>
    </section>
  );
}

export function Keypad({ title, goLabel, onSubmit }) {
  const [digits, setDigits] = useState('');
  const press = (k) => setDigits((d) => (k === '⌫' ? d.slice(0, -1) : (d + k).slice(0, 16)));
  return (
    <section className="keypad" data-testid="keypad">
      <div className="keypad__title">{title}</div>
      <output className="keypad__display" data-testid="keypad-display">{digits || '—'}</output>
      <div className="keypad__grid">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map((k) => (
          <button type="button" key={k} onClick={() => press(k)} aria-label={k === '⌫' ? 'delete' : k}>{k}</button>
        ))}
        <button
          type="button"
          className="keypad__go"
          disabled={digits.length < 6}
          onClick={() => {
            onSubmit(digits);
            setDigits('');
          }}
        >
          {goLabel}
        </button>
      </div>
    </section>
  );
}

// Classic Indian ringback-ish double ring, generated so we ship no audio files.
function useRing(active) {
  useEffect(() => {
    if (!active) return undefined;
    const ctx = new AudioContext();
    let stopped = false;
    const burst = () => {
      if (stopped) return;
      [0, 0.45].forEach((offset) => {
        const t = ctx.currentTime + offset;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
        gain.gain.setValueAtTime(0.25, t + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        gain.connect(ctx.destination);
        [400, 450].forEach((f) => {
          const osc = ctx.createOscillator();
          osc.frequency.value = f;
          osc.connect(gain);
          osc.start(t);
          osc.stop(t + 0.4);
        });
      });
      navigator.vibrate?.([400, 200, 400]);
    };
    burst();
    const timer = setInterval(burst, 2000);
    return () => {
      stopped = true;
      clearInterval(timer);
      ctx.close();
    };
  }, [active]);
}

export function IncomingCall({ ui, name, onAnswer, onDecline }) {
  useRing(true);
  return (
    <div className="call" role="dialog" aria-label={ui.incoming_call} data-testid="incoming-call">
      <div className="call__pulse" aria-hidden>₹</div>
      <div className="call__title">{ui.incoming_call}</div>
      <div className="call__name">{name}</div>
      <div className="call__actions">
        <button type="button" className="call__decline" onClick={onDecline}>✕ {ui.decline}</button>
        <button type="button" className="call__answer" onClick={onAnswer}>📞 {ui.answer}</button>
      </div>
    </div>
  );
}

export function DemoPanel({ config, lang, micStatus, voiceNote, onClose, onAsk, onCredit, onReset, onPlayDemo, api }) {
  const [people, setPeople] = useState([]);
  const [callbacks, setCallbacks] = useState([]);
  const [msg, setMsg] = useState('');
  const refresh = useRef(null);
  refresh.current = async () => {
    const [b, c] = await Promise.all([api.beneficiaries(), api.callbacks()]);
    setPeople(b);
    setCallbacks(c);
  };
  useEffect(() => {
    refresh.current();
  }, []);

  const waiting = (id) => callbacks.some((c) => c.beneficiaryId === id && c.status === 'waiting');

  return (
    <div className="panel" role="dialog" aria-label="Demo panel" data-testid="demo-panel">
      <div className="panel__head">
        <strong>Demo panel</strong>
        <button type="button" onClick={onClose} aria-label="close">✕</button>
      </div>
      <p className="panel__note">All people, numbers and payments below are <b>sample data</b>.</p>
      <ul className="panel__status">
        <li>Voice: {config.sarvam ? 'Sarvam (key set)' : 'browser'}{voiceNote ? ` · ${voiceNote}` : ''}</li>
        <li>Mic: {micStatus}</li>
        <li>
          Real callback call:{' '}
          {config.call ? `${{ sarvam: 'Sarvam calling agent', twilio: 'Twilio' }[config.call]} → ${config.callTo}` : 'off (in-app call screen)'}
        </li>
      </ul>
      <div className="panel__row">
        <button type="button" onClick={onPlayDemo}>▶ Play demo</button>
        <button
          type="button"
          onClick={async () => {
            await onReset();
            setMsg('Sample data reset.');
            refresh.current();
          }}
        >
          ↺ Reset sample data
        </button>
      </div>
      {msg && <p className="panel__msg" role="status">{msg}</p>}
      <table className="panel__table">
        <tbody>
          {people.map((b) => {
            const p = latestPayment(b);
            return (
              <tr key={b.id}>
                <td>
                  <div><b>{b.name[lang] ?? b.name.en}</b> <span className="muted">{b.scheme}</span></div>
                  <div className="muted mono">{b.mobile}</div>
                  <div className={`pill pill--${STATUS[p.status]?.tone}`}>{p.status}{waiting(b.id) ? ' · 📞 waiting' : ''}</div>
                </td>
                <td className="panel__actions">
                  <button type="button" onClick={() => onAsk(b)}>Ask</button>
                  {p.status !== 'credited' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await onCredit(b);
                        setMsg(r);
                        refresh.current();
                      }}
                    >
                      Mark credited
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
