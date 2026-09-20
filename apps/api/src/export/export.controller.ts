import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { UserRole, type EventsExportJson } from '@tedi/shared';
import { ExportService } from './export.service';
import { ExportQueryDto } from './dto/export-query.dto';
import { EVENTS_DTD } from './events-dtd.constant';
import { Roles } from '../common/decorators/roles.decorator';

// The export endpoint requires token and is available only to admins, as
// it contains every attendee's booking history across every event, which no organizer should be able to see
@ApiTags('export')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('export')
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  // Endpoint to export the events as XML
  @Get('events.xml')
  @ApiOperation({ summary: 'Export events as XML conforming to the DTD' })
  @ApiProduces('application/xml')
  @Header('Content-Type', 'application/xml; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="events.xml"')
  xml(@Query() query: ExportQueryDto): Promise<string> {
    return this.exportService.toXml(query);
  }

  // Endpoint to export the events as JSON
  @Get('events.json')
  @ApiOperation({ summary: 'Export the same events as JSON' })
  @Header('Content-Disposition', 'attachment; filename="events.json"')
  json(@Query() query: ExportQueryDto): Promise<EventsExportJson> {
    return this.exportService.toJson(query);
  }

  // Endpoint to get the DTD prototype from where we export as XML the events
  @Get('events.dtd')
  @ApiOperation({ summary: 'The DTD the XML export conforms to' })
  @Header('Content-Type', 'application/xml-dtd; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="events.dtd"')
  dtd(): string {
    return EVENTS_DTD;
  }
}