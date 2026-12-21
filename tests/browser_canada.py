from datetime import datetime, timezone, timedelta
from pathlib import Path
from playwright.sync_api import expect

ROOT=Path(__file__).resolve().parents[1]


def check_canada(page, base, width):
    now=datetime(2026,12,21,22,35,tzinfo=timezone.utc)
    page.clock.set_fixed_time(now)
    page.goto(base)
    page.locator('.ca-link').click()
    assert page.url == base+'canada/'
    expect(page.locator('#workspace')).to_be_visible()
    outside=[]
    page.on('request', lambda request: outside.append(request.url))
    assert page.locator('#source').get_attribute('href').endswith('/halifax-stanfield-international-airport')
    assert page.locator('#weather').get_attribute('href')=='/flightweather/?airport=CYHZ#workspace'
    assert page.locator('#airport option').count()==page.locator('#sources li').count()
    assert page.input_value('#date')=='2026-12-22'
    assert page.locator('#now').inner_text()=='18:35'
    assert page.locator('#gate').inner_text()=='09:15 – 09:20'
    expect(page.locator('#verdict')).to_contain_text('5 min beyond')
    expect(page.locator('#extra')).to_contain_text('10 min short')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.screenshot(path=ROOT/'browser-checks'/f'canada-{width}.png',full_page=True)
    page.fill('#wait','Domestic/International\t10–15\u00a0min')
    expect(page.locator('#verdict')).to_contain_text('10 min beyond')
    page.click('#mark')
    expect(page.locator('#age')).to_contain_text('18:35 on 2026-12-21')
    for age,notice in [(2,'newer reading'),(15,'expired')]:
        page.clock.set_fixed_time(now+timedelta(minutes=age))
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        expect(page.locator('#age')).to_contain_text(notice)
    expect(page.locator('#estimate')).to_be_hidden()
    page.click('#clear')
    expect(page.locator('#estimate')).to_be_visible()
    page.select_option('#checkpoint','Transborder')
    assert page.input_value('#wait')==''
    expect(page.locator('#estimate')).to_be_hidden()
    page.fill('#wait','Not available')
    expect(page.locator('#error')).to_contain_text('No wait estimate')
    page.fill('#wait','30')
    expect(page.locator('#warning')).to_contain_text('preclearance')
    page.fill('#cutoff','100')
    expect(page.locator('#verdict')).to_contain_text('Bag deadline missed')
    page.locator('[data-code=YYZ]').click()
    assert page.input_value('#checkpoint')=='T1 - Transborder'
    page.locator('[data-delay="30"]').click()
    expect(page.locator('#extra')).to_contain_text('55 min in line')
    assert page.locator('#weather').get_attribute('href')=='/flightweather/?airport=CYYZ#workspace'
    assert page.locator('#traffic').get_attribute('href')=='/terminalpulse/results/toronto-pearson-passenger-traffic/'
    page.select_option('#airport','YUL')
    assert page.locator('#traffic').get_attribute('href')=='/terminalpulse/results/montreal-trudeau-passenger-traffic/'
    page.select_option('#airport','YOW')
    assert page.locator('#traffic').get_attribute('href')=='/terminalpulse/results/ottawa-airport-passenger-traffic/'
    page.select_option('#airport','YHM')
    assert page.locator('#traffic').get_attribute('href')=='/terminalpulse/results/screened-passenger-rankings/'
    expect(page.locator('#weather')).to_be_hidden()
    page.locator('[data-code=YVR]').click()
    assert page.locator('#zone').inner_text()=='UTC−07:00'
    assert page.locator('#gate').inner_text()=='23:45 −1d – 23:50 −1d'
    page.locator('.primary').click()
    assert page.evaluate("document.activeElement.id==='result'")
    page.emulate_media(media='print')
    expect(page.locator('#estimate')).to_be_visible()
    expect(page.locator('#quick')).to_be_hidden()
    page.emulate_media(media='screen')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not outside, outside
    page.goto(base+'canada/#YYZ')
    assert page.input_value('#airport')=='YYZ'
    assert page.input_value('#checkpoint')=='T1 - Transborder'
