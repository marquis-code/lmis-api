import { Body, Controller, Param, Post, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Paginated, Specimen } from '@lims/shared';
import { Roles } from '../../common/decorators/auth.decorators';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import {
  DisposeSpecimenDto,
  RejectSpecimenDto,
  RetrieveSpecimenDto,
  SpecimenListQueryDto,
  StoreSpecimenDto,
} from './dto/specimen.dto';
import { SpecimensService } from './specimens.service';

@ApiTags('Specimens')
@ApiBearerAuth()
@Controller('specimens')
export class SpecimensController {
  constructor(private readonly specimensService: SpecimensService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'RECEPTIONIST', 'GROSSER', 'TECHNOLOGIST', 'PATHOLOGIST')
  @ApiOperation({ summary: 'List specimens, optionally by case' })
  list(@Query() query: SpecimenListQueryDto): Promise<Paginated<Specimen>> {
    return this.specimensService.list(query);
  }

  @Get(':id/storage-events')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  @ApiOperation({ summary: 'Storage, retrieval and disposal custody history' })
  storageEvents(@Param('id', ParseObjectIdPipe) id: string) {
    return this.specimensService.storageEvents(id);
  }

  @Post(':id/store')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'TECHNOLOGIST')
  @ApiOperation({ summary: 'Store a specimen with its location and retention date' })
  store(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: StoreSpecimenDto,
  ): Promise<Specimen> {
    return this.specimensService.store(id, dto);
  }

  @Post(':id/retrieve')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  @ApiOperation({ summary: 'Retrieve a stored specimen' })
  retrieve(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: RetrieveSpecimenDto,
  ): Promise<Specimen> {
    return this.specimensService.retrieve(id, dto);
  }

  @Post(':id/dispose')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN')
  @ApiOperation({ summary: 'Dispose a retained specimen with a reason' })
  dispose(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: DisposeSpecimenDto,
  ): Promise<Specimen> {
    return this.specimensService.dispose(id, dto);
  }

  @Post(':id/reject')
  @Roles('RECEPTIONIST', 'GROSSER', 'LAB_ADMIN', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Reject a specimen with a reason' })
  reject(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: RejectSpecimenDto,
  ): Promise<Specimen> {
    return this.specimensService.reject(id, dto.reason, dto.reasonCode);
  }
}
