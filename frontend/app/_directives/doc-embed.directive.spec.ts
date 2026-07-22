import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ConfigService } from '../_services/config.service';
import { HTTP_ERROR_HANDLING } from '../_services/http-error-handler.interceptor';
import { DocEmbedDirective } from './doc-embed.directive';

@Component({
    template: '<div [appDocEmbed]="url()"><p>Content <span>Subcontent</span></p></div>',
    imports: [DocEmbedDirective],
})
class TestComponent {
    readonly url = signal<string | undefined>('https://page.url/test');
}

describe('DocEmbedDirective', () => {

    let httpTestingController: HttpTestingController;
    let fixture: ComponentFixture<TestComponent>;
    let component: TestComponent;

    const PROJECTED = '<p>Content <span>Subcontent</span></p>';
    const getDiv = () => fixture.debugElement.query(By.directive(DocEmbedDirective)).nativeElement as HTMLDivElement;

    const configure = (isUnderTest: boolean) => {
        TestBed.configureTestingModule({
            imports: [DocEmbedDirective, TestComponent],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                {provide: ConfigService, useValue: {isUnderTest}},
            ],
        });
        fixture = TestBed.createComponent(TestComponent);
        component = fixture.componentInstance;
        httpTestingController = TestBed.inject(HttpTestingController);
    };

    afterEach(() => httpTestingController.verify());

    describe('when running normally', () => {

        beforeEach(() => configure(false));

        it('keeps the projected content while the page is loading', () => {
            fixture.detectChanges();
            httpTestingController.expectOne('https://page.url/test'); // Request in flight
            expect(getDiv().innerHTML).toBe(PROJECTED);
            expect(getDiv().classList.value).toBe('');
        });

        it('requests and embeds a doc page', () => {
            fixture.detectChanges();
            const req = httpTestingController.expectOne('https://page.url/test');
            expect(req.request.method).toBe('GET');
            expect(req.request.responseType).toBe('text');
            expect(req.request.context.get(HTTP_ERROR_HANDLING)).toBe(false);

            req.flush('<h1>Super page!</h1>');

            // After the request the HTML is updated
            expect(getDiv().innerHTML).toBe('<h1>Super page!</h1>');
        });

        it('displays an alert on error', () => {
            fixture.detectChanges();
            httpTestingController.expectOne('https://page.url/test')
                .flush(null, {status: 500, statusText: 'Ouch'});
            expect(getDiv().innerHTML)
                .toContain('Could not load the resource at <a href="https://page.url/test" target="_blank" rel="noopener">https://page.url/test</a>:');
        });

        it('does not request anything when the URL is empty', () => {
            component.url.set(undefined);
            fixture.detectChanges();
            httpTestingController.expectNone(() => true);
            expect(getDiv().innerHTML).toBe(PROJECTED);
        });

        it('re-requests when the URL changes', () => {
            fixture.detectChanges();
            httpTestingController.expectOne('https://page.url/test').flush('one');

            component.url.set('https://page.url/other');
            fixture.detectChanges();
            httpTestingController.expectOne('https://page.url/other').flush('two');
            expect(getDiv().innerHTML).toBe('two');
        });
    });

    describe('when under an e2e test', () => {

        beforeEach(() => configure(true));

        it('renders a placeholder without requesting the page', () => {
            fixture.detectChanges();
            httpTestingController.expectNone(() => true);
            expect(getDiv().innerHTML).toContain('[https://page.url/test]');
        });
    });
});
