import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import * as path from 'node:path';
import { PhotosService, UPLOAD_ROOT, type PhotoView } from './photos.service';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

// Allowed extensions and max number of bytes
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

@ApiTags('event photos')
@ApiBearerAuth()
@Controller('events/:eventId/photos')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  // Endpoint to view all photos for an event
  // Declared public because visitors should be able to view photos too
  @Public()
  @Get()
  @ApiOperation({ summary: 'Photos of an event' })
  findAll(@Param('eventId', ParseUUIDPipe) eventId: string): Promise<PhotoView[]> {
    return this.photos.findAll(eventId);
  }

  // Endpoint to upload a photo for an event
  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiOperation({ summary: 'Upload a photo' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (req, _file, cb) => {
          // We have one directory per event to keep listings small and simplify deletion
          const dir = path.join(UPLOAD_ROOT, 'events', (req.params as { eventId: string }).eventId);
          mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (_req, file, cb) => {
          // Extract the filename of the client to make sure it does not collide with an existing one
          const ext = path.extname(file.originalname).toLowerCase().slice(0, 10);
          cb(null, `${randomBytes(16).toString('hex')}${ext}`);
        },
      }),
      limits: { fileSize: MAX_BYTES, files: 1 },
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIME.includes(file.mimetype)) {
          cb(new BadRequestException('Only JPEG, PNG, WebP or GIF images are accepted'), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  upload(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PhotoView> {
    return this.photos.upload(eventId, file, user);
  }

  // Endpoint to make a photo the cover photo for an event
  @Patch(':photoId/cover')
  @ApiOperation({ summary: 'Make this photo the cover image' })
  setCover(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PhotoView> {
    return this.photos.setCover(eventId, photoId, user);
  }

  // Endpoint to delete a photo of an event
  @Delete(':photoId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a photo' })
  remove(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ deleted: true }> {
    return this.photos.remove(eventId, photoId, user);
  }
}