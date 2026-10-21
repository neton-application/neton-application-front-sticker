export default async function scenarios(page) {
  const base = 'http://127.0.0.1:3188/';
  const button = name => page.getByRole('button', { name, exact: true });
  const check = (condition, message) => { if (!condition) throw Error(message); };
  await page.goto(base);
  await button('Resource preview').click();
  await page.getByRole('img', { name: 'smile', exact: true }).waitFor();
  check((await page.getByRole('img', { name: 'smile', exact: true }).getAttribute('src')).startsWith('blob:'), 'Direct private image URL used');
  await page.getByRole('button', { name: '关闭Resource preview', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  check(await page.evaluate(() => window.stickerTest.created.length === 1 && window.stickerTest.revoked[0] === window.stickerTest.created[0]), 'Blob URL not released');
  await button('Publish').click(); await button('Confirm').click();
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
  await page.getByLabel('File', { exact: true }).setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: Buffer.from([137,80,78,71]) });
  await button('Upload to draft').click(); await page.getByRole('alert').waitFor();
  check(await page.getByRole('dialog').isVisible(), 'Failure closed drawer');
  check(await page.getByRole('textbox', { name: 'Publisher-assigned pack ID', exact: true }).inputValue() === 'new-pack', 'Failure lost input');
  check(await page.evaluate(() => {
    const r = window.stickerTest.records.find(r => r.path.endsWith('/make'));
    return r.method === 'POST' && r.body.file instanceof File && r.body.authorId === '9007199254740993'
      && JSON.parse(r.body.name).en === 'English name' && Object.keys(r.body).sort().join(',') === 'authorId,file,key,name,packId,version';
  }), 'Multipart contract mismatch');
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

  await page.goto(`${base}?no-author`);
  await button('Create from image').click(); await page.getByRole('alert').waitFor();
  check(await button('Upload to draft').isDisabled(), 'Missing author-query allowed upload');
  check(!await page.evaluate(() => window.stickerTest.records.some(r => r.path.endsWith('/simple-list'))), 'Unauthorized author fetch');
  await page.goto(`${base}?no-read`); await page.getByRole('alert').waitFor();
  check(await page.evaluate(() => window.stickerTest.records.length) === 0, 'Unauthorized pack fetch');
  return 'PASS: lifecycle; authenticated Blob preview/release; PNG and ZIP multipart; failures preserve drawers; author and page permissions; mobile render. HTTP stubs only, not backend E2E.';
}
