import type { INestApplication } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Server } from 'node:http';
import { verify } from 'jsonwebtoken';
import { WebSocket, WebSocketServer } from 'ws';
import type { AccessTokenPayload } from '../../common/auth/authenticated-user';

interface DeepgramMessage {
  type?: string;
  is_final?: boolean;
  speech_final?: boolean;
  channel?: { alternatives?: Array<{ transcript?: string }> };
}

/**
 * Browser <-> NestJS <-> Deepgram live audio relay.
 * The provider API key remains on the server. The browser never sees it.
 */
export function attachSpeechStream(
  app: INestApplication,
  config: ConfigService,
  prefix: string,
): void {
  const apiKey = config.get<string>('DEEPGRAM_API_KEY');
  if (!apiKey) return;
  const accessSecret = config.get<string>('JWT_ACCESS_SECRET');
  if (!accessSecret) return;
  const model = config.get<string>('DEEPGRAM_MODEL') ?? 'nova-3';
  const language = config.get<string>('DEEPGRAM_LANGUAGE') ?? 'en';
  const keyterms = (config.get<string>('SPEECH_KEYTERMS') ?? '')
    .split(',')
    .map((term) => term.trim())
    .filter(Boolean)
    .slice(0, 100);
  const server = app.getHttpServer() as Server;
  const wss = new WebSocketServer({ noServer: true, handleProtocols: (protocols) => (protocols.has('bearer') ? 'bearer' : false) });
  const path = `/${prefix}/speech/stream`;

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname !== path) return;
    const protocols = String(request.headers['sec-websocket-protocol'] ?? '')
      .split(',')
      .map((value) => value.trim());
    const token = protocols[0] === 'bearer' ? protocols[1] : url.searchParams.get('token') ?? '';
    try {
      const payload = verify(token, accessSecret) as AccessTokenPayload;
      if (payload.type !== 'access') throw new Error('Not an access token');
    } catch {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (client) => wss.emit('connection', client, request));
  });

  wss.on('connection', (client: WebSocket) => {
    const params = new URLSearchParams({
      model,
      language,
      smart_format: 'true',
      punctuate: 'true',
      numerals: 'true',
      interim_results: 'true',
      endpointing: '300',
      utterance_end_ms: '1000',
      vad_events: 'true',
      diarize: 'false',
      profanity_filter: 'false',
      encoding: 'linear16',
      sample_rate: '16000',
    });
    for (const term of keyterms) params.append('keyterm', term.toLowerCase());
    const deepgram = new WebSocket(`wss://api.deepgram.com/v1/listen?${params.toString()}`, {
      headers: { Authorization: `Token ${apiKey}` },
    });
    deepgram.on('open', () => {
      // The browser starts sending MediaRecorder WebM/Opus chunks once the socket is open.
    });
    deepgram.on('message', (data) => {
      if (client.readyState !== WebSocket.OPEN) return;
      try {
        const parsed = JSON.parse(data.toString()) as DeepgramMessage;
        if (parsed.channel?.alternatives?.[0]) {
          client.send(JSON.stringify(parsed));
        } else if (parsed.type === 'Error') {
          client.send(JSON.stringify(parsed));
        }
      } catch {
        // Ignore malformed provider frames.
      }
    });
    deepgram.on('error', () => {
      if (client.readyState === WebSocket.OPEN) client.close(1011, 'Speech provider error');
    });
    deepgram.on('close', (code) => {
      if (client.readyState === WebSocket.OPEN) client.close(code === 1000 ? 1000 : 1011);
    });
    client.on('message', (data, isBinary) => {
      if (deepgram.readyState !== WebSocket.OPEN) return;
      if (isBinary) {
        deepgram.send(data, { binary: true });
      } else {
        const text = data.toString();
        if (text.includes('CloseStream')) {
          deepgram.send(JSON.stringify({ type: 'CloseStream' }));
        }
      }
    });
    client.on('close', () => {
      if (deepgram.readyState === WebSocket.OPEN) {
        deepgram.send(JSON.stringify({ type: 'CloseStream' }));
        deepgram.close();
      } else {
        deepgram.terminate();
      }
    });
    client.on('error', () => {
      if (deepgram.readyState === WebSocket.OPEN) deepgram.close();
    });
  });
}
