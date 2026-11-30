package com.littlepause.garden;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.provider.Settings;
import android.telecom.TelecomManager;
import android.view.inputmethod.InputMethodManager;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

final class GuardStore {
    private final Context context;
    final SharedPreferences prefs;
    GuardStore(Context context) { this.context=context; prefs=context.getSharedPreferences("guard",Context.MODE_PRIVATE); }
    Set<String> protectedPackages() {
        Set<String> safe=new HashSet<>();
        safe.add(context.getPackageName());
        safe.add("android"); safe.add("com.android.systemui");
        safe.add("com.android.settings"); safe.add("com.android.permissioncontroller");
        safe.add("com.google.android.permissioncontroller"); safe.add("com.android.packageinstaller");
        safe.add("com.google.android.packageinstaller"); safe.add("com.android.server.telecom");
        safe.add("com.android.phone"); safe.add("com.android.incallui"); safe.add("com.samsung.android.incallui");
        safe.add("com.google.android.dialer"); safe.add("com.android.dialer");
        safe.add("com.android.contacts"); safe.add("com.google.android.contacts");
        safe.add("com.samsung.android.contacts"); safe.add("com.samsung.android.dialer");
        List<Intent> intents=new ArrayList<>();
        intents.add(new Intent(Intent.ACTION_DIAL,Uri.parse("tel:")));
        intents.add(new Intent(Intent.ACTION_VIEW).setType("vnd.android.cursor.dir/contact"));
        intents.add(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_CONTACTS));
        intents.add(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME));
        intents.add(new Intent(Settings.ACTION_SETTINGS));
        for (Intent intent:intents) for(ResolveInfo app:context.getPackageManager().queryIntentActivities(intent,0)) safe.add(app.activityInfo.packageName);
        TelecomManager telecom=(TelecomManager)context.getSystemService(Context.TELECOM_SERVICE);
        if(telecom!=null && telecom.getDefaultDialerPackage()!=null) safe.add(telecom.getDefaultDialerPackage());
        InputMethodManager input=(InputMethodManager)context.getSystemService(Context.INPUT_METHOD_SERVICE);
        if(input!=null) input.getEnabledInputMethodList().forEach(method->safe.add(method.getPackageName()));
        return safe;
    }
    List<ResolveInfo> apps() {
        Set<String> safe=protectedPackages(), seen=new HashSet<>();
        List<ResolveInfo> apps=new ArrayList<>();
        Intent launcher=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        for(ResolveInfo app:context.getPackageManager().queryIntentActivities(launcher,0)) {
            String pkg=app.activityInfo.packageName;
            if(!safe.contains(pkg)&&seen.add(pkg)) apps.add(app);
        }
        apps.sort((a,b)->a.loadLabel(context.getPackageManager()).toString().compareToIgnoreCase(b.loadLabel(context.getPackageManager()).toString()));
        return apps;
    }
    boolean shouldBlock(String pkg) {
        if(remaining()<=0 || protectedPackages().contains(pkg)) return false;
        if(!prefs.getBoolean("all",true)) return prefs.getStringSet("selected",new HashSet<>()).contains(pkg);
        for(ResolveInfo app:apps()) if(app.activityInfo.packageName.equals(pkg)) return true;
        return false;
    }
    long remaining() {return Math.max(0,prefs.getLong("deadline",0)-System.currentTimeMillis());}
    String state() {
        JSONObject state=new JSONObject();
        try {state.put("enabled",FocusGuardService.connected!=null);state.put("allApps",prefs.getBoolean("all",true));state.put("selected",new JSONArray(prefs.getStringSet("selected",new HashSet<>())));state.put("endedSessionId",prefs.getString("endedSessionId",""));state.put("endedAt",prefs.getLong("endedAt",0));} catch(Exception ignored) {}
        return state.toString();
    }
    void earlyEnd() {prefs.edit().putString("endedSessionId",prefs.getString("sessionId","")).putLong("deadline",0).putLong("endedAt",System.currentTimeMillis()).apply();}
}
