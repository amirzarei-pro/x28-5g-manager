#include <stdio.h>
#include <string.h>
#include <assert.h>
#include "../radio.c"
struct msg { int a; };
static msg req,rc,ind;
static void (*cb)(msg*,void*);
static const char* input;
static int kind,mode,sends;
static unsigned long got;
static u8 result[4],state[1],sz[2];
const char *lua_tolstring(lua_State *L,int n,unsigned long *len){assert(!L&&n==1);*len=strlen(input);return input;}
void lua_pushboolean(lua_State *L,int b){(void)L;(void)b;assert(0);}
void lua_pushinteger(lua_State *L,long x){assert(!L);kind=x;}
void lua_pushlstring(lua_State *L,const char *s,unsigned long n){assert(!L);got=n;if(n)assert(n==4&&!memcmp(s,"test",4));}
int mipc_init(const char *client){assert(!strcmp(client,"wwan"));return 0;}
void mipc_deinit(void){assert(!cb);}
int mipc_msg_register_ind_api(u32 ps,u16 id,void *f,void *api,void *priv){
 assert(ps==0x10&&id==0x4701&&!api&&!priv);cb=f;return 0;
}
msg *mipc_msg_init(u16 id,u32 ps){assert(id==3&&ps==16);return &req;}
int mipc_msg_add_tlv(msg *m,u16 type,u16 n,const void *p){
 char cmd[96];snprintf(cmd,sizeof(cmd),"at+cusd=1,\"%s\"",input);assert(m==&req&&type==0x8100&&n==strlen(cmd)&&!memcmp(p,cmd,n));return 0;
}
void mipc_msg_set_timeout_once(u32 ms){assert(ms==3500);}
msg *mipc_msg_sync_timeout(msg *m){assert(m==&req);sends++;return mode==8?NULL:&rc;}
const u8 *mipc_msg_get_val_ptr(msg *m,u16 t,u16 *len){
 if(m==&rc){assert(!t);result[0]=mode==7;*len=4;return result;}
 assert(m==&ind);
 if(t==0x100){state[0]=mode<6?mode:0;*len=1;return state;}
 if(t==0x105){sz[0]=mode==9?120:4;*len=2;return sz;}
 assert(t==0x106);*len=4;return (const u8*)"test";
}
int usleep(unsigned usec){assert(usec==100000);if(mode!=6)cb(&ind,NULL);return 0;}
void mipc_msg_deinit(msg *m){assert(m==&req||m==&rc);}
int main(void){
 char temp[90];
 assert(!format_ussd("*#",2,temp));assert(!format_ussd("*12#;AT",7,temp));
 assert(!format_ussd("*12#\n",5,temp));assert(!format_ussd("*1\0#",4,temp));
 assert(!format_ussd("12#",3,temp));assert(!format_ussd("1",65,temp));
 input="bad";assert(x28_ussd(NULL)==2&&kind==-1&&!sends);
 for(mode=0;mode<=9;mode++){
  input=mode==1?"*123*4#":"1";
  assert(x28_ussd(NULL)==2&&sends==mode+1);
  if(mode<6){assert(kind==mode&&got==4);}
  if(mode==6)assert(kind==-2&&!got);
  if(mode==7)assert(kind==-3&&!got);
  if(mode==8)assert(kind==0&&got==4);
  if(mode==9)assert(kind==0&&!got);
 }
 puts("USSD MIPC tests OK");
}
