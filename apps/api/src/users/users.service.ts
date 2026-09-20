import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import {
  UserRole,
  UserStatus,
  type AdminUser,
  type Paginated,
  type RegistrationResult,
  type UserProfile,
} from '@tedi/shared';
import { User } from './entities/user.entity';
import { paginate } from '../common/dto/pagination.dto';
import type { RegisterDto } from './dto/register.dto';
import type { UserQueryDto } from './dto/user-query.dto';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  // Function for a user to register
  async register(dto: RegisterDto): Promise<RegistrationResult> {
    // First we make sure the username is not already taken
    await this.assertUnique(dto);

    // Then we create the user
    const user = this.users.create({
      username: dto.username,
      passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email.toLowerCase(),
      phone: dto.phone,
      address: dto.address,
      city: dto.city,
      postalCode: dto.postalCode ?? null,
      country: dto.country,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      taxId: dto.taxId,
      role: UserRole.USER,
      status: UserStatus.PENDING,
    });

    try {
      // We save the user with pending status, as we wait for an admin to approve / reject him
      const saved = await this.users.save(user);
      this.logger.log(`Registration submitted: ${saved.username}`);
      return {
        id: saved.id,
        username: saved.username,
        status: UserStatus.PENDING,
        message:
          'Your registration has been submitted and is awaiting approval by the administrator.',
      };
    } catch (error: unknown) {
      // Race condition when another request inserted the same username between the check
      // and this write
      if (this.isUniqueViolation(error)) {
        throw new ConflictException(
          'One of the submitted values is already registered. Please choose a different username.',
        );
      }
      throw error;
    }
  }

  // Helper function to make sure that the user's choice of username is unique
  private async assertUnique(dto: RegisterDto): Promise<void> {
    if (await this.users.exists({ where: { username: dto.username } })) {
      throw new ConflictException({
        message: 'This username is already taken. Please choose a different one.',
        field: 'username',
      });
    }
    if (await this.users.exists({ where: { email: dto.email.toLowerCase() } })) {
      throw new ConflictException({
        message: 'An account with this email address already exists.',
        field: 'email',
      });
    }
    if (await this.users.exists({ where: { taxId: dto.taxId } })) {
      throw new ConflictException({
        message: 'An account with this ΑΦΜ already exists.',
        field: 'taxId',
      });
    }
  }

  // Helper function to display the uniqueness error code
  private isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: unknown }).code === '23505'
    );
  }

  // Helper function to check if a username is available
  async isUsernameAvailable(username: string): Promise<boolean> {
    if (!username || username.length < 3) return false;
    return !(await this.users.exists({ where: { username } }));
  }

  // Helper function to find a user by his username and password
  async findByUsernameWithPassword(username: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.username = :username', { username })
      .getOne();
  }

  // Helper function to find a user by his id
  async findById(id: string): Promise<User> {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  // Helper function to record that a user has logged in
  async recordLogin(id: string): Promise<void> {
    await this.users.update({ id }, { lastLoginAt: new Date() });
  }

  // Helper function to return all users, paginated and detailed
  async findAll(query: UserQueryDto): Promise<Paginated<AdminUser>> {
    const qb = this.users.createQueryBuilder('user');

    if (query.status) {
      qb.andWhere('user.status = :status', { status: query.status });
    }

    if (query.search) {
      const term = `%${query.search.trim()}%`;
      qb.andWhere(
        new Brackets((sub) => {
          sub
            .where('user.username ILIKE :term', { term })
            .orWhere('user.email ILIKE :term', { term })
            .orWhere("user.firstName || ' ' || user.lastName ILIKE :term", { term });
        }),
      );
    }

    qb.orderBy(
      `CASE user.status WHEN 'PENDING' THEN 0 WHEN 'APPROVED' THEN 1 ELSE 2 END`,
      'ASC',
    )
      .addOrderBy('user.createdAt', 'DESC')
      .skip(query.skip)
      .take(query.limit);

    const [rows, total] = await qb.getManyAndCount();
    const enriched = await Promise.all(rows.map((user) => this.toAdminUser(user)));
    return paginate(enriched, total, query.page, query.limit);
  }

  // Helper function for an admin to see the full details of a user
  async findOneForAdmin(id: string): Promise<AdminUser> {
    return this.toAdminUser(await this.findById(id));
  }

  // Helper function for an admin to approve a user's registration
  async approve(id: string, adminId: string): Promise<AdminUser> {
    const user = await this.findById(id);

    if (user.status === UserStatus.APPROVED) {
      throw new BadRequestException('This account is already approved');
    }

    user.status = UserStatus.APPROVED;
    user.reviewedAt = new Date();
    user.reviewedById = adminId;
    user.rejectionReason = null;

    await this.users.save(user);
    this.logger.log(`Account approved: ${user.username}`);
    return this.toAdminUser(user);
  }

  // Helper function for an admin to reject a user's registration
  async reject(id: string, adminId: string, reason: string): Promise<AdminUser> {
    const user = await this.findById(id);

    if (user.role === UserRole.ADMIN) {
      throw new BadRequestException('Administrator accounts cannot be rejected');
    }
    if (user.id === adminId) {
      throw new BadRequestException('You cannot reject your own account');
    }

    user.status = UserStatus.REJECTED;
    user.reviewedAt = new Date();
    user.reviewedById = adminId;
    user.rejectionReason = reason;

    await this.users.save(user);
    this.logger.log(`Account rejected: ${user.username}`);
    return this.toAdminUser(user);
  }

  // Helper function to sanitize and display the user's profile
  toProfile(user: User): UserProfile {
    return {
      id: user.id,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      address: user.address,
      city: user.city,
      postalCode: user.postalCode,
      country: user.country,
      latitude: user.latitude === null ? null : Number(user.latitude),
      longitude: user.longitude === null ? null : Number(user.longitude),
      taxId: user.taxId,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt.toISOString(),
    };
  }

  // Helper function for an admin to view the users with login and other details
  private async toAdminUser(user: User): Promise<AdminUser> {
    const [organizedEventCount, bookingCount] = await Promise.all([
      this.users.manager.count('Event', { where: { organizerId: user.id } }),
      this.users.manager.count('Booking', { where: { attendeeId: user.id } }),
    ]);

    return {
      ...this.toProfile(user),
      reviewedAt: user.reviewedAt ? user.reviewedAt.toISOString() : null,
      rejectionReason: user.rejectionReason,
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      organizedEventCount,
      bookingCount,
    };
  }
}