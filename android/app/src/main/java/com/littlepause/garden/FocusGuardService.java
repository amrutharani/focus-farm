package com.littlepause.garden;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class FocusGuardService extends AccessibilityService {
    static volatile FocusGuardService connected;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private GuardStore guard;
    private WindowManager windows;
    private View overlay;
    private TextView countdown;
    private String foreground="";
    private final Runnable heartbeat=new Runnable(){@Override public void run(){if(guard.remaining()<=0){hide();return;}if(countdown!=null){long seconds=(guard.remaining()+999)/1000;countdown.setText(String.format(java.util.Locale.US,"%02d:%02d left in your little moment",seconds/60,seconds%60));}handler.postDelayed(this,1000);}};
    @Override protected void onServiceConnected(){guard=new GuardStore(this);windows=(WindowManager)getSystemService(WINDOW_SERVICE);connected=this;}
    @Override public void onAccessibilityEvent(AccessibilityEvent event) {
        if(guard==null||event.getEventType()!=AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED||event.getPackageName()==null)return;
        String pkg=event.getPackageName().toString();
        // Our overlay emits window events too; retain the app underneath it.
        if(overlay!=null&&pkg.equals(getPackageName()))return;
        foreground=pkg;enforce();
    }
    private void enforce(){if(guard!=null&&guard.shouldBlock(foreground))show();else hide();}
    static void refresh(){FocusGuardService service=connected;if(service!=null)service.handler.post(service::enforce);}
    private int dp(int value){return (int)(getResources().getDisplayMetrics().density*value);}
    private TextView text(String value,int size){TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(Color.rgb(89,60,52));t.setGravity(Gravity.CENTER);t.setPadding(0,dp(10),0,dp(10));return t;}
    private void show(){
        if(overlay!=null)return;
        LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);card.setGravity(Gravity.CENTER);card.setPadding(dp(28),dp(30),dp(28),dp(30));card.setBackgroundColor(Color.rgb(255,244,235));
        card.addView(text("=^･ω･^=",42));card.addView(text("This can wait a little.",27));card.addView(text("Your cats are keeping your place.\nCome back to your focus garden.",16));
        countdown=text("",16);card.addView(countdown);
        Button garden=new Button(this);garden.setText("Back to my garden");garden.setOnClickListener(v->{Intent open=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);try{startActivity(open);hide();}catch(Exception e){performGlobalAction(GLOBAL_ACTION_HOME);hide();}});card.addView(garden);
        Button home=new Button(this);home.setText("Go home · Phone & Contacts are available");home.setOnClickListener(v->{performGlobalAction(GLOBAL_ACTION_HOME);hide();});card.addView(home);
        Button end=new Button(this);end.setText("End focus early");end.setOnClickListener(v->{guard.earlyEnd();hide();});card.addView(end);
        WindowManager.LayoutParams params=new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT,WindowManager.LayoutParams.MATCH_PARENT,WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,PixelFormat.TRANSLUCENT);
        params.gravity=Gravity.CENTER;
        try{windows.addView(card,params);overlay=card;handler.post(heartbeat);}catch(RuntimeException ignored){overlay=null;countdown=null;}
    }
    private void hide(){handler.removeCallbacks(heartbeat);if(overlay!=null){try{windows.removeView(overlay);}catch(RuntimeException ignored){}overlay=null;countdown=null;}}
    @Override public void onInterrupt(){hide();}
    @Override public boolean onUnbind(Intent intent){hide();connected=null;return super.onUnbind(intent);}
    @Override public void onDestroy(){hide();if(connected==this)connected=null;super.onDestroy();}
}
