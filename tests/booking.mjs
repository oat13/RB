import assert from 'node:assert/strict'
import {monthDays,daily,slot,busyPeople,times} from '../app/booking.mjs'
import {validateOrder} from '../app/work-order.mjs'
const date='2026-12-20', at=time=>date+'T'+time
const t={owner:0,owners:[0,2],state:0,due:date,name:'ซ่อม',workOrder:{bookingDate:date,period:'09:00 – 11:00'}}
validateOrder(t.workOrder)
assert.throws(()=>validateOrder({bookingDate:'2026-02-30'}))
assert.deepEqual(times('8.30 ถึง 17.00 น.'),['08:30','17:00'])
const busy=(time,row=t,now='08:00')=>[...busyPeople([slot(row)],at(time),at(now)).keys()]
assert.deepEqual(busy('08:59'),[])
assert.deepEqual(busy('09:00'),[0,2])
assert.deepEqual(busy('11:00'),[])
assert.deepEqual(busy('12:00',t,'12:00'),[0,2])
for(const state of [2,3])assert.deepEqual(busy('10:00',{...t,state}),[])
assert.deepEqual(busy('08:00',{...t,logs:[{person:2,start:at('07:00')}]}),[2])
assert.deepEqual(busy('08:00',{...t,workOrder:undefined}),[0,2])
const night=slot({...t,workOrder:{period:'22:00 – 02:00'}})
assert.equal(daily([night],'2026-12-21').length,1)
assert.equal(daily([night],'2026-12-22').length,0)
assert.equal(monthDays('2024-02-01').includes('2024-02-29'),true)
assert.equal(monthDays('2026-03-01').length,42)
console.log('Booking OK')
