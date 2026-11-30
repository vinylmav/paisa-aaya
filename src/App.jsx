import { useEffect, useRef, useState } from 'react';
import { initialState, respond } from '../shared/engine.js';
import { LANGS, fill } from '../shared/render.js';
import { api } from './api.js';
import { canListen, listen, setDemoAudio, setSarvam, speak, stopSpeaking } from './speech.js';
import {
  AnswerCard,
  Bubble,
  DemoPanel,
  EmptyState,
  IncomingCall,
  Keypad,
  LanguageSheet,
  MicButton,
  PrivacySheet,
  ShareSheet,
  Sheet,
  Waveform,
} from './components.jsx';
import { Icon } from './icons.jsx';
import { CallMode } from './CallMode.jsx';

const LANG_META = [
  { code: 'ta', native: 'தமிழ்', english: 'Tamil' },
  { code: 'hi', native: 'हिंदी', english: 'Hindi' },
  { code: 'en', native: 'English', english: 'English' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const savedLang = () => {
  const l = localStorage.getItem('paisa-aaya.lang');
  return LANGS.includes(l) ? l : 'ta';
};

export default function App() {
  const [config, setConfig] = useState(null);
  const [contents, setContents] = useState({});
  const [lang, setLang] = useState(savedLang);
  const [phase, setPhase] = useState('idle');
  const [turns, setTurns] = useState([]);
  const [reply, setReply] = useState(null);
  const [interim, setInterim] = useState('');
  const [level, setLevel] = useState(0);
  const [micStatus, setMicStatus] = useState('checking');
  const [sheet, setSheet] = useState(null);
  const [shareText, setShareText] = useState('');
  const [toast, setToast] = useState('');
  const [mode, setMode] = useState('app');
  const [ringing, setRinging] = useState(null);
  const [fatal, setFatal] = useState(false);
  const [offline, setOffline] = useState(false);

  const convo = useRef(initialState());
  const listening = useRef(null);
  const myCallbacks = useRef(new Set());
  const logoTaps = useRef([]);
  const turnId = useRef(0);
  const chatRef = useRef(null);
  const latest = useRef({});
  latest.current = { lang, contents, config, micStatus };

  const content = contents[lang];

  useEffect(() => {
    let alive = true;
    api.config()
      .then((c) => {
        if (!alive) return;
      setConfig(c);
      setSarvam(Boolean(c.sarvam));
      setDemoAudio(c.demoAudio);
      setOffline(Boolean(c.offline));
        setMicStatus(canListen() ? 'ready' : 'unavailable');
      })
      .catch(() => alive && setFatal(true));
    Promise.all(LANGS.map((l) => api.content(l))).then((all) => {
      if (!alive) return;
      setContents(Object.fromEntries(LANGS.map((l, i) => [l, all[i]])));
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('paisa-aaya.lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [turns, interim]);

  const ui = content?.ui;

  const addTurn = (turn) => {
    turnId.current += 1;
    const withId = { id: turnId.current, ...turn };
    setTurns((t) => [...t.slice(-9), withId]);
    return withId;
  };

  async function say(text, opts = {}) {
    setPhase('speaking');
    await speak(text, latest.current.lang, opts);
    setPhase((p) => (p === 'speaking' ? 'idle' : p));
  }

  async function handle(input, { shown, fromVoice } = {}) {
    const { lang: l, contents: cs, config: cfg } = latest.current;
    const c = cs[l];
    if (!c) return;
    stopSpeaking();
    const userText = shown ?? input.text;
    if (userText) addTurn({ who: 'user', text: userText });
    setPhase('thinking');
    const { state, reply: r } = await respond(convo.current, input, {
      lang: l,
      phrases: c.phrases,
      answers: c.answers,
      lookup: api.lookup,
      registerCallback: (person) => registerCallback(person, l),
      classify: cfg?.sarvam ? (text) => api.understand(text, l) : undefined,
    });
    convo.current = state;
    setReply(r);
    addTurn({
      who: 'app',
      text: r.text,
      card: r.person ?? null,
      callback: Boolean(r.callback),
      key: r.key,
    });
    await say(r.text, { key: r.key });
    // Guided turn: we just asked a question, so listen for the answer.
    if (fromVoice && r.ask && latest.current.micStatus === 'ready') startListening();
  }

  async function startListening() {
    if (latest.current.micStatus !== 'ready') {
      setSheet('keypad');
      return;
    }
    stopSpeaking();
    setPhase('listening');
    setInterim('');
    const session = listen(latest.current.lang, {
      onInterim: setInterim,
      onLevel: setLevel,
    });
    listening.current = session;
    try {
      const text = (await session.promise).trim();
      listening.current = null;
      setInterim('');
      setLevel(0);
      if (!text) {
        setPhase('idle');
        return;
      }
      await handle({ text }, { fromVoice: true });
    } catch (err) {
      listening.current = null;
      setInterim('');
      setLevel(0);
      setPhase('idle');
      if (err.code === 'mic-blocked') {
        setMicStatus('blocked');
        setSheet('keypad');
      } else {
        console.warn('listen failed', err);
      }
    }
  }

  // One button, three jobs: start listening, stop listening, interrupt the agent.
  function onMic() {
    if (phase === 'listening') return listening.current?.stop();
    if (phase === 'speaking') {
      stopSpeaking();
      setPhase('idle');
      return startListening();
    }
    if (micStatus !== 'ready') {
      setSheet('keypad');
      return undefined;
    }
    return startListening();
  }

  function switchLang(l) {
    if (l === lang) return setSheet(null);
    stopSpeaking();
    listening.current?.stop();
    convo.current = initialState();
    setReply(null);
    setTurns([]);
    setLang(l);
    latest.current.lang = l;
    setSheet(null);
    speak(contents[l].answers.greeting, l);
  }

  function onLogo() {
    const now = Date.now();
    logoTaps.current = [...logoTaps.current.filter((t) => now - t < 2500), now];
    if (logoTaps.current.length >= 5) {
      logoTaps.current = [];
      setSheet((s) => (s === 'demo' ? null : 'demo'));
    }
  }

  async function playDemo() {
    setSheet(null);
    setMode('app');
    convo.current = initialState();
    setReply(null);
    setTurns([]);
    const l = latest.current.lang;
    const mobile = config.demo[l];
    await handle({ text: contents[l].phrases.check_payment[0] });
    await sleep(500);
    await handle({ text: `${mobile.slice(0, 5)} ${mobile.slice(5)}` });
    await sleep(400);
    await handle({ intent: 'yes' }, { shown: contents[l].ui.yes_me });
  }

  const registerCallback = async (person, l) => {
    const cb = await api.addCallback(person.id, l);
    myCallbacks.current.add(cb.id);
  };

  // Follow the callbacks this screen asked for. The server's watcher places a real call
  // (status "called") or, with no phone set up, asks the app to ring ("ringing").
  useEffect(() => {
    const timer = setInterval(async () => {
      if (!myCallbacks.current.size || ringing) return;
      const list = (await api.callbacks().catch(() => [])).filter((c) => myCallbacks.current.has(c.id));
      for (const c of list.filter((x) => x.status === 'called')) {
        myCallbacks.current.delete(c.id);
        setToast(`Money arrived. Sarvam is calling ${c.to}.`);
      }
      const due = list.find((c) => c.status === 'ringing');
      if (!due) return;
      const people = await api.beneficiaries();
      setRinging({ callback: due, person: people.find((b) => b.id === due.beneficiaryId) });
    }, 1500);
    return () => clearInterval(timer);
  }, [ringing]);

  // Same rule as a real call: ask for the person before saying anything about the money.
  async function answerCall() {
    const { callback, person } = ringing;
    setRinging(null);
    setMode('app');
    myCallbacks.current.delete(callback.id);
    await api.callbackDone(callback.id).catch(() => {});
    const l = callback.lang;
    if (l !== latest.current.lang) {
      setLang(l);
      latest.current.lang = l;
    }
    const name = person.name[l] ?? person.name.en;
    const text = fill(contents[l].answers.callback_intro, { name });
    const r = { key: 'confirm_person', text, ask: 'confirm', confirm: { id: person.id, name } };
    convo.current = { ...initialState(), awaiting: 'confirm', pendingIntent: 'check_payment', candidates: [person], confirmReply: r };
    setReply(r);
    addTurn({ who: 'app', text, key: 'confirm_person' });
    await say(text, { key: 'confirm_person' });
    if (latest.current.micStatus === 'ready') startListening();
  }

  async function declineCall() {
    const { callback } = ringing;
    setRinging(null);
    myCallbacks.current.delete(callback.id);
    await api.callbackDone(callback.id).catch(() => {});
  }

  async function creditFromPanel(b) {
    const r = await api.credit(b.id).catch(() => null);
    if (!r) return 'Could not reach the server.';
    if (!r.waiting) return 'Credited. (No callback was requested for this person.)';
    setSheet(null);
    return 'Credited. Paisa Aaya will notice within a few seconds and call.';
  }

  async function openShare(person, spoken) {
    const text = (await api.summary(person.id, latest.current.lang)) ?? spoken;
    setShareText(text);
    setSheet('share');
  }

  const replay = (turn) => say(turn.text, { key: turn.key });

  if (fatal) {
    return (
      <div className="fatal">
        <Icon name="alert" size={40} />
        <h1>Paisa Aaya</h1>
        <p>Could not load the helpline. Check your connection and reload.</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }

  if (!content || !config) {
    return (
      <div className="splash" role="status">
        <span className="splash__mark">₹</span>
        <span className="splash__name">Paisa Aaya</span>
      </div>
    );
  }

  const quick = [
    { intent: 'check_payment', label: ui.ask_check },
    { intent: 'why_stuck', label: ui.ask_why },
    { intent: 'call_me', label: ui.ask_call },
  ];

  const phaseLabel = {
    listening: ui.listening,
    thinking: ui.thinking,
    speaking: ui.speaking_hint,
  }[phase] ?? ui.idle_hint;

  const lastTurn = turns[turns.length - 1];

  return (
    <div className={`app ${mode === 'call' ? 'app--call' : ''}`}>
      <header className="top">
        <button type="button" className="brand" onClick={onLogo} aria-label="Paisa Aaya" data-testid="logo">
          <span className="brand__mark">₹</span>
          <span className="brand__name">Paisa Aaya</span>
        </button>
        <div className="top__actions">
          <button
            type="button"
            className="iconbtn iconbtn--lang"
            onClick={() => setSheet('lang')}
            aria-label={ui.trust_2}
            data-testid="lang"
          >
            <Icon name="globe" size={17} />
            <span className="iconbtn__code">{lang}</span>
          </button>
          <button
            type="button"
            className={`iconbtn ${mode === 'call' ? 'iconbtn--on' : ''}`}
            onClick={() => {
              stopSpeaking();
              listening.current?.stop();
              setMode((m) => (m === 'app' ? 'call' : 'app'));
            }}
            aria-label={mode === 'app' ? ui.call_mode : ui.app_mode}
            aria-pressed={mode === 'call'}
            data-testid="mode-call"
          >
            <Icon name={mode === 'call' ? 'mic' : 'phone'} size={18} />
          </button>
          <button type="button" className="iconbtn" onClick={() => setSheet('demo')} aria-label={ui.menu} data-testid="menu">
            <Icon name="menu" size={18} />
          </button>
        </div>
      </header>

      {mode === 'call' ? (
        <main className="callwrap">
          <CallMode
            config={config}
            contents={contents}
            lang={lang}
            api={api}
            registerCallback={registerCallback}
            onToast={setToast}
            onExit={() => setMode('app')}
          />
          <p className="fine">Sample data only · not a government system · v{config.version}</p>
        </main>
      ) : (
        <>
          <main className="chat" ref={chatRef} data-testid="chat">
            {turns.length === 0 && !interim ? (
              <EmptyState
                ui={ui}
                items={quick}
                onPick={(c) => handle({ intent: c.intent }, { shown: c.label })}
                onPrivacy={() => setSheet('privacy')}
              />
            ) : (
              turns.map((t) => (
                <Bubble
                  key={t.id}
                  who={t.who}
                  text={t.text}
                  ui={ui}
                  rich={Boolean(t.card)}
                  onReplay={t.who === 'app' && !t.card ? () => replay(t) : undefined}
                >
                  {t.card && (
                    <AnswerCard
                      person={t.card}
                      lang={lang}
                      content={content}
                      callback={t.callback}
                      onReplay={() => replay(t)}
                      onShare={() => openShare(t.card, t.text)}
                    />
                  )}
                </Bubble>
              ))
            )}
            {interim && <Bubble who="user" text={interim} ghost />}
            <p className="fine" data-testid="build">
              Sample data only · not a government system · v{config.version}
            </p>
          </main>

          <div className="dock">
            <div className="dock__status">
              <Waveform
                active={phase === 'listening' || phase === 'speaking'}
                level={level}
                animated={phase === 'speaking'}
              />
              <span className="dock__label" data-testid="phase">
                {phaseLabel}
              </span>
              {offline && (
                <span className="dock__offline" title={ui.offline}>
                  <Icon name="wifiOff" size={14} />
                </span>
              )}
            </div>

            {reply?.ask === 'confirm' ? (
              <div className="actions" aria-label={reply.confirm?.name}>
                <button type="button" onClick={() => handle({ intent: 'yes' }, { shown: ui.yes_me })}>
                  <Icon name="check" size={18} />
                  {ui.yes_me}
                </button>
                <button
                  type="button"
                  className="actions__no"
                  onClick={() => handle({ intent: 'no' }, { shown: ui.not_me })}
                >
                  {ui.not_me}
                </button>
              </div>
            ) : reply?.choices ? (
              <div className="actions actions--list" aria-label={ui.who_for}>
                <p className="actions__title">{ui.who_for}</p>
                {reply.choices.map((c) => (
                  <button type="button" key={c.id} onClick={() => handle({ personId: c.id }, { shown: c.label })}>
                    {c.label}
                  </button>
                ))}
              </div>
            ) : turns.length === 0 ? null : (
              <div className="chips">
                {quick.map((c) => (
                  <button
                    type="button"
                    key={c.intent}
                    onClick={() => handle({ intent: c.intent }, { shown: c.label })}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}

            <div className="dock__row">
              <button
                type="button"
                className="dock__side"
                onClick={() => setSheet('keypad')}
                aria-label={ui.number_pad}
                data-testid="open-keypad"
              >
                <Icon name="keypad" size={22} />
              </button>
              <MicButton phase={phase} label={phaseLabel} onPress={onMic} disabled={phase === 'thinking'} />
              <button
                type="button"
                className="dock__side"
                onClick={() => lastTurn && replay(lastTurn)}
                aria-label={ui.ask_repeat}
                disabled={!lastTurn}
              >
                <Icon name="speaker" size={22} />
              </button>
            </div>
          </div>
        </>
      )}

      {toast && (
        <div className="toast" role="status" onAnimationEnd={() => setToast('')}>
          {toast}
        </div>
      )}

      {sheet === 'lang' && (
        <Sheet title={ui.trust_2} onClose={() => setSheet(null)} closeLabel={ui.close} testid="lang-sheet">
          <LanguageSheet ui={ui} langs={LANG_META} current={lang} onPick={switchLang} />
        </Sheet>
      )}

      {sheet === 'keypad' && (
        <Sheet title={ui.number_pad} onClose={() => setSheet(null)} closeLabel={ui.close} testid="keypad-sheet">
          <Keypad
            title={ui.keypad_title}
            goLabel={ui.keypad_go}
            onSubmit={(d) => handle({ digits: d }, { shown: d })}
            onClose={() => setSheet(null)}
          />
        </Sheet>
      )}

      {sheet === 'share' && (
        <Sheet title={ui.share_title} onClose={() => setSheet(null)} closeLabel={ui.close} testid="share-sheet">
          <ShareSheet ui={ui} text={shareText} onClose={() => setSheet(null)} />
        </Sheet>
      )}

      {sheet === 'privacy' && (
        <Sheet title={ui.privacy} onClose={() => setSheet(null)} closeLabel={ui.close} testid="privacy-sheet">
          <PrivacySheet ui={ui} version={config.version} onClose={() => setSheet(null)} />
        </Sheet>
      )}

      {sheet === 'demo' && (
        <Sheet title="Demo panel" onClose={() => setSheet(null)} closeLabel={ui.close} testid="demo-sheet">
          <DemoPanel
            api={api}
            config={config}
            lang={lang}
            ui={ui}
            micStatus={micStatus}
            onClose={() => setSheet(null)}
            onPlayDemo={playDemo}
            onReset={async () => {
              await api.reset().catch(() => {});
              convo.current = initialState();
              myCallbacks.current.clear();
              setReply(null);
              setTurns([]);
            }}
            onAsk={(b) => {
              setSheet(null);
              convo.current = initialState();
              handle({ digits: b.mobile }, { shown: b.mobile });
            }}
            onCredit={async (b) => {
              const msg = await creditFromPanel(b);
              setToast(msg);
              return msg;
            }}
          />
        </Sheet>
      )}

      {ringing && (
        <IncomingCall
          ui={contents[ringing.callback.lang].ui}
          name={ringing.person.name[ringing.callback.lang] ?? ringing.person.name.en}
          onAnswer={answerCall}
          onDecline={declineCall}
        />
      )}
    </div>
  );
}
