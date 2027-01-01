// The first import of each script here whose name begins with "test-". They ask a running API or public
// services, and `node --test` without file names would start them like tests, because of their names.
// Node sets this variable for whatever it runs as a test.

if (process.env.NODE_TEST_CONTEXT) {
  console.log('This one is only started by hand.');
  process.exit(0);
}
