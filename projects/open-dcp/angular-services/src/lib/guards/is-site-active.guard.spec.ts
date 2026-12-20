import { ActivatedRouteSnapshot, DefaultUrlSerializer, RouterStateSnapshot, UrlSegment } from '@angular/router';
import { uiStore, userStore } from '@open-dcp/services';
import { IsSiteActiveGuard } from './is-site-active.guard';

jest.mock('@open-dcp/services', () => ({
  uiStore: { getState: jest.fn(), setCurrentSite: jest.fn() },
  userStore: { getState: jest.fn() },
}));

describe('IsSiteActiveGuard', () => {
  const guard = new IsSiteActiveGuard(new DefaultUrlSerializer());
  const home = { SiteId: 7, Name: 'Home', ShortName: 'H', TimeZone: 'UTC', IsEnable: true };
  const away = { SiteId: 12, Name: 'Away', ShortName: 'A', TimeZone: 'Asia/Kathmandu', IsEnable: true };
  const disabled = { ...home, SiteId: 23, IsEnable: false };

  function setCurrent(id: number | null) {
    jest.mocked(uiStore.getState).mockReturnValue({ site: { id } } as ReturnType<typeof uiStore.getState>);
  }

  function setSites(sites: typeof home[]) {
    jest.mocked(userStore.getState).mockReturnValue({ sites } as ReturnType<typeof userStore.getState>);
  }

  function activate(context: string, suffix = '') {
    const app = { url: [new UrlSegment('app', {})] } as ActivatedRouteSnapshot;
    const route = {
      routeConfig: { path: ':siteContext' },
      url: [new UrlSegment(context, {})],
      get pathFromRoot() { return [app, this]; },
    } as ActivatedRouteSnapshot;
    return guard.canActivate(route, { url: `/app/${context}${suffix}` } as RouterStateSnapshot);
  }

  beforeEach(() => {
    jest.clearAllMocks();
    setCurrent(home.SiteId);
    setSites([home, away, disabled]);
  });

  it('allows the current enabled site without writing to the store', () => {
    expect(activate('7', '/mvda')).toBe(true);
    expect(uiStore.setCurrentSite).not.toHaveBeenCalled();
  });

  it('can select an enabled site from a deep link even without a current site', () => {
    setCurrent(null);
    expect(activate('12', '/mvda')).toBe(true);
    expect(uiStore.setCurrentSite).toHaveBeenCalledWith({
      id: 12, name: 'A', timeZone: 'Asia/Kathmandu', utcOffset: 5.75,
    });
  });

  it('falls back to UTC rather than retaining the previous site offset for an invalid time zone', () => {
    setSites([{ ...away, TimeZone: 'Not/AZone' }]);
    expect(activate('12')).toBe(true);
    expect(uiStore.setCurrentSite).toHaveBeenCalledWith({ id: 12, name: 'A', timeZone: 'Etc/UTC', utcOffset: 0 });
  });

  it.each(['999', '23', 'global', '0', '-12', '12abc', '1e1'])(
    'redirects %s to the same page under the current enabled site',
    context => {
      const suffix = ';view=full/mvda/999?tab=data&tag=a&tag=b#plot';
      expect(activate(context, suffix).toString()).toBe(`/app/7${suffix}`);
      expect(uiStore.setCurrentSite).not.toHaveBeenCalled();
    },
  );

  it('inserts the current site before an unscoped access-denied page', () => {
    expect(activate('access-denied', '?from=mvda#message').toString()).toBe('/app/7/access-denied?from=mvda#message');
    expect(activate('7', '/access-denied')).toBe(true);
  });

  it.each([null, disabled.SiteId, 404])('blocks fallback if current site %s is not enabled for the user', id => {
    setCurrent(id);
    expect(activate('999', '/mvda')).toBe(false);
    expect(activate('access-denied')).toBe(false);
    expect(uiStore.setCurrentSite).not.toHaveBeenCalled();
  });

  it('does not trust a stale current site when the user has no sites', () => {
    setSites([]);
    expect(activate('7')).toBe(false);
    expect(uiStore.setCurrentSite).not.toHaveBeenCalled();
  });
});
