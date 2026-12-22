import { randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !anonKey || !serviceRoleKey) {
  console.error('RLS tests require VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const createClientWithKey = (key) => createClient(supabaseUrl, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const admin = createClientWithKey(serviceRoleKey);
const users = [];
let cleanupFailed = false;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function reportPassed(label) {
  console.log(`PASS ${label}`);
}

try {
  for (let index = 0; index < 3; index += 1) {
    const email = `tchat-rls-${randomUUID()}@example.invalid`;
    const password = randomBytes(32).toString('base64url');
    const publicSignUpClient = createClientWithKey(anonKey);
    const { data, error } = await publicSignUpClient.auth.signUp({
      email,
      password,
      options: { data: { display_name: `RLS test ${index + 1}` } },
    });
    assert(!error && data.user, 'Could not create an isolated account through public email/password sign-up.');
    users.push({ id: data.user.id, email, password });
    const signIn = await publicSignUpClient.auth.signInWithPassword({ email, password });
    assert(!signIn.error && signIn.data.session, 'Confirmation is enabled or public sign-in failed; turn Confirm email off for this test run.');
    const profile = await publicSignUpClient.from('profiles').select('id').eq('id', data.user.id).maybeSingle();
    assert(!profile.error && profile.data?.id === data.user.id, 'Public sign-up did not create a readable profile row.');
  }
  reportPassed('Created three accounts sequentially through public email/password sign-up; profile trigger produced profile rows');

  const [userA, userB, userC] = users;
  const clientA = createClientWithKey(anonKey);
  const clientB = createClientWithKey(anonKey);
  const clientC = createClientWithKey(anonKey);
  const signIn = async (client, user) => {
    const { error } = await client.auth.signInWithPassword({ email: user.email, password: user.password });
    assert(!error, 'Could not establish an authenticated test session.');
  };
  await Promise.all([signIn(clientA, userA), signIn(clientB, userB), signIn(clientC, userC)]);

  const ownProfile = await clientA.from('profiles')
    .select('id,username,display_name')
    .eq('id', userA.id)
    .single();
  assert(!ownProfile.error && ownProfile.data?.id === userA.id, 'New-user profile trigger did not create a readable profile.');
  reportPassed('New Auth user gets a profile readable by its owner');

  const ownUpdate = await clientA.from('profiles')
    .update({ about: 'RLS test update' })
    .eq('id', userA.id)
    .select('id')
    .maybeSingle();
  assert(!ownUpdate.error && ownUpdate.data?.id === userA.id, 'A user could not update their own profile.');
  reportPassed('User can update their own profile');

  const otherUpdate = await clientA.from('profiles')
    .update({ about: 'unauthorized test update' })
    .eq('id', userB.id)
    .select('id');
  assert(!otherUpdate.error && otherUpdate.data.length === 0, 'A user updated another user’s profile.');
  reportPassed('User cannot update another user’s profile');

  const anonymous = createClientWithKey(anonKey);
  for (const table of ['profiles', 'blocks', 'conversations', 'messages']) {
    const { error } = await anonymous.from(table).select('*').limit(1);
    assert(error?.code === '42501', `Anonymous access to ${table} was not denied by table privileges.`);
  }
  reportPassed('Anon role cannot read any private public-schema table');

  const targetProfile = await clientB.from('profiles')
    .select('username')
    .eq('id', userC.id)
    .single();
  assert(!targetProfile.error && targetProfile.data?.username, 'Could not resolve isolated conversation target.');
  const conversation = await clientB.rpc('start_direct_conversation', {
    target_username: targetProfile.data.username,
  });
  assert(!conversation.error && conversation.data, 'Could not create isolated private conversation.');
  const conversationId = conversation.data;
  const insertedMessage = await clientB.from('messages').insert({
    conversation_id: conversationId,
    sender_id: userB.id,
    body: 'isolated RLS verification',
  });
  assert(!insertedMessage.error, 'Could not create isolated private-message fixture.');

  const memberRead = await clientB.from('messages')
    .select('id')
    .eq('conversation_id', conversationId);
  assert(!memberRead.error && memberRead.data.length === 1, 'Conversation member could not read its message.');
  const outsiderConversation = await clientA.from('conversations')
    .select('id')
    .eq('id', conversationId);
  const outsiderMessages = await clientA.from('messages')
    .select('id')
    .eq('conversation_id', conversationId);
  assert(
    !outsiderConversation.error && outsiderConversation.data.length === 0
      && !outsiderMessages.error && outsiderMessages.data.length === 0,
    'A non-member read a private conversation or message.',
  );
  reportPassed('Non-member cannot read private conversations or messages');

  if (process.env.TCHAT_LIVE_URL) {
    const { data: sessionData, error: sessionError } = await clientA.auth.getSession();
    assert(!sessionError && sessionData.session, 'Could not load the isolated browser test session.');
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      const pageErrors = [];
      page.on('pageerror', () => pageErrors.push(true));
      const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
      await page.addInitScript(
        ({ storageKey, session }) => localStorage.setItem(storageKey, JSON.stringify(session)),
        { storageKey: `sb-${projectRef}-auth-token`, session: sessionData.session },
      );
      await page.goto(process.env.TCHAT_LIVE_URL, { waitUntil: 'networkidle' });
      await page.locator('#display-name').waitFor({ state: 'visible', timeout: 30_000 });
      await page.evaluate(() => globalThis.dispatchEvent(new CustomEvent('tchat:need-refresh')));
      await page.locator('.pwa-controls button').waitFor({ state: 'visible', timeout: 10_000 });
      assert(pageErrors.length === 0, 'The authenticated live page raised a browser error.');
      reportPassed('Live profile onboarding and PWA update prompt work without browser errors');
    } finally {
      await browser.close();
    }
  }
} catch (error) {
  console.error(`FAIL ${error instanceof Error ? error.message : 'Unknown RLS test error.'}`);
  process.exitCode = 1;
} finally {
  for (const user of users) {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) cleanupFailed = true;
  }
  if (cleanupFailed) {
    console.error('FAIL Could not delete every isolated RLS test user; remove only test users created by this run in Supabase Auth.');
    process.exitCode = 1;
  } else if (users.length) {
    reportPassed('Deleted isolated auth test users and their dependent data');
  }
}
