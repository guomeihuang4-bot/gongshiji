import os
from playwright.sync_api import sync_playwright
from pathlib import Path
import zipfile,tempfile,shutil
root=Path(__file__).resolve().parents[1]
html=(root/'gongshiji-app/app/src/main/assets/index.html').read_bytes()
keyboard=(root/'keypad.js').read_bytes()
apk=root/'build/工时记-1.1.apk'
if apk.exists():
 with zipfile.ZipFile(apk) as z:
  assert z.read('assets/index.html')==html
  html=z.read('assets/index.html')
assert html.count(keyboard)==1
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium'),args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':390,'height':840},is_mobile=True,has_touch=True,timezone_id='Asia/Shanghai')
 page.set_default_timeout(3500)
 errors=[]
 page.on('pageerror',lambda e: (print('error:',e.stack),errors.append(str(e))))
 page.add_init_script("""try { localStorage.setItem('gongshi_about_seen','1') } catch(e) {}
 if(window===top && location.search.includes('native')) {
 window.calls=[];window.granted=false;
 window.AndroidBridge={
 kvGet:k=>localStorage.getItem('mock'+k),kvSet:(k,v)=>{localStorage.setItem('mock'+k,v);return true},
 saveFile:(n,t)=>window.output={n,t},sourcePreview:()=>window.preview,exportSource:()=>calls.push('export'),notificationsAllowed:()=>granted,
 openNotificationSettings:()=>calls.push('settings'),requestNotifications:()=>calls.push('permission'),
 testNotification:t=>calls.push('test '+t),setReminderRule:r=>{window.payload=JSON.parse(r);calls.push('rule');return true}
 }}""")
 file=Path(tmp)/'sample.html'
 file.write_bytes(html)
 ev=page.evaluate
 click=page.click
 page.goto(file.as_uri()+'?native')
 assert ev("__app.version==='1.1' && GongKeypad.analyze('shangban').cands.some(x=>x.t==='上班') && GongKeypad.analyzeT9('74264226').cands.length>0")
 click('[data-nav=settings]')
 click('#reminderBtn')
 assert page.inner_text('#reminderEnabledText')=='开启系统通知'
 click('#notificationSettings')
 click('[data-remind-switch=enabled]')
 click('[data-remind-freq=month]')
 click('[data-remind-switch=skipRest]')
 page.fill('#reminderTime','21:25')
 click('#reminderTest')
 click('[data-action=reminder-save]')
 print(ev('calls'))
 assert ev("calls.includes('settings') && calls.includes('permission') && calls.some(a=>a.startsWith('test '))")
 assert ev("payload.enabled && payload.freq==='month' && payload.time==='21:25' && payload.skipRest")
 ev("granted=true;refreshWorkNotifications();state.cycleStartDay=16;curRecords()['2026-12-15']={shift:'白班',otHours:0,regularHours:8,note:'私密备注'};persist(true)")
 assert ev("payload.cycleStartDay===16 && payload.flags['2026-12-15']===3 && payload.flags['2027-01-31']===1 && payload.flags['2027-02-05']===0 && !JSON.stringify(payload).includes('私密')")
 assert ev("ymd(reminderEnd('month',parseD('2026-12-16')))==='2027-01-15'")
 page.reload()
 assert ev('payload.enabled && payload.cycleStartDay===16')
 click('[data-nav=settings]')
 click('#reminderBtn')
 assert '每月15日' in page.inner_text('#reminderRule')
 click('[data-remind-switch=enabled]')
 click('[data-action=reminder-save]')
 assert ev('payload.enabled===false')
 page.wait_for_timeout(500)
 page.evaluate('s=>window.preview=s',html.decode()[:420])
 ev('openAbout()')
 assert ev("document.querySelector('#aboutDialog pre:last-of-type')!==null && [...document.querySelectorAll('#aboutDialog pre')].some(n=>n.textContent===preview+'…')")
 click('#aboutDialog summary')
 click('[data-action=copy-html]')
 assert ev("calls.includes('export')")
 ev("document.querySelector('#aboutDialog').close();openExpenseBook()")
 f=page.frame_locator('#expenseFrame')
 f.locator('#add').click()
 f.locator('#amount').click()
 page.wait_for_timeout(400)
 assert ev('expenseFrame.contentWindow.GongKeypad.isOpen()')
 ev("for(const k of '12.345')expenseFrame.contentWindow.GongKeypad.press(k)")
 assert f.locator('#amount').input_value()=='12.34'
 ev("expenseFrame.contentDocument.getElementById('editForm').requestSubmit()")
 page.wait_for_timeout(500)
 f.locator('#moreBtn').click()
 f.locator('[data-opt="2"]').click()
 assert ev("output.n.endsWith('.json') && JSON.parse(output.t).records[0].cents===1234")
 print('Android bridge mock, export, cycle, storage and expenses PASS')
 page.goto(file.as_uri())
 ev('openReminder()')
 assert page.inner_text('#reminderEnabledText')=='开启页面内提醒'
 click('#reminderTest')
 assert page.is_visible('#reminderAlert')
 print('web fallback PASS')
 file.write_text('<!doctype html><meta charset=utf-8><body><input data-num="dec" id="n"><input data-text="1" id="s"><script>'+keyboard.decode()+'</script></body>')
 page.goto(file.as_uri()+'?standalone')
 ev("GongKeypad.open(n);GongKeypad.press('2');GongKeypad.press('done');GongKeypad.open(s);for(const k of 'shangban')GongKeypad.press(k)")
 assert ev("n.value==='2' && GongKeypad.state().cands.some(c=>c.t==='上班')")
 page.wait_for_timeout(600)
 assert not errors,errors
 print('standalone keypad PASS')
 browser.close()
