// SPDX-License-Identifier: GPL-2.0-only
// Lua 5.1 extension for the X28's existing MIPC library. No arbitrary requests.
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef struct lua_State lua_State;
extern void lua_pushboolean(lua_State *,int);
typedef struct msg msg;
extern int mipc_init(const char *);
extern void mipc_deinit(void);
extern msg *mipc_msg_init(u16,u32);
extern int mipc_msg_add_tlv(msg *,u16,u16,const void *);
extern void mipc_msg_set_timeout_once(u32);
extern msg *mipc_msg_sync_timeout(msg *);
extern const u8 *mipc_msg_get_val_ptr(msg *,u16,u16 *);
extern void mipc_msg_deinit(msg *);

static int set_policy(lua_State *L, u8 mask) {
    int ok=0;
    if (!mipc_init("mipc_wan_cli")) {
        msg *req=mipc_msg_init(0x42d,0x10);
        if (req && !mipc_msg_add_tlv(req,0x100,1,&mask)) {
            mipc_msg_set_timeout_once(5000);
            msg *reply=mipc_msg_sync_timeout(req);
            if (reply) {
                u16 len=0;
                const u8 *rc=mipc_msg_get_val_ptr(reply,0,&len);
                ok=rc && len==4 && !(rc[0]|rc[1]|rc[2]|rc[3]);
                mipc_msg_deinit(reply);
            }
        }
        if (req) mipc_msg_deinit(req);
        mipc_deinit();
    }
    lua_pushboolean(L,ok);
    return 1;
}
int x28_sa(lua_State *L)   {return set_policy(L,3);}
int x28_nsa(lua_State *L)  {return set_policy(L,5);}
int x28_both(lua_State *L) {return set_policy(L,7);}
#ifndef X28_RADIO_TEST
#include "ussd.c"
#endif
