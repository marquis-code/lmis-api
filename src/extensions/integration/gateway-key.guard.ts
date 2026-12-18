import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

@Injectable()
export class GatewayKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.INSTRUMENT_GATEWAY_API_KEY;
    if (!expected) {
      throw new ServiceUnavailableException('Instrument gateway integration is not configured.');
    }
    const request = context.switchToHttp().getRequest<{ headers: Record<string, unknown> }>();
    const supplied = String(request.headers['x-gateway-key'] ?? '');
    const a = Buffer.from(expected);
    const b = Buffer.from(supplied);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('A valid x-gateway-key header is required.');
    }
    if (!String(request.headers['x-lab-code'] ?? '').trim()) {
      throw new UnauthorizedException('x-lab-code is required.');
    }
    return true;
  }
}
