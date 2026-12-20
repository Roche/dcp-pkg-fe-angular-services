import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, PRIMARY_OUTLET, RouterStateSnapshot, UrlSegment, UrlSerializer, UrlTree } from '@angular/router';
import { uiStore, userStore } from '@open-dcp/services';

function siteTimeZone(timeZone: string): { timeZone: string; utcOffset: number } {
  // The UI store expects hours east of UTC, including fractional offsets and DST.
  if (timeZone) {
    try {
      const offset = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
        .formatToParts().find(part => part.type === 'timeZoneName')?.value;
      if (offset === 'GMT') return { timeZone, utcOffset: 0 };
      const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(offset ?? '');
      if (match) {
        return { timeZone, utcOffset: (match[1] === '-' ? -1 : 1) * (Number(match[2]) + Number(match[3]) / 60) };
      }
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  return { timeZone: 'Etc/UTC', utcOffset: 0 };
}

@Injectable({ providedIn: 'root' })
export class IsSiteActiveGuard implements CanActivate {
  constructor(private readonly urls: UrlSerializer) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    const position = route.routeConfig?.path?.split('/').indexOf(':siteContext') ?? -1;
    const context = route.url[position]?.path;
    if (context === undefined) {
      throw new Error('IsSiteActiveGuard must be used on the route declaring :siteContext');
    }

    const requestedId = /^\d+$/.test(context) ? Number(context) : NaN;
    const currentId = uiStore.getState().site.id;
    const sites = userStore.getState().sites.filter(site => site.IsEnable && Number.isSafeInteger(site.SiteId) && site.SiteId > 0);
    const requested = sites.find(site => site.SiteId === requestedId);
    if (requested) {
      if (requested.SiteId !== currentId) {
        uiStore.setCurrentSite({
          id: requested.SiteId,
          name: requested.ShortName || requested.Name,
          ...siteTimeZone(requested.TimeZone),
        });
      }
      return true;
    }

    if (!sites.some(site => site.SiteId === currentId)) return false;

    // Edit only the matched primary path segment; leave child routes, outlets and URL state intact.
    const tree = this.urls.parse(state.url);
    let group = tree.root;
    let index = position + route.pathFromRoot.slice(0, -1).reduce((n, parent) => n + parent.url.length, 0);
    while (index >= group.segments.length) {
      index -= group.segments.length;
      group = group.children[PRIMARY_OUTLET];
      if (!group) return false;
    }
    if (context === 'access-denied') {
      group.segments.splice(index, 0, new UrlSegment(String(currentId), {}));
    } else {
      group.segments[index] = new UrlSegment(String(currentId), group.segments[index].parameters);
    }
    return tree;
  }
}
