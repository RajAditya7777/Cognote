import { api } from '@/lib/client-api';
import { readDiagram, writeDiagram } from '@/lib/diagram';
import { createGate } from './gate';
import { walkthrough } from './pace';
import { createPlayer } from './player';

const SOCKET =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=';
const REST_AFTER = 45_000; // quiet time before the line to Google is closed; talking opens it again
const STOP_AFTER = 5 * 60_000; // quiet time before the microphone is switched off
const ANSWER_WAIT = 20_000;
const CONNECT_WAIT = 12_000;
const CUT_OFF = 2_500; // silence after which an answer that never properly ended counts as over
const MOST_DIAGRAMS = 3; // in one answer

const oneLine = (text) => String(text ?? '').replace(/[`\s]+/g, ' ').trim();

function toBase64(buffer) {
  let binary = '';
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function microphoneError(error) {
  if (error.name === 'NotAllowedError') return 'Cognote needs your microphone. Allow it in your browser’s site settings, then try again.';
  if (error.name === 'NotFoundError') return 'No microphone was found on this device.';
  if (error.name === 'NotReadableError') return 'Another app is using your microphone. Close it and try again.';
  return error.message || 'Voice could not start. Please try again.';
}

/**
 * One voice conversation with Gemini Live.
 * onChange({ status, notice, question, turn }) reports what to show, onSaved(messages) hands over finished
 * turns for the chat, and onEnd(message) is called when the conversation stops by itself.
 */
export function createVoiceSession({ notebookId, getFileIds, onChange, onSaved, onEnd }) {
  const gate = createGate();
  const sources = new Map(); // chunkId -> citation, numbered through the whole conversation
  let context;
  let microphone;
  let player;
  let pass; // { token, setup, endsAt }
  let socket = null;
  let ready = false; // Google accepted the setup
  let connectTimer;
  let handle; // lets a closed line pick up the same conversation
  let waiting = []; // messages to send once the line is open
  let failures = 0;
  let ticker;
  let stopped = false;
  let muted = false;
  let userSpeaking = false;
  let askedAt = 0; // when the answer we are waiting for was asked, or 0
  let busy = 0; // tools still running
  let cancelled = new Set();
  let lastHeard = Date.now(); // last time either side spoke
  let notice = '';
  let turn = null; // being spoken now
  let micLevel = 0;

  const status = () => {
    if (!player) return 'starting';
    if (userSpeaking) return 'hearing';
    if (player.speaking) return 'speaking';
    if (askedAt) return 'thinking';
    return muted ? 'muted' : 'listening';
  };

  const content = (t) => {
    const points = t.notes?.points.map((p) => `- ${p.text}${p.source ? ` [${p.source}]` : ''}`).join('\n');
    return [...t.diagrams.map(writeDiagram), t.notes && `### ${t.notes.title}\n\n${points}`].filter(Boolean).join('\n\n');
  };

  const change = () => {
    if (stopped) return;
    onChange({
      status: status(),
      notice,
      question: turn?.question.trim() ?? '',
      turn: turn && { id: turn.id, question: turn.question.trim(), diagrams: turn.diagrams, notes: turn.notes, citations: [...sources.values()] },
    });
  };

  const newTurn = () => ({ id: crypto.randomUUID(), question: '', answer: '', notes: null, diagrams: [], words: [], boardAt: null, finished: false });

  /** Keeps a finished turn. The notes are what is worth reading again; without notes, the spoken words are. */
  const save = async (t) => {
    if (!t || t.saved) return;
    const answer = content(t) || t.answer.trim();
    if (!answer) return;
    t.saved = true;
    const used = new Set([...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
    const cited = [...sources.values()].filter((c) => used.has(c.n)).map(({ n, chunkId }) => ({ n, chunkId })).slice(0, 30);
    const body = { question: (t.question.trim() || 'Voice question').slice(0, 4000), answer: answer.slice(0, 12000), cited };
    try {
      onSaved(await api(`/notebooks/${notebookId}/voice/messages`, { method: 'POST', body }));
    } catch {
      notice = 'The last answer could not be saved to your chat.';
      change();
    }
  };

  const release = () => {
    stopped = true;
    clearInterval(ticker);
    clearTimeout(connectTimer);
    socket?.close(1000);
    socket = null;
    player?.stop();
    microphone?.getTracks().forEach((track) => track.stop());
    if (context && context.state !== 'closed') context.close().catch(() => {});
  };

  const stop = () => {
    if (stopped) return;
    release();
    save(turn);
  };

  const end = (message) => {
    if (stopped) return;
    stop();
    onEnd(message);
  };

  const send = (message) => {
    if (ready) socket.send(JSON.stringify(message));
    else {
      waiting.push(message);
      if (!socket) connect();
    }
  };

  const reply = (call, response) => {
    if (stopped || cancelled.has(call.id)) return;
    send({ toolResponse: { functionResponses: [{ id: call.id, name: call.name, response }] } });
  };

  const search = async (query) => {
    const { matched, passages } = await api(`/notebooks/${notebookId}/voice/search`, {
      method: 'POST', body: { query: oneLine(query).slice(0, 500), fileIds: getFileIds() },
    });
    if (!passages.length) return { result: 'There are no passages. The student may not have added a PDF.' };
    return {
      note: matched ? 'These passages match the search.' : 'Nothing matched. These are general extracts, so search again with other words if they do not help.',
      passages: passages.map(({ content: text, ...source }) => {
        if (!sources.has(source.chunkId)) sources.set(source.chunkId, { n: sources.size + 1, ...source });
        return { source: sources.get(source.chunkId).n, page: source.page, text };
      }),
    };
  };

  const runTool = async (call) => {
    const { name, args = {} } = call;
    const current = turn;
    let result = 'Ready. The points are written while you speak. Explain now, out loud.';
    busy += 1;
    try {
      if (name === 'search_sources') return reply(call, await search(args.query));
      if (name === 'show_notes') {
        const known = new Set([...sources.values()].map((c) => c.n));
        const points = (Array.isArray(args.points) ? args.points : [])
          .slice(0, 6)
          .map((p) => ({ text: oneLine(p?.text ?? (typeof p === 'string' ? p : '')).slice(0, 400), source: known.has(Number(p?.source)) ? Number(p.source) : null }))
          .filter((p) => p.text);
        if (!points.length) return reply(call, { error: 'Send at least one point.' });
        current.notes = { title: oneLine(args.title).slice(0, 80) || 'Key points', points };
      } else if (name === 'show_diagram') {
        const diagram = readDiagram(args);
        if (!diagram) return reply(call, { error: 'The diagram is missing the parts its kind needs. Send it again with them.' });
        current.diagrams = [...current.diagrams, diagram].slice(-MOST_DIAGRAMS);
        result = walkthrough(current.diagrams);
      } else return reply(call, { error: 'Unknown tool' });
      current.boardAt ??= player.total;
      change();
      reply(call, { result });
    } catch (error) {
      reply(call, { error: error.message });
    } finally {
      busy -= 1;
    }
  };

  const receive = (message) => {
    if (message.setupComplete) {
      clearTimeout(connectTimer);
      ready = true;
      failures = 0;
      const queue = waiting;
      waiting = [];
      queue.forEach(send);
      return;
    }
    const update = message.sessionResumptionUpdate;
    if (update?.resumable && update.newHandle) handle = update.newHandle;
    message.toolCallCancellation?.ids?.forEach((id) => cancelled.add(id));

    const said = message.serverContent;
    if (said?.inputTranscription?.text && turn) {
      turn.question += said.inputTranscription.text;
      change();
    }
    // Whatever still arrives while the student talks belongs to the answer they interrupted.
    if (userSpeaking || !turn) {
      message.toolCall?.functionCalls?.forEach((call) => reply(call, { error: 'Interrupted' }));
      return;
    }
    message.toolCall?.functionCalls?.forEach(runTool);
    if (!said) return;
    if (said.interrupted) player.stop();
    for (const part of said.modelTurn?.parts ?? []) {
      if (part.inlineData?.data) {
        askedAt = 0;
        lastHeard = Date.now();
        player.play(part.inlineData.data);
        change();
      }
    }
    if (said.outputTranscription?.text) {
      turn.answer += said.outputTranscription.text;
      turn.words.push({ text: said.outputTranscription.text, at: player.total });
    }
    if (said.turnComplete && !busy) {
      askedAt = 0;
      turn.finished = true;
      save(turn);
      change();
    }
  };

  /** The line closed without us closing it. */
  const dropped = ({ code, reason }) => {
    clearTimeout(connectTimer);
    const wasReady = ready;
    socket = null;
    ready = false;
    if (stopped) return;
    console.warn('Voice line closed', code, reason);
    if (/quota|exhausted|rate.?limit/i.test(reason)) {
      end('Voice has reached its free limit for now. Try again in a minute, or type your question.');
      return;
    }
    if (!wasReady) failures += 1;
    if (!handle || failures > 1) {
      end('The voice connection was lost. Tap the microphone to carry on.');
      return;
    }
    if (waiting.length) connect();
    else if (userSpeaking || askedAt) {
      // Part of the question is gone, so it has to be asked again.
      askedAt = 0;
      userSpeaking = false;
      notice = 'The connection dropped for a moment. Please ask that again.';
      change();
    }
  };

  function connect() {
    const line = new WebSocket(SOCKET + encodeURIComponent(pass.token));
    line.binaryType = 'arraybuffer';
    socket = line;
    ready = false;
    connectTimer = setTimeout(() => line.close(), CONNECT_WAIT);
    line.onopen = () => line.send(JSON.stringify({ setup: { ...pass.setup, sessionResumption: handle ? { handle } : {} } }));
    line.onmessage = ({ data }) => {
      if (line !== socket || stopped) return;
      receive(JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data)));
    };
    line.onclose = (event) => {
      if (line === socket) dropped(event);
    };
  }

  const hear = ({ data: { sound, level } }) => {
    if (stopped) return;
    micLevel = muted ? 0 : level;
    const { started, ended, send: pieces } = gate(sound, muted ? 0 : level, player.speaking);
    if (started) {
      player.stop();
      save(turn);
      turn = newTurn();
      userSpeaking = true;
      askedAt = 0;
      notice = '';
      send({ realtimeInput: { activityStart: {} } });
      change();
    }
    if (!userSpeaking) return; // also covers the rest of a question that was cut off
    lastHeard = Date.now();
    for (const piece of pieces) send({ realtimeInput: { audio: { data: toBase64(piece), mimeType: 'audio/pcm;rate=16000' } } });
    if (ended) {
      userSpeaking = false;
      askedAt = Date.now();
      send({ realtimeInput: { activityEnd: {} } });
      change();
    }
  };

  const tick = () => {
    const now = Date.now();
    if (now >= new Date(pass.endsAt).getTime()) {
      end('That was a full voice conversation. Tap the microphone to start another.');
      return;
    }
    if (userSpeaking || player.speaking) {
      lastHeard = now;
      return;
    }
    if (askedAt) {
      if (now - askedAt < ANSWER_WAIT || busy) return;
      askedAt = 0;
      notice = 'No answer came back. Please ask again.';
      change();
    }
    if (now - lastHeard > STOP_AFTER) end('Voice was switched off after five quiet minutes.');
    else if (now - lastHeard > REST_AFTER && ready && handle) {
      const line = socket;
      socket = null;
      ready = false;
      line.close(1000);
    }
  };

  return {
    async start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) throw new Error('This browser does not support voice. Try the latest Chrome, Edge or Safari.');
        change();
        context = new AudioContext();
        const resumed = context.resume(); // at once, while the tap still counts as permission to play sound
        microphone = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (stopped) return release();
        // The conversation is only counted once the microphone works.
        [pass] = await Promise.all([
          api(`/notebooks/${notebookId}/voice`, { method: 'POST' }),
          context.audioWorklet.addModule('/voice-worklet.js'),
          resumed,
        ]);
        if (stopped) return release();
        microphone.getAudioTracks()[0].onended = () => end('The microphone was disconnected.');
        player = createPlayer(context, () => {
          lastHeard = Date.now();
          change();
        });
        const input = new AudioWorkletNode(context, 'voice-input', { channelCount: 1, channelCountMode: 'explicit' });
        input.port.onmessage = hear;
        context.createMediaStreamSource(microphone).connect(input);
        input.connect(context.destination); // silent, but some browsers only run what is connected
        lastHeard = Date.now();
        ticker = setInterval(tick, 1000);
        connect();
        change();
      } catch (error) {
        end(microphoneError(error));
      }
    },
    stop,
    /** What has been heard of the answer so far. The words arrive before their sound is played. */
    hearing() {
      if (!turn || !player) return null;
      const { heard } = player;
      const since = turn.boardAt ?? 0; // anything said before the board was used does not count
      return {
        id: turn.id,
        text: turn.words.filter((w) => w.at <= heard).map((w) => w.text).join(''),
        seconds: Math.max(0, heard - since),
        done: !player.speaking && (turn.finished || Boolean(turn.answer && !askedAt && !busy && Date.now() - lastHeard > CUT_OFF)),
      };
    },
    /** How loud each side is right now, from 0 to 1. */
    levels: () => ({ ai: Math.min(1, (player?.level ?? 0) * 5), user: userSpeaking ? Math.min(1, micLevel * 7) : 0 }),
    setMuted(value) {
      muted = value;
      microphone?.getTracks().forEach((track) => { track.enabled = !value; });
      change();
    },
  };
}
