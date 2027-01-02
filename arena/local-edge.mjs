// The Node WebSocket test client has no page origin. Supply it on loopback only.
import worker from './arena.mjs'
export {TurboRace} from './arena.mjs'
export default {
  fetch(request,env){
    const req=new Request(request)
    const origin=req.headers.get('Origin')
    if(origin&&!/^http:\/\/127[.]0[.]0[.]1:\d+$/.test(origin))return new Response(null,{status:403})
    req.headers.set('Origin','https://turbotoot.tsilva.eu')
    return worker.fetch(req,env)
  }
}
