const { test } = require('node:test');
const assert = require('node:assert/strict');
test('mail setup is limited to the two app projects and never accepts an emulator secret', async () => {
  const { applyMail } = await import('../tools/configure-mail.mjs');
  const mail = { method: 'DEFAULT' };
  const key = 're_' + 'x'.repeat(25);
  let count = 0;
  const api = async (mask, changes) => {
    count++;
    if (mask) Object.assign(mail, changes);
    return mail;
  };
  await assert.rejects(applyMail('another-project', '--smtp', key, api));
  await assert.rejects(applyMail('todo-test-3e90b', '--smtp', 'dummy', api));
  assert.equal(count, 0);
  const branded = await applyMail('todo-test-3e90b', '--brand', '', api);
  assert.equal(branded.branded, true);
  assert.equal(mail.verifyEmailTemplate.senderDisplayName, 'Takkie Test');
  await applyMail('todo-c739d', '--brand', '', api);
  assert.equal(mail.resetPasswordTemplate.senderDisplayName, 'Takkie');
  assert.equal(mail.method, 'DEFAULT');
  const result = await applyMail('todo-test-3e90b', '--smtp', key, api);
  assert.equal(result.relay, 'Resend');
  assert.equal(mail.smtp.port, 465);
  assert.equal(mail.smtp.securityMode, 'SSL');
  assert(!JSON.stringify(result).includes(key));
  mail.smtp.host = 'different.example.test';
  await assert.rejects(applyMail('todo-test-3e90b', '--smtp', key, api));
});
