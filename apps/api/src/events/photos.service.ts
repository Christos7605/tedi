import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { EventPhoto } from './entities/event-photo.entity';
import { EventsService } from './events.service';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

// Max photos per event
const MAX_PHOTOS_PER_EVENT = 10;

// The upload link from the disk
export const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');

// Photo view interface
export interface PhotoView {
  id: string;
  filename: string;
  originalName: string;
  url: string;
  isCover: boolean;
  sortOrder: number;
}

@Injectable()
export class PhotosService {
  private readonly logger = new Logger(PhotosService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly events: EventsService,
  ) {}

  // Function to find all photos for an event sanitized
  async findAll(eventId: string): Promise<PhotoView[]> {
    const photos = await this.dataSource
      .getRepository(EventPhoto)
      .find({ where: { eventId }, order: { sortOrder: 'ASC' } });
    return photos.map((photo) => this.toView(photo));
  }

  // Function to upload a photo
  async upload(
    eventId: string,
    file: Express.Multer.File,
    user: AuthenticatedUser,
  ): Promise<PhotoView> {
    await this.events.loadOwned(eventId, user);

    if (!file) {
      throw new BadRequestException('No file was uploaded');
    }

    const repo = this.dataSource.getRepository(EventPhoto);
    const existing = await repo.count({ where: { eventId } });

    // We first check if we have any space for a new photo
    if (existing >= MAX_PHOTOS_PER_EVENT) {
      await this.discard(file.path);
      throw new ConflictException(`An event may have at most ${MAX_PHOTOS_PER_EVENT} photos`);
    }

    // If we have space we create and store the new photo
    const photo = repo.create({
      eventId,
      filename: file.filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      sortOrder: existing,
      // The first photo becomes the cover automatically
      isCover: existing === 0,
    });

    // Save the photo and return it sanitized
    const saved = await repo.save(photo);
    this.logger.log(`Photo ${saved.filename} added to event ${eventId}`);
    return this.toView(saved);
  }

  // Function to set a photo as cover for a specific event
  async setCover(eventId: string, photoId: string, user: AuthenticatedUser): Promise<PhotoView> {
    await this.events.loadOwned(eventId, user);

    return this.dataSource.transaction(async (manager) => {
      const photo = await manager.findOne(EventPhoto, { where: { id: photoId } });
      // Check if the photo exists for this event
      if (!photo || photo.eventId !== eventId) {
        throw new NotFoundException('Photo not found for this event');
      }

      // We first set the isCover flag as false in all photos
      await manager.update(EventPhoto, { eventId }, { isCover: false });
      // Then we update it for the photo we want to make cover
      await manager.update(EventPhoto, { id: photoId }, { isCover: true });

      // We update the local photo json object too and return it sanitized
      photo.isCover = true;
      return this.toView(photo);
    });
  }

  // Function to remove a photo from an event
  async remove(
    eventId: string,
    photoId: string,
    user: AuthenticatedUser,
  ): Promise<{ deleted: true }> {
    await this.events.loadOwned(eventId, user);

    const repo = this.dataSource.getRepository(EventPhoto);
    // Check that the photo exists for this event
    const photo = await repo.findOne({ where: { id: photoId } });
    if (!photo || photo.eventId !== eventId) {
      throw new NotFoundException('Photo not found for this event');
    }

    // We delete the photo and remove the file
    await repo.delete({ id: photoId });
    await this.discard(path.join(UPLOAD_ROOT, 'events', eventId, photo.filename));

    // If the cover was removed, wwe promote whatever remains first
    if (photo.isCover) {
      const next = await repo.findOne({ where: { eventId }, order: { sortOrder: 'ASC' } });
      if (next) {
        await repo.update({ id: next.id }, { isCover: true });
      }
    }

    return { deleted: true };
  }

  // Function to remove a file
  private async discard(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
    } catch {
      // We have already removed the file, so we dont have to do something
    }
  }

  // Function to sanitize and display a photo
  private toView(photo: EventPhoto): PhotoView {
    return {
      id: photo.id,
      filename: photo.filename,
      originalName: photo.originalName,
      url: `/uploads/events/${photo.eventId}/${photo.filename}`,
      isCover: photo.isCover,
      sortOrder: photo.sortOrder,
    };
  }
}