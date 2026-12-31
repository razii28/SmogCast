import {
  getAdminPipelineOverview,
  runConcurrencyDemoSuite,
  simulateCacheWrite,
  triggerModelRetrain,
} from '../services/adminService.js';

export async function pipelineOverview(req, res, next) {
  try {
    const overview = await getAdminPipelineOverview();
    res.json({ success: true, ...overview });
  } catch (err) {
    next(err);
  }
}

export async function cacheWriteSimulation(req, res, next) {
  try {
    const result = await simulateCacheWrite();
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function retrainModel(req, res, next) {
  try {
    const result = await triggerModelRetrain();
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function concurrencyDemo(req, res, next) {
  try {
    const result = await runConcurrencyDemoSuite();
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}
