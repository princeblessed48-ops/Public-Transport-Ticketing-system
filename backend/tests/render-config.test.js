const fs = require('fs');
const path = require('path');

describe('Render frontend configuration', () => {
  test('uses a deploy-time API URL without setting NODE_ENV on the static service', () => {
    const config = fs.readFileSync(path.join(__dirname, '../../render.yaml'), 'utf8');
    const frontendService = config.match(/  - type: web\r?\n    name: routely-frontend([\s\S]*?)(?=\r?\n  - type: web|$)/)?.[1];

    expect(frontendService).toBeDefined();
    expect(frontendService).toMatch(/- key: VITE_API_BASE_URL\r?\n\s+sync: false/);
    expect(frontendService).not.toMatch(/- key: NODE_ENV/);
  });
});