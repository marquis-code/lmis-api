import { Body, Controller, Get, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { Public } from '../../common/decorators/auth.decorators';
import { GatewayKeyGuard } from './gateway-key.guard';
import {
  InstrumentIntegrationService,
  type IntegrationResultPayload,
} from './instrument-integration.service';

@Controller('instrument-integration/v1')
@Public()
@UseGuards(GatewayKeyGuard)
export class InstrumentIntegrationController {
  constructor(private readonly integration: InstrumentIntegrationService) {}

  @Get('orders/by-barcode/:barcode')
  orders(@Headers('x-lab-code') labCode: string, @Param('barcode') barcode: string) {
    return this.integration.ordersByBarcode(labCode, barcode);
  }

  @Post('results')
  results(@Headers('x-lab-code') labCode: string, @Body() payload: IntegrationResultPayload) {
    return this.integration.submitResults(labCode, payload);
  }

  @Post('adt')
  adt(
    @Headers('x-lab-code') labCode: string,
    @Body()
    payload: {
      idempotencyKey: string;
      patient?: {
        mrn?: string | null;
        firstName?: string | null;
        lastName?: string | null;
        sex?: string | null;
        dateOfBirth?: string | null;
      };
    },
  ) {
    return this.integration.submitAdt(labCode, payload);
  }

  @Post('heartbeat')
  heartbeat(@Headers('x-lab-code') labCode: string, @Body() body: { profileId?: string }) {
    return { accepted: true, labCode: labCode.toUpperCase(), profileId: body?.profileId ?? null, timestamp: new Date().toISOString() };
  }
}
