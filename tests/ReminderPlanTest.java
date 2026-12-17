package com.dsha.gongshiji;
import java.util.*;
import java.time.*;
public class ReminderPlanTest {
    static int tests;
    static long ms(String s) { return LocalDateTime.parse(s).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(); }
    static void eq(Object actual,Object expected) {
        if (!actual.equals(expected)) throw new AssertionError(actual+" != "+expected);
        tests++;
    }
    static void next(ReminderPlan p,String at,String last,String expected) {
        eq(p.next(ms(at),last),ms(expected));
    }
    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Shanghai"));
        Map<String,Integer> dates=new HashMap<>();
        ReminderPlan daily=new ReminderPlan("day","20:00","",1,true,true,dates);
        ReminderPlan weekly=new ReminderPlan("week","20:00","",1,true,true,dates);
        ReminderPlan monthly=new ReminderPlan("month","20:00","",1,false,true,dates);
        ReminderPlan offset=new ReminderPlan("month","20:00","",16,false,true,dates);
        next(daily,"2026-12-17T19:00","","2026-12-17T20:00");
        next(daily,"2026-12-17T19:00","2026-12-17|day|20:00","2026-12-18T20:00");
        next(daily,"2026-12-18T20:01","","2026-12-21T20:00");
        next(weekly,"2026-12-17T19:00","","2026-12-20T20:00");
        next(weekly,"2026-12-20T20:01","","2026-12-27T20:00");
        next(monthly,"2028-02-01T19:00","","2028-02-29T20:00");
        next(monthly,"2027-02-01T19:00","","2027-02-28T20:00");
        next(offset,"2026-12-15T20:01","","2027-01-15T20:00");
        eq(offset.missing(ReminderPlan.local(ms("2027-01-15T20:00"))),31);
        eq(offset.missing(ReminderPlan.local(ms("2028-03-15T20:00"))),29);
        dates.put("2026-12-17",3);
        dates.put("2026-12-18",0);
        dates.put("2026-12-19",1);
        next(daily,"2026-12-17T18:00","","2026-12-19T20:00");
        Calendar sun=ReminderPlan.local(ms("2026-12-20T20:00"));
        eq(weekly.missing(sun),4);
        for (int i=14;i<=19;i++) dates.put("2026-12-"+i,3);
        eq(weekly.missing(sun),-1);
        next(weekly,"2026-12-17T19:00","","2026-12-27T20:00");
        eq(new ReminderPlan("week","20:00","",1,true,false,dates).missing(sun),0);
        dates.clear();
        next(new ReminderPlan("day","00:00","2027-01-01",1,false,true,dates),
             "2026-12-31T23:59","","2027-01-01T00:00");
        for(int sd=1;sd<=28;sd++) {
            ReminderPlan p=new ReminderPlan("month","20:00","",sd,false,true,dates);
            for (int i=0;i<48;i++) {
                LocalDate first=LocalDate.of(2026,1,sd).plusMonths(i);
                LocalDate end=first.plusMonths(1).minusDays(1);
                next(p,first+"T00:00","",end+"T20:00");
                eq(p.missing(ReminderPlan.local(ms(end+"T20:00"))),first.lengthOfMonth());
            }
        }
        TimeZone.setDefault(TimeZone.getTimeZone("America/New_York"));
        next(weekly,"2027-03-13T21:30","","2027-03-14T20:00");
        next(weekly,"2027-11-06T21:30","","2027-11-07T20:00");
        System.out.println("ReminderPlan PASS "+tests);
    }
}
