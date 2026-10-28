import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedDatabase } from '../config/seed.js';
import { logger } from '../common/logger.js';
import { UserModel } from '../modules/auth/user.model.js';
import { ActivityModel } from '../modules/activities/activity.model.js';
import { TeamModel } from '../modules/activities/team.model.js';
import { RegistrationModel } from '../modules/registrations/registration.model.js';

async function run(): Promise<void> {
  const force = process.argv.includes('--force') || process.argv.includes('--reset');
  logger.info({ force }, 'Starting database seed runner...');

  await connectDatabase();
  await seedDatabase(force);

  const [users, activities, teams, registrations] = await Promise.all([
    UserModel.countDocuments(),
    ActivityModel.countDocuments(),
    TeamModel.countDocuments(),
    RegistrationModel.countDocuments(),
  ]);

  logger.info(
    { users, activities, teams, registrations },
    'Database seed verified successfully'
  );

  await disconnectDatabase();
  process.exit(0);
}

run().catch((err) => {
  logger.error({ err }, 'Seed script failed');
  process.exit(1);
});
