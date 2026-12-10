import {createServer} from 'node:http';
import {mkdir} from 'node:fs/promises';
import {database} from './sqlite-adapter.mjs';
await mkdir('.data',{recursive:true});
const DB=database('.data/preview.sqlite');
const {default:worker}=await import('../dist/server/index.js');
const port=Number(process.env.PORT||3000);
createServer(async(req,res)=>{try{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const request=new Request(`http://${req.headers.host}${req.url}`,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
  const response=await worker.fetch(request,{DB},{});
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
}catch(e){console.error(e.message);res.writeHead(500);res.end('Error de previsualización');}}).listen(port,'0.0.0.0',()=>console.log(`Hondo Menu: http://localhost:${port}`));
