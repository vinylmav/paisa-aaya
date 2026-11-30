import { useEffect, useRef, useState } from 'react';
import { STATUS, formatAmount, formatDay, formatPeriod, latestPayment, paymentVars } from '../shared/render.js';
import { Icon, STATUS_ICON } from './icons.jsx';

/* ---------- the voice ---------- */

export function MicButton({ phase, label, onPress, disabled }) {
  const icon = phase === 'listening' ? 'stop' : phase === 'speaking' ? 'speaker' : 'mic';
  return (
    <button
      type="button"
      className={`mic mic--${phase}`}
      onClick={onPress}
      disabled={disabled}
      aria-label={label}
      data-testid="mic"
    >
      <span className="mic__ring" aria-hidden />
      <Icon name={icon} size={30} strokeWidth={2} />
    </button>
  );
}

// Five bars. Real microphone level when we have it (Sarvam recording), a calm
// animation when the browser owns the mic and we cannot read it.
export function Waveform({ active, level = 0, animated = false }) {
  const bars = [0.55, 0.9, 1, 0.8, 0.5];
  return (
    <span className={`wave ${active ? 'wave--on' : ''} ${animated ? 'wave--auto' : ''}`} aria-hidden>
      {bars.map((base, i) => (
        <span
          key={i}
          className="wave__bar"
          style={animated ? { animationDelay: `${i * 0.11}s` } : { transform: `scaleY(${Math.max(0.18, base * (0.35 + level))})` }}
        />
      ))}
    </span>
  );
}

/* ---------- conversation ---------- */

export function Bubble({ who, text, children, ui, onReplay, rich = false, ghost = false }) {
  return (
    <div className={`bubble bubble--${who}${rich ? ' bubble--rich' : ''}${ghost ? ' bubble--ghost' : ''}`}>
      {rich ? (
        <>
          {children}
          <p className="bubble__said">{text}</p>
        </>
      ) : (
        <>
          <div className="bubble__text">{text}</div>
          {children}
        </>
      )}
      {who === 'app' && onReplay && !rich && (
        <button type="button" className="bubble__replay" onClick={onReplay} aria-label={ui.ask_repeat}>
          <Icon name="speaker" size={16} />
          <span>{ui.ask_repeat}</span>
        </button>
      )}
    </div>
  );
}

export function AnswerCard({ person, lang, content, callback, onReplay, onShare }) {
  const ui = content.ui;
  const answers = content.answers;
  const p = latestPayment(person);
  const meta = STATUS[p.status] ?? STATUS.processing;
  const v = paymentVars(person, lang, answers);
  const older = person.payments.slice(1);
  return (
    <section className={`card card--${meta.tone}`} data-testid="answer-card" aria-live="polite">
      <header className="card__head">
        <span className="card__badge">
          <Icon name={STATUS_ICON[meta.tone] ?? 'info'} size={18} strokeWidth={2.4} />
        </span>
        <div className="card__titles">
          <p className="card__label">{ui[meta.label]}</p>
          <p className="card__who">
            {v.name} · {v.scheme}
          </p>
        </div>
      </header>

      <div className={`card__amount ${p.status.startsWith('rejected') ? 'card__amount--void' : ''}`}>
        <span className="card__rupee">₹</span>
        {formatAmount(p.amount)}
      </div>

      <dl className="card__facts">
        <div>
          <dt>{ui.period}</dt>
          <dd>{v.dates}</dd>
        </div>
        <div>
          <dt>{ui.bank}</dt>
          <dd>
            {v.bank} ·· {person.last4}
          </dd>
        </div>
        {p.creditedOn && (
          <div>
            <dt>{ui.credited_on}</dt>
            <dd>{formatDay(p.creditedOn, lang)}</dd>
          </div>
        )}
      </dl>

      {meta.step && (
        <p className="card__step">
          <Icon name="bank" size={18} />
          <span>{ui[meta.step]}</span>
        </p>
      )}

      {callback && (
        <p className="card__callback">
          <Icon name="bell" size={16} />
          <span>{ui.callback_waiting}</span>
        </p>
      )}

      {older.length > 0 && (
        <details
          className="history"
          onToggle={(e) => {
            const el = e.currentTarget;
            if (el.open) requestAnimationFrame(() => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
          }}
        >
          <summary>
            <span>{ui.history}</span>
            <span className="history__count">{ui.payments_n.replace('{n}', String(older.length))}</span>
            <Icon name="chevronDown" size={16} />
          </summary>
          <ul className="history__list">
            {older.map((old) => {
              const om = STATUS[old.status] ?? STATUS.processing;
              return (
                <li key={old.id}>
                  <span className={`history__dot history__dot--${om.tone}`} aria-hidden />
                  <span className="history__when">{formatPeriod(person, old, lang, answers)}</span>
                  <span className="history__amt">₹{formatAmount(old.amount)}</span>
                  <span className={`history__state history__state--${om.tone}`}>{ui[om.label]}</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <div className="card__actions">
        <button type="button" onClick={onReplay}>
          <Icon name="speaker" size={17} />
          <span>{ui.ask_repeat}</span>
        </button>
        <button type="button" onClick={onShare}>
          <Icon name="share" size={17} />
          <span>{ui.share}</span>
        </button>
      </div>
    </section>
  );
}

export function EmptyState({ ui, items, onPick, onPrivacy }) {
  return (
    <div className="empty">
      <p className="empty__line">{ui.tagline}</p>
      <p className="empty__hint">
        <Icon name="mic" size={16} />
        {ui.idle_hint}
      </p>
      <ul className="trust">
        <li>
          <Icon name="idCard" size={18} />
          {ui.trust_1}
        </li>
        <li>
          <Icon name="globe" size={18} />
          {ui.trust_2}
        </li>
        <li>
          <Icon name="wifiOff" size={18} />
          {ui.trust_3}
        </li>
      </ul>
      <button type="button" className="empty__privacy" onClick={onPrivacy}>
        <Icon name="shield" size={15} />
        {ui.privacy}
      </button>
      <p className="empty__say">{ui.say_examples}</p>
      <div className="chips chips--stack">
        {items.map((c) => (
          <button type="button" key={c.intent} onClick={() => onPick(c)}>
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- sheets ---------- */

export function Sheet({ title, onClose, children, testid, closeLabel, className = '' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="scrim" onClick={onClose} role="presentation">
      <section
        className={`sheet ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testid}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sheet__head">
          <h2>{title}</h2>
          <button type="button" className="iconbtn" onClick={onClose} aria-label={closeLabel ?? 'Close'}>
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className="sheet__body">{children}</div>
      </section>
    </div>
  );
}

export function Keypad({ title, goLabel, onSubmit, onClose }) {
  const [digits, setDigits] = useState('');
  const press = (k) => setDigits((d) => (k === '⌫' ? d.slice(0, -1) : (d + k).slice(0, 16)));
  return (
    <section className="keypad" data-testid="keypad">
      <p className="keypad__title">{title}</p>
      <output className="keypad__display" data-testid="keypad-display">
        {digits || '—'}
      </output>
      <div className="keypad__grid">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map((k) => (
          <button type="button" key={k} onClick={() => press(k)} aria-label={k === '⌫' ? 'delete' : k}>
            {k}
          </button>
        ))}
        <button
          type="button"
          className="keypad__go"
          disabled={digits.length < 6}
          onClick={() => {
            onSubmit(digits);
            setDigits('');
            onClose?.();
          }}
        >
          {goLabel}
        </button>
      </div>
    </section>
  );
}

export function LanguageSheet({ ui, langs, current, onPick }) {
  return (
    <div className="langlist">
      {langs.map((l) => (
        <button
          type="button"
          key={l.code}
          className={`langlist__item ${l.code === current ? 'langlist__item--on' : ''}`}
          onClick={() => onPick(l.code)}
          aria-pressed={l.code === current}
        >
          <span className="langlist__native">{l.native}</span>
          <span className="langlist__en">{l.english}</span>
          {l.code === current && <Icon name="check" size={20} />}
        </button>
      ))}
    </div>
  );
}

export function ShareSheet({ ui, text, onClose }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };
  const canShare = typeof navigator !== 'undefined' && Boolean(navigator.share);
  return (
    <div className="share">
      <pre className="share__text" data-testid="share-text">
        {text}
      </pre>
      <p className="share__note">{ui.share_note}</p>
      <div className="share__actions">
        <button type="button" onClick={copy} data-testid="share-copy">
          <Icon name="copy" size={18} />
          {copied ? ui.copied : ui.share}
        </button>
        {canShare && (
          <button
            type="button"
            className="share__send"
            onClick={() => navigator.share({ text }).catch(() => {})}
          >
            <Icon name="arrowRight" size={18} />
            {ui.share}
          </button>
        )}
      </div>
    </div>
  );
}

export function PrivacySheet({ ui, version, onClose }) {
  return (
    <div className="privacy">
      <ul>
        <li>
          <Icon name="idCard" size={20} />
          <span>{ui.privacy_1}</span>
        </li>
        <li>
          <Icon name="shield" size={20} />
          <span>{ui.privacy_2}</span>
        </li>
        <li>
          <Icon name="info" size={20} />
          <span>{ui.privacy_3}</span>
        </li>
      </ul>
      <p className="privacy__version">
        Paisa Aaya v{version} · sample data
      </p>
      <button type="button" className="btn btn--wide" onClick={onClose}>
        {ui.close}
      </button>
    </div>
  );
}

/* ---------- demo panel (judges, and us) ---------- */

export function DemoPanel({ config, lang, micStatus, onClose, onAsk, onCredit, onReset, onPlayDemo, api, ui }) {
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
    <div className="panel" data-testid="demo-panel">
      <p className="panel__note">
        Every person, number and payment here is <b>sample data</b>.
      </p>
      <ul className="panel__status">
        <li>
          <span>Voice</span>
          <b>{config.sarvam ? 'Sarvam' : 'Browser'}</b>
        </li>
        <li>
          <span>Mic</span>
          <b>{micStatus}</b>
        </li>
        <li>
          <span>Phone calls</span>
          <b>{config.call ? `Sarvam → ${config.callTo}` : 'in-app ringing'}</b>
        </li>
        <li>
          <span>Version</span>
          <b>v{config.version}</b>
        </li>
      </ul>
      <div className="panel__row">
        <button type="button" onClick={onPlayDemo}>
          <Icon name="speaker" size={17} /> Play demo
        </button>
        <button
          type="button"
          onClick={async () => {
            await onReset();
            setMsg('Sample data reset.');
            refresh.current();
          }}
        >
          <Icon name="refresh" size={17} /> Reset
        </button>
      </div>
      {msg && (
        <p className="panel__msg" role="status">
          {msg}
        </p>
      )}
      <ul className="panel__people">
        {people.map((b) => {
          const p = latestPayment(b);
          const tone = STATUS[p.status]?.tone ?? 'wait';
          return (
            <li key={b.id}>
              <div className="panel__who">
                <b>{b.name[lang] ?? b.name.en}</b>
                <span className="muted">{b.scheme}</span>
                <span className="mono muted">{b.mobile}</span>
              </div>
              <div className="panel__tags">
                <span className={`tag tag--${tone}`}>{p.status}</span>
                {waiting(b.id) && <span className="tag tag--bell">callback</span>}
              </div>
              <div className="panel__actions">
                <button type="button" onClick={() => onAsk(b)}>
                  {ui.ask_check}
                </button>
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
              </div>
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn btn--wide" onClick={onClose}>
        {ui.close}
      </button>
    </div>
  );
}

/* ---------- incoming call ---------- */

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
      <div className="call__who">
        <div className="call__avatar" aria-hidden>
          ₹
        </div>
        <p className="call__title">{ui.incoming_call}</p>
        <p className="call__name">{name}</p>
      </div>
      <div className="call__actions">
        <button type="button" className="call__decline" onClick={onDecline}>
          <Icon name="phoneDown" size={24} />
          <span>{ui.decline}</span>
        </button>
        <button type="button" className="call__answer" onClick={onAnswer}>
          <Icon name="phone" size={24} />
          <span>{ui.answer}</span>
        </button>
      </div>
    </div>
  );
}
