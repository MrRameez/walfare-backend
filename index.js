
import app from './app.js';
import {
  connectDatabase,
  disconnectDatabase,
} from './src/config/database.js';
import { env, validateRequiredEnv } from './src/config/env.js';

async function startServer() {
  try {
    validateRequiredEnv();

    await connectDatabase();

    const server = app.listen(env.PORT, () => {
      console.log(
        `FoodBridge AI backend running on http://localhost:${env.PORT}`
      );
    });

    let isShuttingDown = false;

    const shutdown = async (signal) => {
      if (isShuttingDown) return;

      isShuttingDown = true;

      console.log(
        `${signal} received. Closing server and database connection...`
      );

      server.close(async (error) => {
        try {
          if (error) {
            console.error('Server shutdown error:', error.message);
          }

          await disconnectDatabase();
          console.log('Database disconnected successfully.');
          process.exit(error ? 1 : 0);
        } catch (disconnectError) {
          console.error(
            'Database disconnection failed:',
            disconnectError.message
          );
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error(
      'Failed to start FoodBridge AI backend:',
      error.message
    );

    process.exit(1);
  }
}

startServer();
