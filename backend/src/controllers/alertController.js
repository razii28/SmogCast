import {
  createNotification,
  deleteNotification,
  getAlertPreferences,
  listNotifications,
  markAllNotificationsRead,
  updateAlertPreferences,
  updateNotification,
} from '../services/alertService.js';

export async function getPreferences(req, res, next) {
  try {
    const preferences = await getAlertPreferences(req.user.user_id);
    res.json({ success: true, preferences });
  } catch (err) {
    next(err);
  }
}

export async function savePreferences(req, res, next) {
  try {
    const preferences = await updateAlertPreferences(req.user.user_id, req.body || {});
    res.json({
      success: true,
      message: 'Alert preferences saved successfully.',
      preferences,
    });
  } catch (err) {
    next(err);
  }
}

export async function getNotifications(req, res, next) {
  try {
    const notifications = await listNotifications(req.user.user_id, {
      search: req.query.search || '',
      severity: req.query.severity || '',
      status: req.query.status || 'all',
    });
    res.json({ success: true, notifications });
  } catch (err) {
    next(err);
  }
}

export async function addNotification(req, res, next) {
  try {
    const notification = await createNotification(req.user.user_id, req.body || {});
    res.status(201).json({
      success: true,
      message: 'Custom alert created successfully.',
      notification,
    });
  } catch (err) {
    next(err);
  }
}

export async function editNotification(req, res, next) {
  try {
    const notification = await updateNotification(req.user.user_id, req.params.id, req.body || {});
    res.json({
      success: true,
      message: 'Notification updated.',
      notification,
    });
  } catch (err) {
    next(err);
  }
}

export async function readAll(req, res, next) {
  try {
    await markAllNotificationsRead(req.user.user_id);
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
}

export async function removeNotification(req, res, next) {
  try {
    const result = await deleteNotification(req.user.user_id, req.params.id);
    res.json({
      success: true,
      message: 'Notification deleted.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
}
