import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
import pytest
from playwright.sync_api import expect

@pytest.fixture(scope='module')
def server(tmp_path_factory):
    db=tmp_path_factory.mktemp('browser')/'browser.db'
    env={**os.environ,'DATABASE_URL':'sqlite:///'+str(db),'JWT_SECRET':'browser-test-secret-at-least-32-characters','RUN_MIGRATIONS':'1','ADMIN_EMAIL':'browser-admin@example.com','ADMIN_PASSWORD':'browser-admin-password','OPENAI_API_KEY':''}
    root=Path(__file__).resolve().parents[1]
    proc=subprocess.Popen([sys.executable,'-m','uvicorn','main:app','--host','127.0.0.1','--port','8765'],cwd=root,env=env)
    try:
        for _ in range(100):
            if proc.poll() is not None: raise RuntimeError('Server exited')
            try:
                with urllib.request.urlopen('http://127.0.0.1:8765/health',timeout=1): break
            except OSError: time.sleep(.1)
        else: raise RuntimeError('Server did not start')
        yield 'http://127.0.0.1:8765'
    finally:
        proc.terminate()
        try: proc.wait(timeout=5)
        except subprocess.TimeoutExpired: proc.kill(); proc.wait()

def sign_in(page,server,email,password,register=False):
    page.goto(server)
    if register: page.get_by_role('button',name='Create new account',exact=True).click()
    page.get_by_label('Email',exact=True).fill(email)
    page.get_by_label('Password',exact=True).fill(password)
    page.get_by_role('button',name='Create account' if register else 'Sign in',exact=True).click()
    expect(page.get_by_role('heading',name='Overview',exact=True)).to_be_visible(timeout=15000)

def test_customer_admin_widget(browser,server):
    customer=browser.new_page(viewport={'width':390,'height':844})
    admin=browser.new_page()
    try:
        sign_in(customer,server,'browser-customer@example.com','browser-customer-password',True)
        customer.get_by_role('button',name='Start a conversation',exact=True).click()
        customer.get_by_label('Ask support').fill('refund policy')
        customer.get_by_role('button',name='Send message').click()
        expect(customer.get_by_text('For this demo store, contact support',exact=False)).to_be_visible(timeout=15000)
        expect(customer.get_by_label('Ask support')).to_be_enabled()
        customer.get_by_label('Ask support').fill('astronomy question')
        customer.get_by_role('button',name='Contact agent').click()
        customer.get_by_role('button',name='Support tickets').click()
        expect(customer.get_by_role('heading',name='astronomy question',exact=False)).to_be_visible()
        sign_in(admin,server,'browser-admin@example.com','browser-admin-password')
        admin.get_by_role('button',name='Support tickets').click()
        admin.get_by_label('Agent reply').fill('Agent resolved the issue.')
        admin.get_by_role('button',name='Resolve ticket').click()
        customer.bring_to_front()
        expect(customer.get_by_text('Agent resolved the issue.',exact=True)).to_be_visible(timeout=25000)
        admin.bring_to_front()
        admin.get_by_role('button',name='Knowledge base').click()
        admin.get_by_label('Question',exact=True).fill('Where is the showroom?')
        admin.get_by_label('Answer',exact=True).fill('Visit Main Street.')
        admin.get_by_label('Publish to website chatbot').check()
        admin.get_by_role('button',name='Add FAQ').click()
        expect(admin.get_by_text('Visit Main Street.',exact=True)).to_be_visible()
        widget=browser.new_page()
        try:
            widget.goto(server+'/widget/demo')
            widget.get_by_label('Your question').fill('showroom')
            widget.get_by_role('button',name='Send').click()
            expect(widget.get_by_text('Visit Main Street.',exact=True)).to_be_visible()
        finally: widget.close()
        assert customer.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    finally:
        customer.close(); admin.close()


def test_login_error_visible(browser,server):
    page=browser.new_page(viewport={'width':390,'height':844})
    try:
        page.goto(server)
        page.get_by_label('Email',exact=True).fill('missing@example.com')
        page.get_by_label('Password',exact=True).fill('incorrect-password')
        page.get_by_role('button',name='Sign in',exact=True).click()
        expect(page.get_by_role('alert')).to_have_text('Invalid credentials',timeout=15000)
        page.get_by_role('button',name='Create new account').click()
        page.get_by_label('Password',exact=True).fill('new-password-123')
        page.get_by_role('button',name='Create account',exact=True).click()
        expect(page.get_by_role('heading',name='Overview',exact=True)).to_be_visible(timeout=15000)
    finally: page.close()


def test_gmail_username_shortcut(browser,server):
    page=browser.new_page()
    try:
        page.goto(server)
        page.get_by_role('button',name='Create new account',exact=True).click()
        page.get_by_label('Email',exact=True).fill('supportflow.test.demo')
        page.get_by_label('Password',exact=True).fill('demo-password-123')
        page.get_by_role('button',name='Create account',exact=True).click()
        expect(page.get_by_role('heading',name='Overview',exact=True)).to_be_visible(timeout=15000)
        expect(page.get_by_text('supportflow.test.demo@gmail.com',exact=True)).to_be_visible()
        page.get_by_role('button',name='Sign out').click()
        page.get_by_label('Email',exact=True).fill('supportflow.test.demo')
        page.get_by_label('Password',exact=True).fill('demo-password-123')
        page.get_by_role('button',name='Sign in',exact=True).click()
        expect(page.get_by_role('heading',name='Overview',exact=True)).to_be_visible(timeout=15000)
    finally: page.close()
