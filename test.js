const http = require('http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { app } = require('./server');

const TEST_PORT = 5556;
let server;
let mongod;

// Helper function to send HTTP requests
function sendRequest(path, method = 'GET', data = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = { ...headers };
    let body = null;

    if (data !== null) {
      body = typeof data === 'string' ? data : JSON.stringify(data);
      if (!('content-type' in Object.keys(defaultHeaders).reduce((acc, k) => ({ ...acc, [k.toLowerCase()]: defaultHeaders[k] }), {}))) {
        defaultHeaders['Content-Type'] = 'application/json';
      }
      defaultHeaders['Content-Length'] = Buffer.byteLength(body);
    }

    const req = http.request(
      {
        hostname: 'localhost',
        port: TEST_PORT,
        path,
        method,
        headers: defaultHeaders
      },
      (res) => {
        let responseBody = '';
        res.on('data', (chunk) => (responseBody += chunk));
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(responseBody);
          } catch (e) {
            parsed = responseBody;
          }
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      }
    );

    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function runTests() {
  console.log('--- Starting Practical 5 (MongoDB & Mongoose) Automated Tests ---\n');
  let passed = 0;
  let total = 0;

  function assert(condition, testName, details = '') {
    total++;
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${testName} - ${details}`);
    }
  }

  try {
    // 1. GET / - Root info
    const rootRes = await sendRequest('/');
    assert(rootRes.status === 200, 'GET / returns 200 OK');

    // 2. POST /tasks - Create valid task with defaults
    const task1 = { title: 'Implement MongoDB Schema', description: 'Design Task model with Mongoose' };
    const postRes1 = await sendRequest('/tasks', 'POST', task1, { 'Content-Type': 'application/json' });
    assert(
      postRes1.status === 201 &&
      postRes1.body._id !== undefined &&
      postRes1.body.priority === 'medium' &&
      postRes1.body.completed === false,
      'POST /tasks creates task with default priority ("medium") and completed (false) (201 Created)'
    );
    const createdId = postRes1.body._id;

    // 3. Supplementary 1: Priority Enum Validation
    const invalidPriorityTask = { title: 'Invalid Task', priority: 'critical' };
    const postInvalidEnumRes = await sendRequest('/tasks', 'POST', invalidPriorityTask, { 'Content-Type': 'application/json' });
    assert(
      postInvalidEnumRes.status === 400 && postInvalidEnumRes.body.error === 'Validation Error',
      'POST /tasks with invalid priority ("critical") fails with 400 Validation Error'
    );

    // 4. Supplementary 2: Pre-save hook whitespace trimming
    const whitespaceTask = { title: '   Untrimmed Title with Spaces   ', priority: 'high' };
    const postTrimRes = await sendRequest('/tasks', 'POST', whitespaceTask, { 'Content-Type': 'application/json' });
    assert(
      postTrimRes.status === 201 && postTrimRes.body.title === 'Untrimmed Title with Spaces',
      'Pre-save hook automatically trims leading/trailing whitespace from title'
    );

    // 5. Schema Validation: Missing required title
    const missingTitleTask = { description: 'Missing title property' };
    const postMissingTitleRes = await sendRequest('/tasks', 'POST', missingTitleTask, { 'Content-Type': 'application/json' });
    assert(
      postMissingTitleRes.status === 400 && postMissingTitleRes.body.error === 'Validation Error',
      'POST /tasks without required title returns 400 Validation Error'
    );

    // 6. Content-Type Header Validation
    const rawPostRes = await sendRequest('/tasks', 'POST', 'title=Test', { 'Content-Type': 'text/plain' });
    assert(rawPostRes.status === 415, 'POST /tasks without application/json returns 415 Unsupported Media Type');

    // 7. GET /tasks - Retrieve list of tasks
    const getTasksRes = await sendRequest('/tasks');
    assert(getTasksRes.status === 200 && Array.isArray(getTasksRes.body) && getTasksRes.body.length >= 2, 'GET /tasks returns list of documents from MongoDB (200 OK)');

    // 8. GET /tasks/:id - Retrieve single task
    const getSingleRes = await sendRequest(`/tasks/${createdId}`);
    assert(getSingleRes.status === 200 && getSingleRes.body._id === createdId, `GET /tasks/${createdId} returns task (200 OK)`);

    // 9. Supplementary 3: GET /tasks/:id non-existent valid ObjectId (404)
    const fakeObjectId = new mongoose.Types.ObjectId().toString();
    const get404Res = await sendRequest(`/tasks/${fakeObjectId}`);
    assert(get404Res.status === 404 && get404Res.body.error === 'Task not found', 'GET /tasks/:id with non-existent ObjectId returns 404 Not Found');

    // 10. Invalid ObjectId format (400 Bad Request)
    const getInvalidFormatRes = await sendRequest('/tasks/invalid-mongo-id');
    assert(getInvalidFormatRes.status === 400 && getInvalidFormatRes.body.error === 'Invalid ID format', 'GET /tasks/invalid-id returns 400 Invalid ID format');

    // 11. PUT /tasks/:id - Update existing task
    const updateData = { title: 'Updated MongoDB Schema Design', completed: true, priority: 'high' };
    const putRes = await sendRequest(`/tasks/${createdId}`, 'PUT', updateData, { 'Content-Type': 'application/json' });
    assert(
      putRes.status === 200 && putRes.body.title === 'Updated MongoDB Schema Design' && putRes.body.completed === true && putRes.body.priority === 'high',
      `PUT /tasks/${createdId} updates task in MongoDB (200 OK)`
    );

    // 12. PUT /tasks/:id with invalid enum value (400)
    const putInvalidEnumRes = await sendRequest(`/tasks/${createdId}`, 'PUT', { priority: 'super-urgent' }, { 'Content-Type': 'application/json' });
    assert(putInvalidEnumRes.status === 400, 'PUT /tasks/:id with invalid enum triggers schema validation error (400)');

    // 13. DELETE /tasks/:id - Delete task
    const deleteRes = await sendRequest(`/tasks/${createdId}`, 'DELETE');
    assert(deleteRes.status === 200 && deleteRes.body.task._id === createdId, `DELETE /tasks/${createdId} deletes task from MongoDB (200 OK)`);

    // 14. Verify deleted task returns 404
    const verifyDeleteRes = await sendRequest(`/tasks/${createdId}`);
    assert(verifyDeleteRes.status === 404, `GET /tasks/${createdId} after deletion returns 404 Not Found`);

    // 15. Undefined Route 404 Handler
    const undefinedRouteRes = await sendRequest('/api/undefined-endpoint');
    assert(undefinedRouteRes.status === 404 && undefinedRouteRes.body.error === 'Route not found', 'GET /api/undefined-endpoint returns structured 404 JSON');

    console.log(`\n=========================================`);
    console.log(`Test Summary: ${passed}/${total} tests passed.`);
    console.log(`=========================================`);
  } catch (err) {
    console.error('Test execution error:', err);
  } finally {
    if (server) server.close();
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  }
}

async function start() {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri);
  console.log(`Connected to In-Memory MongoDB Test Instance: ${uri}`);

  server = app.listen(TEST_PORT, async () => {
    console.log(`Test server running on port ${TEST_PORT}`);
    await runTests();
  });
}

start().catch(console.error);
