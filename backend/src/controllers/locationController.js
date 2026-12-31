import {
  addSavedLocation,
  deleteSavedLocation,
  listAllLocations,
  listSavedLocations,
  updateSavedLocation,
} from '../services/locationService.js';

export async function getAllStations(req, res, next) {
  try {
    const locations = await listAllLocations({
      search: req.query.search || '',
      severity: req.query.severity || '',
    });
    res.json({ success: true, locations });
  } catch (err) {
    next(err);
  }
}

export async function getSaved(req, res, next) {
  try {
    const savedLocations = await listSavedLocations(req.user.user_id, {
      search: req.query.search || '',
      severity: req.query.severity || '',
      filter: req.query.filter || 'all',
    });
    res.json({ success: true, savedLocations });
  } catch (err) {
    next(err);
  }
}

export async function createSaved(req, res, next) {
  try {
    const savedLocation = await addSavedLocation(req.user.user_id, req.body || {});
    res.status(201).json({
      success: true,
      message: `${savedLocation.zone_name} pinned successfully.`,
      savedLocation,
    });
  } catch (err) {
    next(err);
  }
}

export async function editSaved(req, res, next) {
  try {
    const savedLocation = await updateSavedLocation(req.user.user_id, req.params.id, req.body || {});
    res.json({
      success: true,
      message: 'Saved location updated successfully.',
      savedLocation,
    });
  } catch (err) {
    next(err);
  }
}

export async function removeSaved(req, res, next) {
  try {
    const result = await deleteSavedLocation(req.user.user_id, req.params.id);
    res.json({
      success: true,
      message: 'Location removed from your saved list.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
}
