export default async function scenarios(page) {
  const base = 'http://127.0.0.1:3188/';
  const button = name => page.getByRole('button', { name, exact: true });
  const check = (condition, message) => { if (!condition) throw Error(message); };
  await page.goto(base);
  await page.getByRole('img', { name: 'Pack cover', exact: true }).waitFor();
  check(await page.evaluate(() => window.stickerTest.records.some(r => r.path === '/admin/sticker/resource/get/11' && r.credentials === 'include' && r.csrf === '1')), 'DTO cover resource was not fetched with existing authentication');
  check((await page.getByRole('img', { name: 'Pack cover', exact: true }).getAttribute('src')).startsWith('blob:'), 'Cover used a direct private URL');
  await button('Edit').click();
  const defaults = () => page.getByRole('checkbox', { name: 'Install by default', exact: true });
  check(await defaults().isChecked(), 'Editing lost default=1');
  await button('Save').click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  check(await page.evaluate(() => window.stickerTest.records.find(r => r.path.endsWith('/update')).body.defaultInstall === 1), 'Unchanged edit reset default flag');
  await button('Edit').click(); await defaults().uncheck(); await button('Save').click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.getByRole('cell', { name: 'Opt-in pack', exact: true }).waitFor();
  await button('Edit').click(); check(!await defaults().isChecked(), 'Editing lost default=0');
  await defaults().check(); await button('Save').click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await button('Create draft').click(); check(!await defaults().isChecked(), 'New pack was default-installed');
  await page.getByRole('button', { name: '关闭Create draft', exact: true }).click();
  const createdBefore = await page.evaluate(() => window.stickerTest.created.length);
  await button('Resource preview').click();
  await page.getByRole('img', { name: 'smile', exact: true }).waitFor();
  await page.waitForFunction(() => {
    const image = document.querySelector('img[alt="smile"]');
    return image?.complete && image.naturalWidth > 0;
  });
  check(await page.getByRole('img', { name: 'smile', exact: true }).evaluate(image => {
    const box = image.getBoundingClientRect();
    return box.width <= image.naturalWidth && box.height <= image.naturalHeight;
  }), 'Preview upscaled the original image');
  check((await page.getByRole('img', { name: 'smile', exact: true }).getAttribute('src')).startsWith('blob:'), 'Direct private image URL used');
  await page.getByRole('button', { name: '关闭Resource preview', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  check(await page.evaluate(before => window.stickerTest.created.slice(before).every(url => window.stickerTest.revoked.includes(url)), createdBefore), 'Preview Blob URLs not released');
  await button('Publish').click();
  await page.getByRole('dialog').getByText('Install by default: Default pack', { exact: true }).waitFor({ state: 'visible' });
  check(await page.getByRole('dialog').getByText('Install by default: Default pack', { exact: true }).isVisible(), 'Publication did not show persisted default policy');
  await button('Confirm').click();
  await page.getByRole('cell', { name: 'Published', exact: true }).waitFor();
  check(await button('Edit').count() === 0, 'Published edit exposed');
  await button('Take offline').click(); await button('Confirm').click();
  await page.getByRole('cell', { name: 'Offline', exact: true }).waitFor();
  check(await button('Publish').count() === 0, 'Offline republication exposed');

  await page.goto(`${base}?fail`);
  await button('Create from image').click();
  await page.getByRole('combobox', { name: 'Author ID', exact: true }).click();
  await page.getByRole('option', { name: 'Fixture author (9007199254740993)', exact: true }).click();
  await page.getByRole('textbox', { name: 'Publisher-assigned pack ID', exact: true }).fill('new-pack');
  await page.getByRole('textbox', { name: 'Name', exact: true }).nth(0).fill('Chinese name');
  await page.getByRole('textbox', { name: 'Name', exact: true }).nth(1).fill('English name');
  await page.getByRole('textbox', { name: 'Logical key within pack', exact: true }).fill('smile');
  const imageFile = async (width, height, type = 'image/png') => {
    const data = await page.evaluate(({ width, height, type }) => {
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      canvas.getContext('2d').fillRect(0, 0, width, height);
      return canvas.toDataURL(type).split(',')[1];
    }, { width, height, type });
    return { name: type === 'image/png' ? 'test.png' : 'test.webp', mimeType: type, buffer: Buffer.from(data, 'base64') };
  };
  await page.getByLabel('File', { exact: true }).setInputFiles(await imageFile(320, 180));
  await button('Upload to draft').click(); await page.getByRole('alert').waitFor();
  check(await page.getByRole('dialog').isVisible(), 'Failure closed drawer');
  check(await page.getByRole('textbox', { name: 'Publisher-assigned pack ID', exact: true }).inputValue() === 'new-pack', 'Failure lost input');
  check(await page.evaluate(() => {
    const r = window.stickerTest.records.find(r => r.path.endsWith('/make'));
    return r.method === 'POST' && r.body.file instanceof File && r.body.authorId === '9007199254740993'
      && JSON.parse(r.body.name).en === 'English name' && r.body.defaultInstall === '0' && Object.keys(r.body).sort().join(',') === 'authorId,defaultInstall,file,key,name,packId,version';
  }), 'Multipart contract mismatch');
  const makeCount = () => page.evaluate(() => window.stickerTest.records.filter(r => r.path.endsWith('/make')).length);
  for (const [width, height, type] of [[512, 256, 'image/png'], [256, 512, 'image/webp']]) {
    const before = await makeCount();
    await page.getByLabel('File', { exact: true }).setInputFiles(await imageFile(width, height, type));
    await button('Upload to draft').click(); await page.getByRole('alert').waitFor();
    check(await makeCount() === before + 1, `Valid rectangle ${width}x${height} was blocked`);
  }
  for (const [width, height] of [[513, 256], [320, 513]]) {
    const before = await makeCount();
    await page.getByLabel('File', { exact: true }).setInputFiles(await imageFile(width, height));
    await button('Upload to draft').click();
    await page.getByRole('alert').filter({ hasText: 'Width and height must each be 1–512 px.' }).waitFor();
    check(await makeCount() === before, 'Oversized image reached upload endpoint');
  }
  const beforeInvalid = await makeCount();
  await page.getByLabel('File', { exact: true }).setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('GIF89a') });
  await button('Upload to draft').click();
  await page.getByRole('alert').filter({ hasText: 'Use static PNG/WebP or Animated WebP.' }).waitFor();
  check(await makeCount() === beforeInvalid, 'Mislabeled image reached upload endpoint');
  for (const type of ['image/png', 'image/webp']) {
    const file = await imageFile(320, 180, type);
    file.buffer = Buffer.concat([file.buffer, Buffer.alloc(512_001 - file.buffer.length)]);
    await page.getByLabel('File', { exact: true }).setInputFiles(file);
    await button('Upload to draft').click();
    await page.getByRole('alert').filter({ hasText: 'Every static or animated image must not exceed 500 KiB' }).waitFor();
    check(await makeCount() === beforeInvalid, `Oversized static ${type} reached upload endpoint`);
  }
  const animated = Buffer.alloc(512_001);
  animated.write('RIFF'); animated.writeUInt32LE(512_001 - 8, 4); animated.write('WEBPVP8X', 8);
  animated.writeUInt32LE(512_001 - 20, 16); animated[20] = 2;
  await page.getByLabel('File', { exact: true }).setInputFiles({ name: 'large.webp', mimeType: 'image/webp', buffer: animated });
  await button('Upload to draft').click();
  await page.getByRole('alert').filter({ hasText: 'Every static or animated image must not exceed 500 KiB' }).waitFor();
  check(await makeCount() === beforeInvalid, 'Oversized detected animation reached upload endpoint');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'output/browser/mobile-make-failure.png' });

  await page.goto(`${base}?fail`);
  await button('Import ZIP pack').click();
  await page.getByRole('combobox', { name: 'Author ID', exact: true }).click();
  await page.getByRole('option', { name: 'Fixture author (9007199254740993)', exact: true }).click();
  await page.getByLabel('File', { exact: true }).setInputFiles({ name: 'test.zip', mimeType: 'application/zip', buffer: Buffer.from('test fixture, not a valid ZIP') });
  await button('Upload to draft').click(); await page.getByRole('alert').waitFor();
  check(await page.getByRole('dialog').isVisible(), 'ZIP failure closed drawer');
  check(await page.evaluate(() => {
    const r = window.stickerTest.records.find(r => r.path.endsWith('/import'));
    return r.body.file instanceof File && Object.keys(r.body).sort().join(',') === 'authorId,file';
  }), 'ZIP multipart mismatch');

  await page.goto(base);
  await button('Import ZIP pack').click();
  check(await page.getByRole('checkbox').count() === 0, 'ZIP metadata can be silently overridden by the form');
  await page.getByRole('combobox', { name: 'Author ID', exact: true }).click();
  await page.getByRole('option', { name: 'Fixture author (9007199254740993)', exact: true }).click();
  await page.getByLabel('File', { exact: true }).setInputFiles({ name: 'stub.zip', mimeType: 'application/zip', buffer: Buffer.from('HTTP stub only; server parsing not tested') });
  await button('Upload to draft').click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.getByRole('cell', { name: 'Opt-in pack', exact: true }).waitFor();
  await button('Edit').click(); check(!await defaults().isChecked(), 'Imported server default flag lost');

  await page.goto(`${base}?fail`);
  await button('Edit').click(); await defaults().uncheck(); await button('Save').click();
  await page.getByRole('dialog').getByRole('alert').waitFor();
  check(!await defaults().isChecked(), 'Failed save lost default choice');

  await page.goto(`${base}?catalog`);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('img', { name: 'Pack cover', exact: true }).nth(1).waitFor();
  check(await page.getByRole('row').filter({ hasText: 'second-independent-pack' }).getByRole('cell', { name: 'Opt-in pack', exact: true }).isVisible(), 'Independent pack policy not displayed');
  check(await page.getByRole('row').filter({ hasText: 'fixture-pack' }).getByRole('cell', { name: 'Default pack', exact: true }).isVisible(), 'Default pack policy not displayed independently');
  check(await page.evaluate(() => window.stickerTest.records.some(r => r.path === '/admin/sticker/resource/get/12') && !window.stickerTest.records.some(r => r.path === '/admin/sticker/resource/get/10')), 'List fetched all stickers instead of each own cover');
  await page.screenshot({ path: 'output/browser/independent-pack-admin.png', fullPage: true });

  await page.goto(`${base}?no-cover`);
  await page.getByText('No cover yet', { exact: true }).waitFor();
  check(!await page.evaluate(() => window.stickerTest.records.some(r => r.path.includes('/resource/'))), 'Missing cover manufactured a resource fetch');
  await page.goto(`${base}?cover-fail`);
  await page.getByRole('alert').waitFor();
  const coverCell = page.getByRole('row').filter({ hasText: 'fixture-pack' }).getByRole('cell').first();
  const resourceCount = await page.evaluate(() => window.stickerTest.records.filter(r => r.path.includes('/resource/')).length);
  await coverCell.getByRole('button', { name: 'Refresh / retry', exact: true }).click();
  await coverCell.getByRole('alert').waitFor();
  check(await page.evaluate(n => window.stickerTest.records.filter(r => r.path.includes('/resource/')).length === n + 1, resourceCount), 'Cover error retry did not fetch again');

  await page.goto(`${base}?read-only`);
  await page.getByRole('cell', { name: 'Default pack', exact: true }).waitFor();
  for (const name of ['Edit', 'Create draft', 'Create from image', 'Import ZIP pack', 'Publish', 'Take offline', 'Delete']) check(await button(name).count() === 0, `Read-only action exposed: ${name}`);

  await page.goto(`${base}?no-author`);
  await button('Create from image').click(); await page.getByRole('alert').waitFor();
  check(await button('Upload to draft').isDisabled(), 'Missing author-query allowed upload');
  check(!await page.evaluate(() => window.stickerTest.records.some(r => r.path.endsWith('/simple-list'))), 'Unauthorized author fetch');
  await page.goto(`${base}?no-read`); await page.getByRole('alert').waitFor();
  check(await page.evaluate(() => window.stickerTest.records.length) === 0, 'Unauthorized pack fetch');
  return 'PASS: lifecycle; DTO cover via authenticated Blob; default flag preservation/edit/create/import/publish; Blob preview/release without upscaling; rectangular PNG/WebP uploads; 513 px, wrong-format and static/animated image-size preflight rejection; PNG and ZIP multipart; failures preserve drawers/flags; author and page permissions; mobile render. HTTP stubs only, not backend E2E.';
}
