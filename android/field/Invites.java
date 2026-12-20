package com.firstrate.parts.estimates;
import android.content.Intent;
import android.net.Uri;
import org.json.JSONObject;

final class Invites {
    private final Main activity;
    private String pending;
    private boolean ready;
    Invites(Main activity){this.activity=activity;}
    void receive(Intent intent){
        if(intent==null || !Intent.ACTION_VIEW.equals(intent.getAction()))return;
        Uri u=intent.getData();
        if(u==null || !"https".equals(u.getScheme()) || !"1stratehq.com".equals(u.getEncodedAuthority())
            || !"/invite/".equals(u.getEncodedPath()) || u.getEncodedQuery()!=null)return;
        String fragment=u.getEncodedFragment();
        intent.setData(null);
        if(fragment==null || !fragment.matches("token=[a-zA-Z0-9_-]{32,256}"))return;
        pending=fragment.substring(6);
        flush();
    }
    void ready(){ready=true;flush();}
    private void flush(){
        if(ready && pending!=null && activity.web!=null){
            activity.web.evaluateJavascript("window.hqInvite?.("+JSONObject.quote(pending)+")",null);
            pending=null;
        }
    }
}
