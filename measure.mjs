import { json, run, ruby } from './json.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import { optimize } from 'svgo'
import Papa from 'papaparse'
import { encode as o } from 'gpt-tokenizer/encoding/o200k_base'
import { encode as c } from 'gpt-tokenizer/encoding/cl100k_base'
import { encode as p } from 'gpt-tokenizer/encoding/p50k_base'
import { encode as r } from 'gpt-tokenizer/encoding/r50k_base'
function csv(rows) {
  const sources = rows.map((x) => x.source)
  const python = run(
    'python3',
    String.raw`import json,csv,io,sys
print(json.dumps([list(csv.reader(io.StringIO(s,newline=''))) for s in json.load(sys.stdin)]))`,
    sources,
  )
  const rb = ruby(
    String.raw`require 'csv'
puts JSON.generate(JSON.parse(STDIN.read).map{|s|CSV.parse(s,row_sep:"\n").map{|row|row.map{|x|x.to_s}}})`,
    sources,
  )
  return {
    columns: ['Split', 'Papa Parse', 'Python csv', 'Ruby CSV'],
    rows: rows.map((x, i) => {
      const outputs = [
        x.source.split('\n').map((s) => s.split(',')),
        Papa.parse(x.source, { delimiter: ',', newline: '\n', dynamicTyping: false }).data,
        python[i],
        rb[i],
      ].map((d) => JSON.stringify(d))
      return { ...x, outputs, cells: outputs.map((s) => (s === x.expected ? 'Match' : 'Changed')) }
    }),
  }
}
function xml(rows) {
  const results = run(
    'python3',
    String.raw`import xml.etree.ElementTree as ET,xml.dom.minidom as dom,sys,json
def read(s): return ''.join(ET.fromstring(s).itertext())
def step(s):
    root=ET.fromstring(s)
    ET.indent(root,space="  ")
    return [read(s),[s.replace("><",">\n<"),dom.parseString(s).documentElement.toprettyxml(indent="  "),ET.tostring(root,encoding="unicode")]]
def measure(s):
    text,outputs=step(s)
    return dict(reference=text,outputs=outputs,texts=[read(out) for out in outputs])
print(json.dumps([measure(s) for s in json.load(sys.stdin)]))`,
    rows.map((x) => x.source),
  )
  return {
    columns: ['Split tags', 'minidom', 'ET.indent'],
    rows: rows.map((x, i) => ({
      ...x,
      ...results[i],
      cells: results[i].texts.map((t) => (t === results[i].reference ? 'Match' : 'Changed')),
    })),
  }
}
function tokens(rows) {
  return {
    columns: ['o200k_base', 'cl100k_base', 'p50k_base', 'r50k_base'],
    rows: rows.map((x) => ({ ...x, cells: [o, c, p, r].map((fn) => fn(x.source).length) })),
  }
}
async function images(items) {
  const rows = []
  for (const x of items) {
    const svg = Buffer.from(x.source)
    const optimized = Buffer.from(optimize(x.source, { multipass: true }).data)
    const raster = await sharp(svg, { density: (72 * x.width) / 64 })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const { data, info } = raster
    if (info.width !== x.width || info.height !== x.width) throw Error('Raster dimensions')
    const base = () => sharp(data, { raw: info })
    const encoded = await Promise.all([
      base().png({ compressionLevel: 9 }).toBuffer(),
      base().webp({ lossless: true }).toBuffer(),
      base().webp({ quality: 85 }).toBuffer(),
      base().avif({ quality: 65, effort: 4 }).toBuffer(),
    ])
    const mae = []
    for (const buffer of encoded) {
      const decoded = await sharp(buffer).ensureAlpha().raw().toBuffer()
      if (decoded.length !== data.length) throw Error('Decoded dimensions')
      let error = 0
      for (let i = 0; i < data.length; i += 4) {
        for (let j = 0; j < 3; j++)
          error +=
            Math.abs((data[i + j] - 255) * data[i + 3] - (decoded[i + j] - 255) * decoded[i + 3]) /
            255
      }
      mae.push(Number((error / (x.width * x.width * 3)).toFixed(4)))
    }
    rows.push({
      ...x,
      cells: [
        svg.length,
        gzipSync(optimized, { level: 9 }).length,
        ...encoded.map((b) => b.length),
      ],
      mae,
    })
  }
  return { columns: ['SVG', 'SVG.gz', 'PNG', 'WebP LL', 'WebP 85', 'AVIF 65'], rows }
}
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const [dir = 'fixtures', out = 'local.json'] = process.argv.slice(2)
const versions = {
  node: process.version,
  python: execFileSync('python3', ['--version'], { encoding: 'utf8' }).trim(),
  ruby: ruby('puts JSON.generate(RUBY_VERSION)', null),
  csv: ruby("require 'csv'; puts JSON.generate(CSV::VERSION)", null),
  sharp: sharp.versions.sharp,
  vips: sharp.versions.vips,
  webp: sharp.versions.webp,
  aom: sharp.versions.aom,
  zlib: process.versions.zlib,
}
for (const n of ['svgo', 'papaparse', 'gpt-tokenizer', 'lossless-json'])
  versions[n] = read('node_modules/' + n + '/package.json').version
const studies = {}
for (const [id, f] of Object.entries({ json, csv, xml, tokens, images })) {
  const m = (studies[id] = await f(read(dir + '/' + id + '.json')))
  console.log(
    id,
    m.rows.length,
    m.columns.map((_, i) =>
      m.rows.reduce(
        (n, x) =>
          n +
          (typeof x.cells[i] === 'number'
            ? x.cells[i]
            : ['Changed', 'Rounding', 'Underflow', 'Collision'].includes(x.cells[i])
              ? 1
              : 0),
        0,
      ),
    ),
  )
}
writeFileSync(out, JSON.stringify({ versions, studies }, null, 2) + '\n')
