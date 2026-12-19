import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MsalBroadcastService, MsalService } from '@azure/msal-angular';
import { AccountInfo, InteractionStatus } from '@azure/msal-browser';
import { MessagesRepository, SettingDraftRepository, WorkspaceService, workspaceStore } from '@conundrum/shared-domain';
import { of } from 'rxjs';
import { AppComponent } from './app.component';

const ada = { name: 'Ada Lovelace', username: 'ada@example.com', homeAccountId: 'ada-id' } as AccountInfo;

describe('AppComponent', () => {
  let accounts: AccountInfo[];
  let active: AccountInfo | null;
  let logoutRedirect: ReturnType<typeof vi.fn>;
  let openWorkspace: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    workspaceStore.reset();
    accounts = [];
    active = null;
    logoutRedirect = vi.fn(() => of(undefined));
    const auth = {
      handleRedirectObservable: () => of(null),
      logoutRedirect,
      instance: {
        getActiveAccount: () => active,
        getAllAccounts: () => accounts,
        setActiveAccount: (account: AccountInfo | null) => (active = account),
      },
    };

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MsalService, useValue: auth },
        { provide: MsalBroadcastService, useValue: { inProgress$: of(InteractionStatus.None) } },
      ],
    }).compileComponents();
    openWorkspace = vi.spyOn(TestBed.inject(WorkspaceService), 'open');
  });

  function render() {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    return fixture;
  }

  it(`should have as title 'Conundrum'`, () => {
    expect(render().componentInstance.title).toEqual('Conundrum');
  });

  it('should render a nav link for each remote', () => {
    const links = Array.from(render().nativeElement.querySelectorAll('nav a') as NodeListOf<HTMLAnchorElement>);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/encrypt-decrypt', '/settings-config']);
  });

  it('shows which message is active, once one is open', () => {
    const fixture = render();
    const active = () => fixture.nativeElement.querySelector('.shell-active').textContent.trim();
    expect(active()).toBe('');

    TestBed.inject(MessagesRepository).open({ id: 's1', type: 'Enigma', name: 'Shark', date: '2026-12-19' }, {});
    fixture.detectChanges();

    expect(active()).toBe('Active message: Shark');
  });

  it('shows no account or sign-out button before sign-in', () => {
    expect(render().nativeElement.querySelector('.shell-account')).toBeNull();
    expect(openWorkspace).not.toHaveBeenCalled();
  });

  it('makes the signed-in account active and shows its name', () => {
    accounts = [ada];

    const element: HTMLElement = render().nativeElement;

    expect(active).toBe(ada);
    expect(openWorkspace).toHaveBeenCalledExactlyOnceWith('ada-id');
    expect(element.querySelector('.shell-account')?.textContent).toContain('Signed in as Ada Lovelace');
  });

  it('signs out and forgets the draft', () => {
    accounts = [ada];
    TestBed.inject(SettingDraftRepository).set({ type: 'Enigma', name: 'Unsaved', date: '2026-12-19' });
    const element: HTMLElement = render().nativeElement;

    const signOut = element.querySelector<HTMLButtonElement>('.shell-account button');
    expect(signOut?.textContent).toContain('Sign out');
    signOut?.click();

    expect(logoutRedirect).toHaveBeenCalledOnce();
    expect(TestBed.inject(SettingDraftRepository).draft()).toBeNull();
  });
});
