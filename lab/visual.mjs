import {readFileSync, writeFileSync, unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import {spawnSync} from 'node:child_process'

// Keep the kit intact. Windows WebKit needs in-memory file input, and bright
// corners can match an inactive mosaic cell. Target the visible Find ring.
const folder = resolve(process.argv[2], 'visual')
const script = resolve(folder, 'windows-' + process.pid + '.mjs')
let source = readFileSync(resolve(folder,'harness.mjs'),'utf8')
source = source.replace('setInputFiles(FIXTURE_PNG)',"setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:readFileSync(FIXTURE_PNG)})")
const start = source.indexOf('    // Find a solid bright highlighted active tile')
const end = source.indexOf('    await page.waitForTimeout(2100)',start)
if (start<0 || end<0) throw Error('Check kit version')
source = source.slice(0,start) + `
    const ring = await locateAmberHintOnCanvas(page)
    if (!ring) throw Error('Missing Find ring')
    await page.mouse.click(ring.clientX,ring.clientY)
` + source.slice(end)
writeFileSync(script,source,{flag:'wx'})
try {
  process.exitCode = spawnSync(process.execPath,[script,...process.argv.slice(3)],{stdio:'inherit'}).status ?? 1
} finally { unlinkSync(script) }
