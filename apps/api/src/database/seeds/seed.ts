import 'reflect-metadata';
import * as bcrypt from 'bcrypt';
import { UserRole, UserStatus } from '@tedi/shared';
import { AppDataSource } from '../data-source';
import { User } from '../../users/entities/user.entity';
import { Category } from '../../events/entities/category.entity';

/**
 * Spec §3: "θα υπάρχει ενσωματωμένος από την εγκατάσταση ένας χρήστης που
 * θα κατέχει τον ρόλο του διαχειριστή."
 *
 * Idempotent — safe to run repeatedly.
 */
// Sample categories
const CATEGORIES: Array<{ slug: string; name: string; nameEl: string }> = [
  { slug: 'music', name: 'Music', nameEl: 'Μουσική' },
  { slug: 'theatre', name: 'Theatre', nameEl: 'Θέατρο' },
  { slug: 'cinema', name: 'Cinema', nameEl: 'Κινηματογράφος' },
  { slug: 'dance', name: 'Dance', nameEl: 'Χορός' },
  { slug: 'sports', name: 'Sports', nameEl: 'Αθλητισμός' },
  { slug: 'conference', name: 'Conference', nameEl: 'Συνέδριο' },
  { slug: 'seminar', name: 'Seminar', nameEl: 'Σεμινάριο' },
  { slug: 'workshop', name: 'Workshop', nameEl: 'Εργαστήριο' },
  { slug: 'exhibition', name: 'Exhibition', nameEl: 'Έκθεση' },
  { slug: 'festival', name: 'Festival', nameEl: 'Φεστιβάλ' },
  { slug: 'gastronomy', name: 'Gastronomy', nameEl: 'Γαστρονομία' },
  { slug: 'technology', name: 'Technology', nameEl: 'Τεχνολογία' },
  { slug: 'education', name: 'Education', nameEl: 'Εκπαίδευση' },
  { slug: 'live-performance', name: 'Live Performance', nameEl: 'Ζωντανή Εμφάνιση' },
  { slug: 'other', name: 'Other', nameEl: 'Άλλο' },
];

async function seed(): Promise<void> {
  const dataSource = await AppDataSource.initialize();

  try {
    await dataSource.transaction(async (manager) => {
      // ── Categories ──────────────────────────────────────────────
      const categoryRepo = manager.getRepository(Category);
      for (const entry of CATEGORIES) {
        const existing = await categoryRepo.findOne({ where: { slug: entry.slug } });
        if (!existing) {
          await categoryRepo.save(categoryRepo.create(entry));
        }
      }
      console.log(`Categories ensured: ${CATEGORIES.length}`);

      // ── Administrator ───────────────────────────────────────────
      const userRepo = manager.getRepository(User);
      const adminUsername = process.env.ADMIN_USERNAME ?? 'admin';
      const existingAdmin = await userRepo.findOne({ where: { username: adminUsername } });

      if (existingAdmin) {
        console.log(`Administrator "${adminUsername}" already exists — skipping.`);
        return;
      }

      const password = process.env.ADMIN_PASSWORD;
      if (!password) {
        throw new Error('ADMIN_PASSWORD must be set in apps/api/.env before seeding.');
      }

      const admin = userRepo.create({
        username: adminUsername,
        passwordHash: await bcrypt.hash(password, 12),
        firstName: process.env.ADMIN_FIRST_NAME ?? 'System',
        lastName: process.env.ADMIN_LAST_NAME ?? 'Administrator',
        email: process.env.ADMIN_EMAIL ?? 'admin@tedi.local',
        phone: process.env.ADMIN_PHONE ?? '0000000000',
        address: '-',
        city: '-',
        country: 'Greece',
        taxId: process.env.ADMIN_TAX_ID ?? '000000000',
        role: UserRole.ADMIN,
        // The built-in admin needs no approval — it IS the approver.
        status: UserStatus.APPROVED,
      });

      await userRepo.save(admin);
      console.log(`Administrator "${adminUsername}" created.`);
    });
  } finally {
    await dataSource.destroy();
  }
}

seed()
  .then(() => {
    console.log('Seed complete.');
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });