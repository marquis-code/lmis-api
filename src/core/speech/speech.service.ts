import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Actor } from '../../common/utils/actor';
import { AuditService } from '../audit/audit.service';
import type { TranscribeDto } from './speech.dto';

interface DeepgramResponse {
  results?: {
    channels?: Array<{
      alternatives?: Array<{ transcript?: string; confidence?: number }>;
    }>;
  };
  error?: string;
}

@Injectable()
export class SpeechService {
  constructor(
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async transcribe(dto: TranscribeDto, actor: Actor): Promise<{ transcript: string; confidence: number | null }> {
    const apiKey = this.config.get<string>('DEEPGRAM_API_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException('Speech recognition is not configured. Add DEEPGRAM_API_KEY on the API service.');
    }
    const audio = Buffer.from(dto.audioBase64, 'base64');
    if (audio.length === 0) throw new BadGatewayException('No audio was received.');
    const model = this.config.get<string>('DEEPGRAM_MODEL') ?? 'nova-3';
    const language = this.config.get<string>('DEEPGRAM_LANGUAGE') ?? 'en';
    const keyterms = (this.config.get<string>('SPEECH_KEYTERMS') ?? '')
      .split(',')
      .map((term) => term.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 100);
    const params = new URLSearchParams({
      model,
      language,
      smart_format: 'true',
      punctuate: 'true',
      numerals: 'true',
      diarize: 'false',
      profanity_filter: 'false',
    });
    for (const term of keyterms) params.append('keyterm', term);
    let response: Response;
    try {
      response = await fetch(`https://api.deepgram.com/v1/listen?${params.toString()}`, {
        method: 'POST',
        headers: {
          Authorization: `Token ${apiKey}`,
          'Content-Type': dto.mimeType || 'audio/webm',
        },
        body: audio,
        signal: AbortSignal.timeout(90_000),
      });
    } catch {
      throw new BadGatewayException('The speech recognition service could not be reached.');
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new BadGatewayException(`The speech recognition service returned ${response.status}. ${detail.slice(0, 160)}`);
    }
    const data = (await response.json()) as DeepgramResponse;
    const alternative = data.results?.channels?.[0]?.alternatives?.[0];
    const transcript = alternative?.transcript?.trim() ?? '';
    if (!transcript) throw new BadGatewayException('No speech was recognised. Try again closer to the microphone.');
    const confidence = typeof alternative?.confidence === 'number' ? alternative.confidence : null;
    try {
      await this.audit.record({
        action: 'CREATE',
        entityType: 'SpeechTranscript',
        entityId: null,
        after: { provider: 'deepgram', model, characters: transcript.length, confidence },
        metadata: { actor: actor.userName, audioBytes: audio.length, keyterms: keyterms.length },
      });
    } catch {
      // A transcript must not be lost because audit transport is unavailable.
    }
    return { transcript, confidence };
  }
}
