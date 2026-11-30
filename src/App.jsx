import { useEffect, useRef, useState } from 'react';
import { initialState, respond } from '../shared/engine.js';
import { LANGS, fill } from '../shared/render.js';
import { api } from './api.js';
import { browserVoiceFor, canListen, listen, setSarvam, speak, stopSpeaking } from './speech.js';
import { AnswerCard, DemoPanel, IncomingCall, Keypad, MicButton } from './components.jsx';
import { CallMode } from './CallMode.jsx';

const LANG_NAMES = { ta: 'தமிழ்', hi: 'हिंदी', en: 'English' };
const LANG_LABEL_EN = { ta: 'Tamil', hi: 'Hindi', en: 'English' };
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
  const [reply, setReply] = useState(null);
  const [turns, setTurns] = useState([]);
  const [micStatus, setMicStatus] = useState('checking');
  const [voiceNote, setVoiceNote] = useState('');
  const [showKeypad, setShowKeypad] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [ringing, setRinging] = useState(null);
  const [toast, setToast] = useState('');
  const [mode, setMode] = useState('app');

  const convo = useRef(initialState());
  const listening = useRef(null);
  const myCallbacks = useRef(new Set());
  const logoTaps = useRef([]);
  const latest = useRef({});
  latest.current = { lang, contents, config, micStatus };

  const content = contents[lang];

  useEffect(() => {
    api.config().then((c) => {
      setConfig(c);
      setSarvam(c.sarvam);
      setMicStatus(canListen() ? 'ready' : 'unavailable');
    });
    Promise.all(LANGS.map((l) => api.content(l))).then((all) =>
      setContents(Object.fromEntries(LANGS.map((l, i) => [l, all[i]]))),
    );
  }, []);

  useEffect(() => {
    localStorage.setItem('paisa-aaya.lang', lang);
    document.documentElement.lang = lang;
    if (!config || config.sarvam) return setVoiceNote('');
    setVoiceNote('');
    let current = true;
    browserVoiceFor(lang).then((v) => {
      if (!current) return;
      setVoiceNote(v ? '' : `This browser has no ${LANG_LABEL_EN[lang]} voice, so answers are shown as text. Set SARVAM_API_KEY for ${LANG_LABEL_EN[lang]} audio.`);
    });
    return () => {
      current = false;
    };
  }, [lang, config]);

  const addTurn = (who, text) => setTurns((t) => [...t.slice(-5), { who, text, id: Math.random() }]);

  async function say(text) {
    setPhase('speaking');
    await speak(text, latest.current.lang);
    setPhase((p) => (p === 'speaking' ? 'idle' : p));
  }

  async function handle(input, { shown, fromVoice } = {}) {
    const { lang: l, contents: cs, config: cfg } = latest.current;
    const c = cs[l];
    if (!c) return;
    stopSpeaking();
    const userText = shown ?? input.text;
    if (userText) addTurn('user', userText);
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
    addTurn('app', r.text);
    if (r.ask === 'id' && latest.current.micStatus !== 'ready') setShowKeypad(true);
    await say(r.text);
    // Guided turn: we just asked a question, so listen for the answer.
    if (fromVoice && r.ask && latest.current.micStatus === 'ready') startListening();
  }

  async function startListening() {
    stopSpeaking();
    setPhase('listening');
    const session = listen(latest.current.lang);
    listening.current = session;
    try {
      const text = (await session.promise).trim();
      listening.current = null;
      if (!text) return setPhase('idle');
      await handle({ text }, { fromVoice: true });
    } catch (err) {
      listening.current = null;
      setPhase('idle');
      if (err.code === 'mic-blocked') {
        setMicStatus('blocked');
        setShowKeypad(true);
      } else {
        console.warn('listen failed', err);
      }
    }
  }

  function onMic() {
    if (phase === 'listening') return listening.current?.stop();
    if (micStatus !== 'ready') {
      setShowKeypad(true);
      return say(content.answers.greeting);
    }
    startListening();
  }

  function switchLang(l) {
    if (l === lang) return;
    stopSpeaking();
    listening.current?.stop();
    convo.current = initialState();
    setReply(null);
    setTurns([]);
    setLang(l);
    latest.current.lang = l;
    speak(contents[l].answers.greeting, l);
  }

  function onLogo() {
    const now = Date.now();
    logoTaps.current = [...logoTaps.current.filter((t) => now - t < 2500), now];
    if (logoTaps.current.length >= 5) {
      logoTaps.current = [];
      setPanelOpen((o) => !o);
    }
  }

  async function playDemo() {
    setPanelOpen(false);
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
        setToast(`Money arrived. Sarvam calling agent is ringing ${c.to}.`);
      }
      const due = list.find((c) => c.status === 'ringing');
      if (!due) return;
      if (due.error) setToast(`Real call failed (${due.error}); ringing here instead.`);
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
    await api.callbackDone(callback.id);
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
    addTurn('app', text);
    await say(text);
    if (latest.current.micStatus === 'ready') startListening();
  }

  async function declineCall() {
    const { callback } = ringing;
    setRinging(null);
    myCallbacks.current.delete(callback.id);
    await api.callbackDone(callback.id);
  }

  async function creditFromPanel(b) {
    const r = await api.credit(b.id);
    if (!r.waiting) return 'Credited. (No callback was requested for this person.)';
    setPanelOpen(false);
    return 'Credited. Paisa Aaya will notice within a few seconds and call.';
  }

  if (!content || !config) {
    return <div className="loading">Paisa Aaya…</div>;
  }

  const ui = content.ui;
  const phaseLabel = { listening: ui.listening, thinking: ui.thinking, speaking: ui.speaking }[phase] ?? ui.tap_to_ask;
  const micUsable = micStatus === 'ready';
  const keypadVisible = showKeypad || !micUsable || reply?.ask === 'id';

  return (
    <div className="app">
      <header className="top">
        <button type="button" className="logo" onClick={onLogo} aria-label="Paisa Aaya" data-testid="logo">
          <span className="logo__mark">₹</span>
          <span className="logo__text">Paisa Aaya</span>
        </button>
        <span className="badge" title="All data in this demo is fictional">SAMPLE DATA</span>
      </header>

      <nav className="langs" aria-label="Language">
        {LANGS.map((l) => (
          <button
            type="button"
            key={l}
            className={`lang ${l === lang ? 'lang--on' : ''}`}
            aria-pressed={l === lang}
            onClick={() => switchLang(l)}
          >
            {LANG_NAMES[l]}
          </button>
        ))}
      </nav>

      <div className="modes" role="tablist" aria-label="Mode">
        {[
          ['app', `📱 ${ui.app_mode}`],
          ['call', `☎️ ${ui.call_mode}`],
        ].map(([m, label]) => (
          <button
            type="button"
            role="tab"
            key={m}
            aria-selected={mode === m}
            className={`mode ${mode === m ? 'mode--on' : ''}`}
            data-testid={`mode-${m}`}
            onClick={() => {
              stopSpeaking();
              listening.current?.stop();
              setMode(m);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'call' ? (
        <main className="main">
          <CallMode
            config={config}
            contents={contents}
            lang={lang}
            api={api}
            registerCallback={registerCallback}
            onToast={setToast}
          />
        </main>
      ) : (
      <main className="main">
        <p className="tagline">{ui.tagline}</p>
        <MicButton phase={phase} label={phaseLabel} onPress={onMic} />

        {reply?.ask === 'confirm' && (
          <section className="choices" aria-label={reply.confirm?.name}>
            <button type="button" onClick={() => handle({ intent: 'yes' }, { shown: ui.yes_me })}>✓ {ui.yes_me}</button>
            <button type="button" className="choices__no" onClick={() => handle({ intent: 'no' }, { shown: ui.not_me })}>
              ✕ {ui.not_me}
            </button>
          </section>
        )}

        {reply?.choices && (
          <section className="choices" aria-label={ui.who_for}>
            <div className="choices__title">{ui.who_for}</div>
            {reply.choices.map((c) => (
              <button type="button" key={c.id} onClick={() => handle({ personId: c.id }, { shown: c.label })}>
                {c.label}
              </button>
            ))}
          </section>
        )}

        {reply?.person && (
          <AnswerCard
            person={reply.person}
            lang={lang}
            content={content}
            callback={reply.callback}
            onReplay={() => say(reply.text)}
          />
        )}

        <section className="quick" aria-label="Questions">
          <button type="button" onClick={() => handle({ intent: 'check_payment' }, { shown: ui.ask_check })}>💰 {ui.ask_check}</button>
          <button type="button" onClick={() => handle({ intent: 'why_stuck' }, { shown: ui.ask_why })}>❓ {ui.ask_why}</button>
          <button type="button" onClick={() => handle({ intent: 'call_me' }, { shown: ui.ask_call })}>📞 {ui.ask_call}</button>
          <button type="button" onClick={() => handle({ intent: 'repeat' }, { shown: ui.ask_repeat })}>🔁 {ui.ask_repeat}</button>
        </section>

        {keypadVisible ? (
          <Keypad title={ui.keypad_title} goLabel={ui.keypad_go} onSubmit={(d) => handle({ digits: d }, { shown: d })} />
        ) : (
          <button type="button" className="linkish" onClick={() => setShowKeypad(true)}>⌨️ {ui.keypad_title}</button>
        )}

        {turns.length > 0 && (
          <ol className="turns" data-testid="turns">
            {turns.map((t) => (
              <li key={t.id} className={`turn turn--${t.who}`}>{t.text}</li>
            ))}
          </ol>
        )}
      </main>
      )}

      <footer className="foot">
        {!config.sarvam && <p className="note" data-testid="sarvam-note">Sarvam key not set, using browser voice</p>}
        {voiceNote && <p className="note">{voiceNote}</p>}
        {micStatus === 'unavailable' && (
          <p className="note">Mic needs Chrome or Edge on localhost/HTTPS. Use the buttons and keypad; answers are still spoken.</p>
        )}
        {micStatus === 'blocked' && <p className="note">Microphone is blocked. Allow it in the address bar, or use the buttons and keypad.</p>}
        <button type="button" className="play" onClick={playDemo} data-testid="play-demo">▶ Play demo</button>
        <p className="fine">Sample data only. Not connected to any government system.</p>
      </footer>

      {toast && <div className="toast" role="status" onAnimationEnd={() => setToast('')}>{toast}</div>}

      {panelOpen && (
        <DemoPanel
          api={api}
          config={config}
          lang={lang}
          micStatus={micStatus}
          voiceNote={voiceNote}
          onClose={() => setPanelOpen(false)}
          onPlayDemo={playDemo}
          onReset={async () => {
            await api.reset();
            convo.current = initialState();
            myCallbacks.current.clear();
            setReply(null);
            setTurns([]);
          }}
          onAsk={(b) => {
            setPanelOpen(false);
            convo.current = initialState();
            handle({ digits: b.mobile }, { shown: b.mobile });
          }}
          onCredit={async (b) => {
            const msg = await creditFromPanel(b);
            setToast(msg);
            return msg;
          }}
        />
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
