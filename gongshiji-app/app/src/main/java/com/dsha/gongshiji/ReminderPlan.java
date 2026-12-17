package com.dsha.gongshiji;

import java.util.Calendar;
import java.util.GregorianCalendar;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;

/** 用本地日历逐日计算，避免把夏令时切换当天当成固定 24 小时。 */
final class ReminderPlan {
    final String freq, time, from;
    final int start;
    final boolean skipRest, skipDone;
    final Map<String,Integer> flags; // 1 = 需要出勤，2 = 已填，未标注的日期按周末判断

    ReminderPlan(String freq, String time, String from, int start,
                 boolean skipRest, boolean skipDone, Map<String,Integer> flags) {
        if (!(freq.equals("day") || freq.equals("week") || freq.equals("month"))
                || !time.matches("([01][0-9]|2[0-3]):[0-5][0-9]") || start<1 || start>28)
            throw new IllegalArgumentException("Invalid reminder rule");
        this.freq=freq;
        this.time=time;
        this.from=from;
        this.start=start;
        this.skipRest=skipRest;
        this.skipDone=skipDone;
        this.flags=flags;
    }

    static Calendar local(long ms) {
        Calendar c=new GregorianCalendar(TimeZone.getDefault(),Locale.US);
        c.setTimeInMillis(ms);
        return c;
    }
    static String date(Calendar c) {
        return String.format(Locale.US,"%04d-%02d-%02d",c.get(Calendar.YEAR),
            c.get(Calendar.MONTH)+1,c.get(Calendar.DAY_OF_MONTH));
    }
    String id(Calendar c) { return date(c)+"|"+freq+"|"+time; }
    boolean isEnd(Calendar c) {
        if (freq.equals("week")) return c.get(Calendar.DAY_OF_WEEK)==Calendar.SUNDAY;
        if (freq.equals("day")) return true;
        int end=start==1 ? c.getActualMaximum(Calendar.DAY_OF_MONTH) : start-1;
        return c.get(Calendar.DAY_OF_MONTH)==end;
    }
    // -1 表示此次无需提醒。
    int missing(Calendar end) {
        Calendar d=(Calendar)end.clone();
        int count=0, missing=0;
        for (int n=1;n<=31;n++) {
            Integer mark=flags.get(date(d));
            int dow=d.get(Calendar.DAY_OF_WEEK);
            boolean work=mark==null ? dow!=Calendar.SATURDAY && dow!=Calendar.SUNDAY : (mark&1)!=0;
            if (!skipRest || work) {
                count++;
                if (mark==null || (mark&2)==0) missing++;
            }
            if (freq.equals("day") || (freq.equals("week") ? n==7 : d.get(Calendar.DAY_OF_MONTH)==start)) break;
            d.add(Calendar.DATE,-1);
        }
        return count==0 || (skipDone && missing==0) ? -1 : missing;
    }
    long next(long now,String last) {
        Calendar d=local(now);
        int hour=Integer.parseInt(time.substring(0,2)), minute=Integer.parseInt(time.substring(3));
        d.set(Calendar.SECOND,0);
        d.set(Calendar.MILLISECOND,0);
        for (int i=0;i<370;i++,d.add(Calendar.DATE,1)) {
            d.set(Calendar.HOUR_OF_DAY,hour);
            d.set(Calendar.MINUTE,minute);
            long at=d.getTimeInMillis();
            if (at+60000L<=now || !isEnd(d) || date(d).compareTo(from)<0 || id(d).equals(last)) continue;
            if (missing(d)>=0) return at;
        }
        // 整年都预排了休息或已有记录时，保留一个未来检查点，由接收器重新核对。
        while (!isEnd(d)) d.add(Calendar.DATE,1);
        return d.getTimeInMillis();
    }
}
