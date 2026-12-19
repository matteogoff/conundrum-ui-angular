using Microsoft.Playwright;

namespace Conundrum.E2E.Ui.Support
{
    /// <summary>
    /// Signs a browser in without Microsoft's sign-in page, for a server in the <c>Testing</c> environment.
    /// </summary>
    /// <remarks>
    /// The build under test isn't changed: the browser gets a stand-in for its shared <c>@azure/msal-angular</c>
    /// bundle, whose guard lets every page load, and sends the <c>X-Test-User</c> header that the API's test
    /// sign-in reads. Any other environment ignores that header, so there the API answers 401.
    /// </remarks>
    public static class TestSignIn
    {
        /// <summary>
        /// The request header that says who the caller is.
        /// </summary>
        public const string UserHeader = "X-Test-User";

        // Only what the host app imports from @azure/msal-angular. The bare rxjs import resolves through the
        // page's import map, like the real bundle's does.
        private const string MsalAngular = """
            import { of } from 'rxjs';
            const injectable = (type) => {
              type.ɵprov = { token: type, providedIn: null, factory: () => new type(), value: undefined };
              return type;
            };
            const account = { username: '__USER__', name: '__USER__', homeAccountId: '__USER__' };
            export const MSAL_GUARD_CONFIG = 'MSAL_GUARD_CONFIG';
            export const MSAL_INSTANCE = 'MSAL_INSTANCE';
            export const MSAL_INTERCEPTOR_CONFIG = 'MSAL_INTERCEPTOR_CONFIG';
            export const MsalBroadcastService = injectable(class { inProgress$ = of('none'); });
            export const MsalGuard = injectable(class { canActivate() { return true; } });
            export const MsalInterceptor = injectable(class { intercept(request, next) { return next.handle(request); } });
            export const MsalService = injectable(class {
              instance = { getActiveAccount: () => account, getAllAccounts: () => [account], setActiveAccount() {} };
              handleRedirectObservable() { return of(null); }
              logoutRedirect() { return of(null); }
            });
            """;

        /// <summary>
        /// Signs every page of <paramref name="context"/> in as <paramref name="user"/>.
        /// </summary>
        public static async Task SignInAsync(IBrowserContext context, string user)
        {
            await context.RouteAsync("**/_azure_msal_angular.*.js", route => route.FulfillAsync(new RouteFulfillOptions
            {
                ContentType = "text/javascript; charset=utf-8",
                Body = MsalAngular.Replace("__USER__", user),
            }));
            await context.RouteAsync("**/api/**", route => route.ContinueAsync(new RouteContinueOptions
            {
                Headers = new Dictionary<string, string>(route.Request.Headers) { [UserHeader] = user },
            }));
        }
    }
}
