#define X28_RADIO_TEST 1
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../radio.c"
struct msg { int marker; };
static msg req={1},ack={2};
static int mask,ok,deinit,fault;
static u8 result[4];
int mipc_init(const char *n){assert(!strcmp(n,"mipc_wan_cli"));return fault==1;}
void mipc_deinit(void){deinit++;}
msg *mipc_msg_init(u16 id,u32 ps){assert(id==0x42d && ps==0x10);return fault==2?NULL:&req;}
int mipc_msg_add_tlv(msg *r,u16 t,u16 n,const void *b){assert(r==&req&&t==0x100&&n==1);mask=*(u8*)b;return fault==3;}
void mipc_msg_set_timeout_once(u32 n){assert(n==5000);}
msg *mipc_msg_sync_timeout(msg *r){assert(r==&req);return fault==4?NULL:&ack;}
const u8 *mipc_msg_get_val_ptr(msg *r,u16 t,u16 *len){assert(r==&ack&&!t);*len=fault==5?1:4;result[0]=(fault==6);return fault==7?NULL:result;}
void mipc_msg_deinit(msg *r){assert(r==&req||r==&ack);}
void lua_pushboolean(lua_State *L,int b){assert(!L);ok=b;}
int main(void){
 assert(x28_sa(NULL)==1&&mask==3&&ok);assert(x28_nsa(NULL)==1&&mask==5&&ok);
 assert(x28_both(NULL)==1&&mask==7&&ok);
 for(fault=1;fault<=7;fault++){assert(x28_sa(NULL)==1&&!ok);}
 assert(deinit==9);puts("C mode requests and 7 error paths passed");
}
