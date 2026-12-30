import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
execFileSync(process.execPath,['measure.mjs','fixtures','local.json'],{stdio:'inherit'})
const read=path=>JSON.parse(readFileSync(path))
const recorded=read('results.json'),local=read('local.json')
for(const [k,m] of Object.entries(recorded.studies)){
 assert.deepEqual(local.studies[k].columns,m.columns)
 assert.equal(local.studies[k].rows.length,m.rows.length)
 m.rows.forEach((row,i)=>assert.deepEqual(local.studies[k].rows[i],row,k+' '+row.name+' differs, compare local.json with results.json'))
}
console.log('All 134 cases match the published results.')
