import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function main() {
  const adminName = process.env.SEED_ADMIN_NAME ?? 'Eventora Admin';
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@eventora.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminPassword) {
    throw new Error('SEED_ADMIN_PASSWORD must be set in backend/.env before seeding');
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, role: 'ADMIN' },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: 'ADMIN',
    },
  });

  const sampleEvents = [
    {
      eventCode: 'EVT-CONF-101',
      name: 'Cloud Native Architecture Summit',
      description: 'Full-day engineering track on distributed systems, containers, and observability.',
      venue: 'Bengaluru International Convention Centre',
      category: 'Technology',
      dateTime: daysFromNow(7),
      ticketPrice: new Prisma.Decimal('1499.00'),
      seatsAvailable: 120,
    },
    {
      eventCode: 'EVT-MUS-202',
      name: 'Acoustic Sessions Live',
      description: 'An intimate evening of acoustic performances by independent artists.',
      venue: 'Chowdiah Memorial Hall, Bengaluru',
      category: 'Music',
      dateTime: daysFromNow(14),
      ticketPrice: new Prisma.Decimal('799.00'),
      seatsAvailable: 65,
    },
    {
      eventCode: 'EVT-WRK-303',
      name: 'Practical TDD & Clean Architecture Workshop',
      description: 'Hands-on workshop building resilient transactional APIs in TypeScript.',
      venue: 'Koramangala Tech Hub',
      category: 'Workshop',
      dateTime: daysFromNow(21),
      ticketPrice: new Prisma.Decimal('999.00'),
      seatsAvailable: 30,
    },
    {
      eventCode: 'EVT-ART-404',
      name: 'Contemporary Design & Typography Expo',
      description: 'Exhibitions, studio talks, and design critique sessions.',
      venue: 'National Gallery of Modern Art, Mumbai',
      category: 'Arts',
      dateTime: daysFromNow(28),
      ticketPrice: new Prisma.Decimal('499.00'),
      seatsAvailable: 0,
    },
    {
      eventCode: 'EVT-PAST-099',
      name: 'Winter Developer Meetup (Past)',
      description: 'Community lightning talks and networking evening.',
      venue: 'Indiranagar Community Space',
      category: 'Technology',
      dateTime: daysFromNow(-10),
      ticketPrice: new Prisma.Decimal('299.00'),
      seatsAvailable: 15,
    },
  ];

  for (const event of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {
        name: event.name,
        description: event.description,
        venue: event.venue,
        category: event.category,
        dateTime: event.dateTime,
        ticketPrice: event.ticketPrice,
        seatsAvailable: event.seatsAvailable,
        deletedAt: null,
      },
      create: event,
    });
  }

  console.log(`Seeded admin (${adminEmail}) and ${sampleEvents.length} sample events.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
