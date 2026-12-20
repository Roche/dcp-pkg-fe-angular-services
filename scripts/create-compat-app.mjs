// Creates the CI compatibility app that compiles the packed @open-dcp/angular-services with Angular 17 or 22.
// Usage: node scripts/create-compat-app.mjs <ng17|ng22> <outDir>
// Then, in <outDir>: npm install <path>/open-dcp-angular-services-<version>.tgz && npm run build
// The app is generated on the fly (nothing is committed). It uses the whole public API, zone-based like the
// real single-spa apps.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const PROFILES = {
  ng17: {
    builder: '@angular-devkit/build-angular:application',
    dependencies: {
      '@angular/common': '17.3.12',
      '@angular/compiler': '17.3.12',
      '@angular/core': '17.3.12',
      '@angular/platform-browser': '17.3.12',
      '@angular/router': '17.3.12',
      'ngx-permissions': '17.1.0',
      'zone.js': '0.14.10',
    },
    devDependencies: {
      '@angular-devkit/build-angular': '17.3.17',
      '@angular/cli': '17.3.17',
      '@angular/compiler-cli': '17.3.12',
      typescript: '5.4.5',
    },
  },
  ng22: {
    builder: '@angular/build:application',
    dependencies: {
      '@angular/common': '22.3.0',
      '@angular/compiler': '22.3.0',
      '@angular/core': '22.3.0',
      '@angular/platform-browser': '22.3.0',
      '@angular/router': '22.3.0',
      'ngx-permissions': '19.0.0',
      'zone.js': '0.16.3',
    },
    devDependencies: {
      '@angular/build': '22.3.0',
      '@angular/cli': '22.3.0',
      '@angular/compiler-cli': '22.3.0',
      typescript: '6.0.3',
    },
  },
};

const [profileName, outArg] = process.argv.slice(2);
const profile = PROFILES[profileName];
if (!profile || !outArg) {
  console.error(`Usage: node scripts/create-compat-app.mjs <${Object.keys(PROFILES).join('|')}> <outDir>`);
  process.exit(1);
}
const out = resolve(outArg);

const json = value => JSON.stringify(value, null, 2) + '\n';

const files = {
  'package.json': json({
    name: `angular-services-compat-${profileName}`,
    private: true,
    scripts: { build: 'ng build' },
    dependencies: {
      ...profile.dependencies,
      '@open-dcp/services': '>=1.2.1',
      '@open-dcp/utilities': '>=1.1.2',
      rxjs: '^7.8.2',
      tslib: '^2.3.0',
    },
    devDependencies: profile.devDependencies,
  }),

  'angular.json': json({
    $schema: './node_modules/@angular/cli/lib/config/schema.json',
    version: 1,
    cli: { analytics: false },
    newProjectRoot: 'projects',
    projects: {
      compat: {
        projectType: 'application',
        root: '',
        sourceRoot: 'src',
        architect: {
          build: {
            builder: profile.builder,
            options: {
              outputPath: 'dist',
              index: 'src/index.html',
              browser: 'src/main.ts',
              polyfills: ['zone.js'],
              tsConfig: 'tsconfig.json',
              optimization: false,
              extractLicenses: false,
              sourceMap: false,
            },
          },
        },
      },
    },
  }),

  'tsconfig.json': json({
    compileOnSave: false,
    compilerOptions: {
      outDir: './out-tsc',
      strict: true,
      skipLibCheck: true,
      experimentalDecorators: true,
      useDefineForClassFields: false,
      moduleResolution: 'bundler',
      importHelpers: true,
      target: 'ES2022',
      module: 'ES2022',
      lib: ['ES2022', 'dom'],
      types: [],
    },
    files: ['src/main.ts'],
    angularCompilerOptions: {
      strictInjectionParameters: true,
      strictInputAccessModifiers: true,
      strictTemplates: true,
    },
  }),

  'src/index.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>angular-services compat</title>
  <base href="/">
</head>
<body>
  <app-root></app-root>
</body>
</html>
`,

  'src/main.ts': `import { bootstrapApplication } from '@angular/platform-browser';
import { createRuntimeConfigLoader } from '@open-dcp/angular-services';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

const configLoader = createRuntimeConfigLoader('config.json');

configLoader
  .load()
  .then(() => bootstrapApplication(AppComponent, appConfig(configLoader)))
  .catch((error: unknown) => console.error(error));
`,

  'src/app/app.config.ts': `import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { ApplicationConfig, importProvidersFrom, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, Routes } from '@angular/router';
import {
  AuthGuard,
  GlobalContextGuard,
  GxpApp,
  GxpInfoInterceptor,
  IsModuleActiveGuard,
  IsSiteActiveGuard,
  NonAuthInterceptor,
  provideOwnRoutesUrlHandlingStrategy,
  provideRuntimeConfig,
  RuntimeConfigLoader,
  SITE_ID_INTERCEPTOR_FORMAT,
  SiteIdInterceptor,
} from '@open-dcp/angular-services';
import { NgxPermissionsModule } from 'ngx-permissions';
import { PageComponent } from './page.component';

const routes: Routes = [
  { path: 'site/:siteContext', canActivate: [AuthGuard, IsSiteActiveGuard, IsModuleActiveGuard], component: PageComponent },
  { path: 'global', canActivate: [GlobalContextGuard], component: PageComponent },
  { path: '**', component: PageComponent },
];

export function appConfig(loader: RuntimeConfigLoader): ApplicationConfig {
  return {
    providers: [
      provideZoneChangeDetection(),
      provideRouter(routes),
      provideOwnRoutesUrlHandlingStrategy({ own: ['/site', '/global'] }),
      provideHttpClient(withInterceptorsFromDi()),
      { provide: HTTP_INTERCEPTORS, useClass: GxpInfoInterceptor, multi: true },
      { provide: HTTP_INTERCEPTORS, useClass: SiteIdInterceptor, multi: true },
      { provide: HTTP_INTERCEPTORS, useClass: NonAuthInterceptor, multi: true },
      { provide: SITE_ID_INTERCEPTOR_FORMAT, useValue: 'siteId' },
      { provide: GxpApp, useValue: { name: 'compat', isValidated: false } },
      AuthGuard,
      GlobalContextGuard,
      IsModuleActiveGuard,
      importProvidersFrom(NgxPermissionsModule.forRoot()),
      ...provideRuntimeConfig(loader),
    ],
  };
}
`,

  'src/app/app.component.ts': `import { Component, Directive, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  APP_CONFIG,
  applyRuntimeTheme,
  assetUrl,
  ClickListener,
  DcHttp,
  getBaseAppUrl,
  getRuntimeTheme,
  OdcpPermissionsService,
  OnDestroySubject,
  OwnRoutesUrlHandlingStrategy,
  parseRuntimeConfig,
  provideInertUrlHandlingStrategy,
  publicPathUrl,
  resolvePublicPath,
  RUNTIME_THEME_CSS_VARS,
} from '@open-dcp/angular-services';
import { NgxPermissionsModule } from 'ngx-permissions';

// Type-checks the remaining framework-agnostic exports against this Angular version.
export const compatExports = {
  assetUrl,
  getBaseAppUrl,
  getRuntimeTheme,
  OwnRoutesUrlHandlingStrategy,
  parseRuntimeConfig,
  provideInertUrlHandlingStrategy,
  publicPathUrl,
  resolvePublicPath,
  RUNTIME_THEME_CSS_VARS,
};

@Directive({
  selector: '[compatClick]',
  standalone: true,
})
export class CompatClickDirective extends ClickListener {}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NgxPermissionsModule, CompatClickDirective],
  template: \`
    <button type="button" compatClick>click</button>
    <div *ngxPermissionsOnly="['ADMIN']">admin only</div>
    <p>{{ config.gatewayUrl }}</p>
    <router-outlet />
  \`,
})
export class AppComponent extends OnDestroySubject {
  readonly config = inject(APP_CONFIG);
  private readonly http = inject(DcHttp);
  private readonly permissions = inject(OdcpPermissionsService);

  constructor() {
    super();
    applyRuntimeTheme();
    this.subscription.add(this.http.get(this.http.gatewayModuleUrl('compat')).subscribe());
  }
}
`,

  'src/app/page.component.ts': `import { Component } from '@angular/core';
import { RemoveHost } from '@open-dcp/angular-services';

@Component({
  selector: 'compat-page',
  standalone: true,
  template: '<span>page</span>',
})
export class PageComponent extends RemoveHost {}
`,
};

for (const [file, content] of Object.entries(files)) {
  const target = join(out, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}
console.log(`Created ${profileName} compat app in ${out}`);
