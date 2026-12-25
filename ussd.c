// SPDX-License-Identifier: GPL-2.0-only
// Single bounded transaction, using the X28 wwan MIPC client. No daemon.
// Compiled in radio.c's translation unit, using its Lua / MIPC declarations.
extern const char *lua_tolstring(lua_State *,int,unsigned long *);
extern void lua_pushinteger(lua_State *,long);
extern void lua_pushlstring(lua_State *,const char *,unsigned long);
extern int usleep(unsigned);
extern int mipc_msg_register_ind_api(u32,u16,void *,void *,void *);

static struct {
    int state,kind;
    u16 len;
    u8 bytes[1024];
} response;

static void receive_ussd(msg *m,void *unused) {
    (void)unused;
    if (!m) return;
    u16 len=0;
    const u8 *kind=mipc_msg_get_val_ptr(m,0x100,&len);
    if (!kind || len<1 || *kind>5) return;
    int expected=1;
    if (!__atomic_compare_exchange_n(&response.state,&expected,2,0,__ATOMIC_ACQ_REL,__ATOMIC_RELAXED)) return;
    response.kind=*kind;
    const u8 *size=mipc_msg_get_val_ptr(m,0x105,&len);
    unsigned n=size && len>=2 ? (unsigned)size[0]+256u*size[1] : 0;
    const u8 *data=mipc_msg_get_val_ptr(m,0x106,&len);
    if (data && n && n<=len && n<=sizeof(response.bytes)) {
        for (unsigned i=0;i<n;i++)response.bytes[i]=data[i];
        response.len=(u16)n;
    }
    __atomic_store_n(&response.state,3,__ATOMIC_RELEASE);
}

static int format_ussd(const char *s,unsigned long n,char *dst) {
    if (!s || n==0 || n>64) return 0;
    int numeric=s[0]!='*',digits=0;
    if (numeric && n>12) return 0;
    if (!numeric && (n<3 || s[n-1]!='#'))return 0;
    const char *prefix="at+cusd=1,\"";
    unsigned k=0;
    while (*prefix)dst[k++]=*prefix++;
    for (unsigned i=0;i<n;i++) {
        char c=s[i];
        if (c>='0' && c<='9') digits++;
        else if (numeric || !(c=='*' || (c=='#' && i==n-1))) return 0;
        dst[k++]=c;
    }
    if (!digits)return 0;
    dst[k++]='"';
    return (int)k;
}

int x28_ussd(lua_State *L) {
    unsigned long n=0;
    const char *s=lua_tolstring(L,1,&n);
    char command[90];
    int size=format_ussd(s,n,command),status=-1;
    response.len=0;
    if (size && !mipc_init("wwan")) {
        __atomic_store_n(&response.state,0,__ATOMIC_RELEASE);
        if (!mipc_msg_register_ind_api(0x10,0x4701,(void *)receive_ussd,0,0)) {
            msg *req=mipc_msg_init(3,0x10);
            if (req && !mipc_msg_add_tlv(req,0x8100,(u16)size,command)) {
                __atomic_store_n(&response.state,1,__ATOMIC_RELEASE);
                mipc_msg_set_timeout_once(3500);
                msg *reply=mipc_msg_sync_timeout(req);
                status=-2;
                if (reply) {
                    u16 len=0;
                    const u8 *rc=mipc_msg_get_val_ptr(reply,0,&len);
                    if (rc && len==4 && (rc[0]|rc[1]|rc[2]|rc[3]))status=-3;
                    mipc_msg_deinit(reply);
                }
                for(int i=0;i<100 && status==-2 && __atomic_load_n(&response.state,__ATOMIC_ACQUIRE)!=3;i++)
                    usleep(100000);
                if (__atomic_load_n(&response.state,__ATOMIC_ACQUIRE)==3)status=response.kind;
            }
            if (req)mipc_msg_deinit(req);
            mipc_msg_register_ind_api(0x10,0x4701,0,0,0);
        }
        mipc_deinit();
    }
    lua_pushinteger(L,status);
    lua_pushlstring(L,(const char*)response.bytes,status>=0?response.len:0);
    return 2;
}
