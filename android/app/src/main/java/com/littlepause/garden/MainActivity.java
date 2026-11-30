package com.littlepause.garden;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView web;
    private GuardStore guard;
    private static final String ORIGIN="https://littlepause.local/";
    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        guard=new GuardStore(this);
        web=new WebView(this); web.setBackgroundColor(Color.rgb(255,244,235));
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Bridge(),"LittlePauseAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
                return !request.getUrl().toString().startsWith(ORIGIN);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) {
                Uri uri=request.getUrl();
                if(!"https".equals(uri.getScheme())||!"littlepause.local".equals(uri.getHost()))return empty();
                String path=uri.getPath();
                if(path==null||path.equals("/"))path="/index.html";
                // Serve only the packaged app. No external scripts, frames, or network resources.
                if(!path.matches("/(index\\.html|app\\.js|style\\.css|icon\\.svg)"))return empty();
                String mime=path.endsWith(".html")?"text/html":path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":"image/svg+xml";
                try{return new WebResourceResponse(mime,"UTF-8",getAssets().open("site"+path));}
                catch(IOException e){return empty();}
            }
            private WebResourceResponse empty() {return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));}
        });
        setContentView(web); web.loadUrl(ORIGIN+"index.html");
    }
    @Override protected void onResume() {
        super.onResume();
        if(web!=null)web.evaluateJavascript("if(typeof document!=='undefined')document.dispatchEvent(new Event('visibilitychange'));",null);
    }
    @Override protected void onDestroy() {if(web!=null){web.removeJavascriptInterface("LittlePauseAndroid");web.destroy();}super.onDestroy();}
    @SuppressWarnings("deprecation") @Override public void onBackPressed() {
        if(web.canGoBack())web.goBack();else super.onBackPressed();
    }
    final class Bridge {
        @JavascriptInterface public String getGuardState(){return guard.state();}
        @JavascriptInterface public String getApps() {
            JSONArray out=new JSONArray();
            for(ResolveInfo app:guard.apps()) {JSONObject item=new JSONObject();try{item.put("packageName",app.activityInfo.packageName);item.put("label",app.loadLabel(getPackageManager()).toString());out.put(item);}catch(Exception ignored){}}
            return out.toString();
        }
        @JavascriptInterface public void setGuardConfig(boolean all,String json) {
            Set<String> eligible=new HashSet<>(),selected=new HashSet<>();for(ResolveInfo app:guard.apps())eligible.add(app.activityInfo.packageName);
            try {JSONArray entries=new JSONArray(json);for(int i=0;i<entries.length();i++){String pkg=entries.optString(i);if(eligible.contains(pkg))selected.add(pkg);}}catch(Exception ignored){return;}
            guard.prefs.edit().putBoolean("all",all).putStringSet("selected",selected).apply();FocusGuardService.refresh();
        }
        @JavascriptInterface public void setFocusSession(String id,long deadline) {
            if(deadline<0||deadline>System.currentTimeMillis()+120L*60*1000)return;
            if(id.equals(guard.prefs.getString("endedSessionId","")))return;
            guard.prefs.edit().putString("sessionId",id).putLong("deadline",deadline).apply();FocusGuardService.refresh();
        }
        @JavascriptInterface public void clearEarlyEnd(){guard.prefs.edit().remove("endedSessionId").remove("endedAt").apply();}
        @JavascriptInterface public void openAccessibilitySettings() {
            runOnUiThread(()->new AlertDialog.Builder(MainActivity.this).setTitle("Enable app guard?")
                .setMessage("Little Pause will use app-opening events to place a focus screen over apps you block. It does not read screen contents, pause background processes, or send app activity anywhere. Phone, Contacts and essential system tools remain available. You can disable the service or end focus early at any time.\n\nIn Accessibility settings, choose Little Pause app guard and enable it.")
                .setNegativeButton("Not now",null).setPositiveButton("Open settings",(dialog,which)->startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))).show());
        }
    }
}
