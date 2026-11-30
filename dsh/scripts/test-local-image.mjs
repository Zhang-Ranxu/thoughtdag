// The /local/image rules, without a harness: the SPA renders a response's
// local image through this host route, so its bounds are worth a check.
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LOCAL_IMAGE_MAX, localImageMime, localImagePath, readLocalImage } from '../lib/local-image.js'

const dir = await mkdtemp(join(tmpdir(), 'td-local-image-'))
try {
  const png = join(dir, 'fig.png')
  // 1x1 transparent PNG
  await writeFile(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'))

  assert.equal(localImageMime('a.PNG'), 'image/png')
  assert.equal(localImageMime('a.jpeg'), 'image/jpeg')
  assert.equal(localImageMime('a.txt'), null)
  assert.equal(localImagePath('fig.png'), null, 'a relative path needs a base')
  assert.equal(localImagePath('fig.png', dir), png, 'a base resolves a relative path')
  assert.equal(localImagePath(''), null)

  const hit = await readLocalImage(png)
  assert.equal(hit.ok, true)
  assert.match(hit.data, /^data:image\/png;base64,/)

  // an older canvas node may store "fig.png" with no cwd: the base the node
  // still names, or the source session's cwd, resolves it
  assert.equal((await readLocalImage('fig.png', { base: dir })).ok, true)
  assert.equal((await readLocalImage('fig.png', { cwds: [dir] })).ok, true)
  assert.equal((await readLocalImage('fig.png', { cwds: [join(dir, 'elsewhere')] })).status, 400)

  assert.equal((await readLocalImage(join(dir, 'missing.png'))).status, 404)
  const txt = join(dir, 'notes.txt')
  await writeFile(txt, 'x')
  assert.equal((await readLocalImage(txt)).status, 400, 'a non-image is refused')
  const big = join(dir, 'big.png')
  await writeFile(big, Buffer.alloc(LOCAL_IMAGE_MAX + 1))
  assert.equal((await readLocalImage(big)).status, 413, 'an oversized image is refused')

  console.log('local image: PASS')
} finally {
  await rm(dir, { recursive: true, force: true })
}
