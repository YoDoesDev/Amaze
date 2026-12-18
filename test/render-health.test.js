const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const { test } = require('node:test');
const { startHttpServer } = require('../utils/handlers/integrations.js');

test('HTTP health endpoints start before Discord client readiness', async () => {
  const previousPort = process.env.PORT;
  process.env.PORT = '0';

  const app = express();
  const server = startHttpServer(app);

  try {
    await once(server, 'listening');
    const { port } = server.address();

    for (const route of ['/', '/health']) {
      const response = await fetch(`http://127.0.0.1:${port}${route}`);
      assert.equal(response.status, 200);
      assert.equal(await response.text(), 'OK');
    }
  } finally {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });

    if (previousPort === undefined) {
      delete process.env.PORT;
    } else {
      process.env.PORT = previousPort;
    }
  }
});
