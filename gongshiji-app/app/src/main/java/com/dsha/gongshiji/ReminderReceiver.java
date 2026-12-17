package com.dsha.gongshiji;

import android.app.*;
import android.content.*;
import android.os.Build;
import org.json.JSONObject;
import java.util.*;

public final class ReminderReceiver extends BroadcastReceiver {
    private static final String CHANNEL="work_reminders";
    private static final String ALARM="com.deepseekharness.gongshiji.REMIND";
    private static final int REAL=110, TEST=111;
    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("work_notifications",Context.MODE_PRIVATE);
    }
    static boolean allowed(Context c) {
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT>=26) {
            NotificationChannel channel=nm.getNotificationChannel(CHANNEL);
            if (channel==null) nm.createNotificationChannel(new NotificationChannel(
                CHANNEL,"工时提醒",NotificationManager.IMPORTANCE_DEFAULT));
            else if (channel.getImportance()==NotificationManager.IMPORTANCE_NONE) return false;
        }
        return nm.areNotificationsEnabled();
    }
    static boolean post(Context c,String text,boolean test) {
        if (!allowed(c)) return false;
        Intent open=new Intent(c,MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap=PendingIntent.getActivity(c,REAL,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b=Build.VERSION.SDK_INT>=26 ? new Notification.Builder(c,CHANNEL) : new Notification.Builder(c);
        b.setContentTitle(test ? "工时提醒 · 测试" : "工时提醒").setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text))
            .setSmallIcon(R.drawable.ic_remind).setColor(0xff306dea)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(tap).setAutoCancel(true);
        if (Build.VERSION.SDK_INT<26) b.setDefaults(Notification.DEFAULT_ALL);
        if (test && Build.VERSION.SDK_INT>=26) b.setTimeoutAfter(60000L);
        try {
            c.getSystemService(NotificationManager.class).notify(test ? TEST : REAL,b.build());
            return true;
        } catch (RuntimeException ex) { return false; }
    }
    private static ReminderPlan parse(JSONObject o) throws Exception {
        Map<String,Integer> marks=new HashMap<>();
        JSONObject flags=o.getJSONObject("flags");
        Iterator<String> keys=flags.keys();
        while (keys.hasNext()) {
            String key=keys.next();
            marks.put(key,flags.getInt(key));
        }
        return new ReminderPlan(o.getString("freq"),o.getString("time"),o.optString("from",""),
            o.getInt("cycleStartDay"),o.getBoolean("skipRest"),o.getBoolean("skipDone"),marks);
    }
    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c,REAL,new Intent(c,ReminderReceiver.class).setAction(ALARM),
            PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static synchronized boolean update(Context c,String rule) {
        try {
            SharedPreferences p=prefs(c);
            if (rule!=null) {
                JSONObject o=new JSONObject(rule);
                if (!o.getBoolean("enabled")) {
                    c.getSystemService(AlarmManager.class).cancel(alarm(c));
                    c.getSystemService(NotificationManager.class).cancel(REAL);
                    if (p.contains("rule")) c.getSystemService(NotificationManager.class).cancel(TEST);
                    return p.edit().remove("rule").remove("due").commit();
                }
                parse(o);
                if (!rule.equals(p.getString("rule","")) && !p.edit().putString("rule",rule).commit()) return false;
            }
            return dispatch(c,false);
        } catch (Exception ex) { return false; }
    }
    private static synchronized boolean dispatch(Context c,boolean fired) throws Exception {
        SharedPreferences p=prefs(c);
        String json=p.getString("rule",null);
        if (json==null) return true;
        ReminderPlan plan=parse(new JSONObject(json));
        long now=System.currentTimeMillis(), due=p.getLong("due",0);
        String last=p.getString("last","");
        Calendar today=ReminderPlan.local(now);
        // 未到点的旧广播只重新排期。省电延迟跨午夜时仍按原日期核对。
        String clock=String.format(Locale.US,"%02d:%02d",today.get(Calendar.HOUR_OF_DAY),today.get(Calendar.MINUTE));
        Calendar scheduled=null;
        if (fired && due>0 && due<=now && now-due<12*3600000L) scheduled=ReminderPlan.local(due);
        else if (clock.compareTo(plan.time)>=0) scheduled=today;
        if (scheduled!=null && plan.isEnd(scheduled) && !plan.id(scheduled).equals(last)
                && ReminderPlan.date(scheduled).compareTo(plan.from)>=0) {
            int n=plan.missing(scheduled);
            String scope=plan.freq.equals("day") ? "当天" : plan.freq.equals("week") ? "本周" : "本工资周期";
            String msg=n==0 ? scope+"工时已记完，点此核对。" :
                plan.freq.equals("day") ? "还有工时未记，点此补记。" : scope+"还有 "+n+" 天未记工时。";
            if (n>=0 && post(c,msg,false)) last=plan.id(scheduled);
        }
        long next=plan.next(now,last);
        if (next<=now) next=plan.next(now+60000L,last);
        if (!p.edit().putString("last",last).putLong("due",next).commit()) return false;
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,alarm(c));
        return true;
    }
    @Override public void onReceive(Context c,Intent intent) {
        try { dispatch(c,ALARM.equals(intent.getAction())); }
        catch (Exception ex) { android.util.Log.w("WorkReminder","无法更新工时提醒",ex); }
    }
}
