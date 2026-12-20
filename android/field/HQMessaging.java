package com.firstrate.parts.estimates;

import android.app.*;
import android.content.*;
import android.os.Build;
import android.webkit.JavascriptInterface;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import org.json.JSONObject;
import java.util.UUID;

public final class HQMessaging extends FirebaseMessagingService {
    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("hq_delivery", MODE_PRIVATE);
    }
    static synchronized FirebaseApp init(Context c,String config) throws Exception {
        JSONObject cfg=new JSONObject(config);
        FirebaseOptions options=new FirebaseOptions.Builder()
            .setApplicationId(cfg.getString("appId")).setProjectId(cfg.getString("projectId"))
            .setGcmSenderId(cfg.getString("sender")).setApiKey(cfg.getString("key")).build();
        if (FirebaseApp.getApps(c).isEmpty()) return FirebaseApp.initializeApp(c,options);
        return FirebaseApp.getInstance();
    }
    public static final class Startup extends Application {
        @Override public void onCreate() {
            super.onCreate();
            try { init(this,prefs(this).getString("cfg","")); } catch(Exception ignored) {}
        }
    }
    static final class Bridge {
        final Main main;
        Bridge(Main m){main=m;}
        @JavascriptInterface public boolean allowed(){
            return main.getSystemService(NotificationManager.class).areNotificationsEnabled()
                && (Build.VERSION.SDK_INT<33 || main.checkSelfPermission("android.permission.POST_NOTIFICATIONS")==0);
        }
        @JavascriptInterface public boolean needsRefresh(){return prefs(main).getBoolean("refresh",false);}
        @JavascriptInterface public void registered(String token){
            FirebaseMessaging.getInstance().getToken().addOnSuccessListener(latest ->
                prefs(main).edit().putBoolean("refresh",!latest.equals(token)).apply());
        }
        @JavascriptInterface public String device(){
            SharedPreferences p=prefs(main);
            if (!p.contains("id")) p.edit().putString("id",UUID.randomUUID().toString()).commit();
            return p.getString("id","");
        }
        @JavascriptInterface public void enroll(String cfg,String uid,String request) {
            main.runOnUiThread(()->{
                try {
                    init(main,cfg);
                    prefs(main).edit().putString("cfg",cfg).putString("user",uid).apply();
                    FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task->
                        deliver(request,task.isSuccessful()?task.getResult():""));
                } catch(Exception ignored){ deliver(request,""); }
            });
        }
        private void deliver(String request,String token){
            if(!main.isDestroyed() && main.web!=null)
                main.web.evaluateJavascript("window.hqToken?.("+JSONObject.quote(request)+","+JSONObject.quote(token)+")",null);
        }
        @JavascriptInterface public void stop(){
            prefs(main).edit().remove("user").apply();
            NotificationManager nm=main.getSystemService(NotificationManager.class);
            for(String kind:new String[]{"low","chat","assignment","tool"}) nm.cancel(kind,41);
        }
    }
    @Override public void onNewToken(String token){
        prefs(this).edit().putBoolean("refresh",true).apply();
    }
    @Override public void onMessageReceived(RemoteMessage message){
        String user=prefs(this).getString("user","");
        if(user.isEmpty() || !user.equals(message.getData().get("uid")))return;
        String kind=message.getData().get("kind");
        if(kind==null)return;
        String label,body;
        switch(kind) {
            case "low": label="Low inventory";body="Stock fell below a minimum.";break;
            case "chat": label="Messages";body="You have a new HQ message.";break;
            case "assignment": label="Work board";body="You have a new assignment.";break;
            case "tool": label="Tool returns";body="A tool is due back.";break;
            default:return;
        }
        NotificationManager nm=getSystemService(NotificationManager.class);
        if(!nm.areNotificationsEnabled() || (Build.VERSION.SDK_INT>=33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0))return;
        String channel="hq_"+kind;
        nm.createNotificationChannel(new NotificationChannel(channel,label,NotificationManager.IMPORTANCE_DEFAULT));
        Intent open=new Intent(this,Main.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap=PendingIntent.getActivity(this,41,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        nm.notify(kind,41,new Notification.Builder(this,channel).setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("1st Rate HQ · "+label).setContentText(body).setContentIntent(tap)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build());
    }
}
