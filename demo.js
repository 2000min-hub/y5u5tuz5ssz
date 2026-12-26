import {categories,pad,totals} from './lib.js'
export function preview(spent,fish) {
  let issued, email='demo@example.com'
  const rows=[], logs=new Map()
  function add(day,time,merchant,amount,category,status='confirmed',body) {
    const id=String(rows.length+1)
    rows.push({id,occurred_at:'2026-'+day+'T'+time+':00+09:00',merchant,amount,category,
      status,source:'app',card_name:'현대카드',currency:amount?'KRW':null})
    if(body) logs.set(id,[{raw:{app:'현대카드',title:'카드 승인',subtitle:'',body}}])
  }
  const shops=['오월식당','모모커피','서울교통공사','무신사','이마트','서울의원','러닝클럽','음악 정기결제','아트시네마','우체국']
  ;[12500,4800,3200,78400,62800,16000,99000,10900,15000,4500,23000,5600,7200,128000,41800,8600,150000,14900,34000,1900,36200,6000]
    .forEach((a,i)=>add('12-'+pad(i+1),'12:10',shops[i%10],a,categories[i%10]))
  add('12-23','08:30','서울교통공사',1550,'교통')
  add('12-23','10:25','블루보틀커피코리아 성수 카페 로스터리 본점',6200,'카페')
  add('12-23','12:20','소담한끼 성수점',12000,'식비')
  add('12-23','12:21','소담한끼 성수점',12000,'식비','suspected_duplicate','소담한끼 성수점 12,000원 승인')
  add('12-23','15:12','무신사 스토어',-45000,'쇼핑')
  add('12-23','18:03','해외 결제',null,'기타','review','해외 승인 USD 12.50')
  add('12-21','19:30',null,8700,'생활','review','국내 승인 8,700원')
  add('11-30','20:02',null,5400,'기타','review','승인 5,400원')
  let budget=1000000
  if(/^-?\d+$/.test(spent)&&Number.isSafeInteger(Number(spent))) {
    let delta=BigInt(spent)-totals(rows).net
    if(delta) {
      // Split an extreme refund so every individual transaction remains exact.
      if(!Number.isSafeInteger(Number(delta))){
        add('12-23','17:28','데모 조정',Number(spent),'기타')
        delta-=BigInt(spent)
      }
      add('12-23','17:29','데모 조정',Number(delta),'기타')
    }
  }
  return {
    previewFish:/^\d+$/.test(fish)?Math.min(30,Number(fish)):undefined,
    async budget(){return budget},
    async setBudget(amount){budget=amount},
    get email(){return email},
    async login(value,pw,signup){if(!signup) email=value;return !signup},
    async logout(){email=null},
    async removeAccount(){email=null},
    async issued(){return issued},
    async rotate(issue){
      issued=issue?'2026-12-23T18:30:00+09:00':null
      if(issue) return Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
    },
    async logs(id){return logs.get(id)||[]},
    async rows(range,flags,match){
      return rows.filter(t=>{
        const time=Date.parse(t.occurred_at)
        return !t.deleted_at && (!flags||t.status!=='confirmed') &&
          (!match||t.id!==match.id&&t.amount===match.amount) &&
          (!range||time>=Date.parse(range[0])&&(match?time<=Date.parse(range[1]):time<Date.parse(range[1])))
      }).sort((a,b)=>Date.parse(b.occurred_at)-Date.parse(a.occurred_at))
    },
    async write(id,data){
      if(id) Object.assign(rows.find(t=>t.id===id),data,data.status?{currency:'KRW'}:{})
      else rows.push({...data,id:String(rows.length+1),source:'manual',currency:'KRW',status:'confirmed'})
    }
  }
}
