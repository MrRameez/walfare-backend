import { Notification } from '../models/Notification.js';

export async function createNotification({ user, title, message, type = 'info' }) {
  return Notification.create({ user, title, message, type });
}
