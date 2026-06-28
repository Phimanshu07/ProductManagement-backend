import { sequelize } from '../models';

export async function initDatabase(): Promise<void> {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  console.log('Database tables initialized successfully');
}

if (require.main === module) {
  initDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Database init failed:', err);
      process.exit(1);
    });
}
