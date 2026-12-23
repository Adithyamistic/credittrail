import { loadDemoProfile } from '../services/demo/demoService.js';

export function loadDemo(req, res) {
  const result = loadDemoProfile(req.user.id);
  res.status(200).json({
    success: true,
    data: result,
  });
}
