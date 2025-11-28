import { TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { AppComponent } from './app.component';
import { provideMockApiGeneralService, provideMockAuthService, provideMockConfiguration } from '../_utils/_mocks.spec';
import { LANGUAGE } from '../../environments/languages';

describe('AppComponent', () => {

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [
                RouterModule.forRoot([]),
                AppComponent,
            ],
            providers: [
                provideMockConfiguration(),
                provideMockApiGeneralService(),
                provideMockAuthService(),
                {provide: LANGUAGE, useValue: 'en'},
            ],
        })
            .compileComponents();
    });

    it('creates the app', () => {
        const fixture = TestBed.createComponent(AppComponent);
        const app = fixture.componentInstance;
        expect(app).toBeTruthy();
    });

    it('has \'Comentario\' as title', () => {
        const fixture = TestBed.createComponent(AppComponent);
        const app = fixture.componentInstance;
        expect(app.title).toEqual('Comentario');
    });
});
