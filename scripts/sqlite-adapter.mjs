import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
export function database(filename=':memory:'){
  const db=new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY)');
  for(const name of readdirSync(resolve(import.meta.dirname,'../drizzle')).filter(f=>f.endsWith('.sql')).sort()){
    if(!db.prepare('SELECT name FROM _local_migrations WHERE name = ?').get(name)){
      db.exec(readFileSync(resolve(import.meta.dirname,'../drizzle',name),'utf8'));db.prepare('INSERT INTO _local_migrations (name) VALUES (?)').run(name);
    }
  }
  const prepare=sql=>{
    let args=[];const stmt={bind(...values){args=values;return stmt;},async first(){return db.prepare(sql).get(...args)??null;},async run(){const r=db.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}};},runSync(){const r=db.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}};}};return stmt;
  };
  return {prepare,async batch(statements){db.exec('BEGIN');try{const results=statements.map(s=>s.runSync());db.exec('COMMIT');return results;}catch(e){db.exec('ROLLBACK');throw e;}},close:()=>db.close()};
}
