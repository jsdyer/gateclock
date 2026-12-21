"""Check offline first render, calculator and the Worker contract."""
from functools import partial
from browser_canada import check_canada
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from datetime import datetime,timedelta,timezone
import os
import shutil
import tempfile
import threading
from urllib.parse import parse_qs,urlparse
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def check(page,base,width):
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(8000)
    now=datetime(2026,12,31,22,tzinfo=timezone.utc)
    page.clock.set_fixed_time(now)
    seen=[]
    def handler(route):
        u=urlparse(route.request.url)
        if u.hostname=="127.0.0.1":return route.continue_()
        if u.hostname!="coolcode-mobility-api.jeffdyer.workers.dev":return route.abort()
        seen.append((u.path,u.query))
        data=dict(fetchedAt=now.isoformat(),results=[])
        code=200
        if u.path=='/airports':
            code=503
            data=dict(error=dict(code='missing'))
        if u.path=='/departures':
            data['truncated']=True
            data['results']=[
              dict(flight='PA1',departure='2026-12-31T21:55:00Z',status='Scheduled'),
              dict(flight='AY808',departure='2026-12-31T22:20:00Z',status='Deleted'),
              dict(flight='DP1',departure='2026-12-31T22:25:00Z',status='Departed'),
              dict(flight='XY123',departure='2026-12-31T23:05:00Z',
                destination='Oslo',terminal='T5',gate='B2',status='<script>bad</script>')]
        if u.path=='/wait':
            data['results']=[
              dict(name='Security Terminal 4 FastTrack',terminal='T4',fastTrack=True,minutes=10,overflow=False,asOf=now.isoformat()),
              dict(name='B',minutes=99,overflow=False,asOf=(now-timedelta(minutes=20)).isoformat()),
              dict(name='C',minutes=99,overflow=True,asOf=now.isoformat())]
        if u.path=='/schiphol':
            flight=parse_qs(u.query)['flight'][0]
            if flight=='XX1':
                data['results']=[dict(flight='XX001',scheduled='2026-12-31T22:20:00Z',
                  arrival=False,route=['EDI'],states=['DEL','GCH'],gate='B8',updated='2026-12-31T21:52:00Z',
                  expected='2026-12-31T23:10:00Z',closes='2026-12-31T22:55:00Z')]
            elif flight=='XX2':
                data['results']=[dict(flight='XX002',scheduled='2026-12-31T22:15:00Z',
                  arrival=True,route=['EDI'],states=['AIR'],belt='2026-12-31T22:40:00Z',
                  expected='2026-12-31T22:18:00Z')]
            elif flight=='XX3':
                code=403
                data=dict(error=dict(code='rejected'))
            elif flight=='XX4':
                data['results']=[dict(flight='XX004',scheduled='2026-12-31T22:15:00Z',
                  arrival=True,route=['EDI'],states=['DIV'])]
                data['fetchedAt']=(now-timedelta(minutes=10)).isoformat()
        elif len(seen)>3:
            code=403
            data=dict(error=dict(code='rejected'))
        route.fulfill(status=code,json=data,headers={'Access-Control-Allow-Origin':'*'})
    page.route('**/*',handler)
    page.goto(base)
    expect(page.locator('#gate')).to_have_text('09:25')
    expect(page.locator('#result')).to_contain_text('35 min early')
    expect(page.locator('#journey')).to_have_text('70 min to gate')
    expect(page.locator('#trial')).to_contain_text('40 min queue → gate at 09:40')
    page.click('[data-delay="30"]')
    expect(page.locator('#trial-result')).to_contain_text('5 min early · 10 min short of plan')
    assert page.input_value('#queue')=='25'
    page.click('[data-delay="15"]')
    assert not seen
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.screenshot(path=ROOT/'browser-checks'/f'{width}.png',full_page=True)
    page.click('[data-sample=night]')
    expect(page.locator('#gate')).to_have_text('00:10 +1d')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    expect(page.locator('#trial')).to_contain_text('00:25 +1d')
    page.fill('#queue','75')
    expect(page.locator('#result')).to_contain_text('35 min late')
    page.uncheck('#next')
    expect(page.locator('#error')).to_contain_text('next day')
    expect(page.locator('#figures')).to_be_hidden()
    expect(page.locator('#stress')).to_be_hidden()
    page.click('[data-sample=short]')
    page.fill('#queue','')
    expect(page.locator('#error')).to_contain_text('whole number')
    page.fill('#queue','1')
    expect(page.locator('#mode')).to_have_text('Your scenario')
    date=page.input_value('#day')
    page.click('#lookup')
    expect(page.locator('#airportStatus')).to_contain_text('missing')
    expect(page.locator('#queues')).to_contain_text('10 min')
    expect(page.locator('#queues')).not_to_contain_text('99 min')
    expect(page.locator('#queues')).to_contain_text('overflow')
    expect(page.locator('#queues')).to_contain_text('No recent reading')
    assert sorted(seen)==[('/airports','airport=ARN'),('/departures','airport=ARN&date='+date),('/wait','airport=ARN')]
    expect(page.locator('#queues b').first).to_have_text('Security Terminal 4 FastTrack')
    expect(page.locator('#flightStatus')).to_contain_text('Partial list')
    expect(page.locator('#flight')).to_contain_text('XY123')
    expect(page.locator('#flight')).to_contain_text('Terminal 5')
    for term,desc in [('PA1','time has passed'),('AY808','Deleted'),('DP1','Departed')]:
        page.fill('#term',term)
        expect(page.locator('#flight')).to_contain_text(desc)
        expect(page.locator('#target')).to_be_hidden()
    page.fill('#term','xy 123')
    expect(page.locator('#flight')).to_contain_text('<script>bad</script>')
    page.fill('#before','15')
    expect(page.locator('#computed')).to_contain_text('2026-12-31 23:50')
    page.fill('#before','66')
    expect(page.locator('#computed')).to_contain_text('has passed')
    page.clock.set_fixed_time(now+timedelta(minutes=70))
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect(page.locator('#target')).to_be_hidden()
    expect(page.locator('#computed')).to_be_empty()
    assert page.input_value('#queue')=='1'
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.click('#lookup')
    expect(page.locator('#flightStatus')).to_contain_text('rejected')
    expect(page.locator('#find')).to_be_hidden()
    expect(page.locator('#queues')).to_be_empty()
    page.clock.set_fixed_time(now)
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    page.select_option('#amsDay','2026-12-31')
    page.fill('#amsFlight','booking')
    page.click('#amsCheck')
    expect(page.locator('#amsStatus')).to_contain_text('airline code')
    assert len(seen)==6
    page.fill('#amsFlight',' xx 1')
    page.press('#amsFlight','Enter')
    expect(page.locator('#amsResults')).to_contain_text('Gate changed')
    expect(page.locator('#amsResults')).to_contain_text('Flight record updated 2026-12-31 22:52 GMT+1')
    expect(page.locator('#amsResults')).to_contain_text('2027-01-01 00:10 GMT+1')
    assert seen[-1]==('/schiphol','flight=XX1&date=2026-12-31')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert page.input_value('#queue')=='1'
    page.locator('#schiphol').screenshot(path=ROOT/'browser-checks'/f'ams-{width}.png')
    page.emulate_media(media='print')
    expect(page.locator('#schiphol')).to_be_hidden()
    page.emulate_media(media='screen')
    page.fill('#amsFlight','XX2')
    expect(page.locator('#amsResults')).to_be_empty()
    page.click('#amsCheck')
    expect(page.locator('#amsResults')).to_contain_text('First bags expected')
    expect(page.locator('#amsResults')).to_contain_text('Expected landing')
    expect(page.locator('#amsResults')).not_to_contain_text('Gate closing')
    page.clock.set_fixed_time(now+timedelta(minutes=6))
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect(page.locator('#amsResults')).to_be_empty()
    expect(page.locator('#amsStatus')).to_contain_text('expired')
    page.clock.set_fixed_time(now)
    for number,expected in [('XX3','rejected'),('XX4','expired'),('XX5','No match')]:
        page.fill('#amsFlight',number)
        page.click('#amsCheck')
        expect(page.locator('#amsStatus')).to_contain_text(expected)
        expect(page.locator('#amsResults')).to_be_empty()
    assert len(seen)==11
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    check_canada(page,base,width)
    assert not errors,errors

def main():
    (ROOT/'browser-checks').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
        shutil.copytree(ROOT/'dist',Path(tmp)/'tool')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=tmp))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
            for width in (320,360,820,1280):
                page=browser.new_page(viewport=dict(width=width,height=950))
                check(page,'http://127.0.0.1:'+str(server.server_port)+'/tool/',width)
                print('Passed browser tests',width)
                page.close()
            browser.close()
        finally:
            server.shutdown()

if __name__=='__main__':main()
