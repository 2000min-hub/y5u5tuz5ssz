// 공개용 키. 데이터 접근은 DB의 RLS가 막는다. 서비스 키는 절대 여기 넣지 않는다.
export const SUPABASE_URL = "https://paqlxnoxelwaabvjobnq.supabase.co";
export const SUPABASE_KEY = "sb_publishable_M3kdryR6RpmtzSPZ9x_m5Q_aPBbSsSc";
// 서버에 006_public_use.sql을 적용한 뒤에만 true로 바꾼다.
export const features={accountRemoval:false}
