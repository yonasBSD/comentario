import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { FooterComponent } from './footer.component';
import { provideMockConfigService, provideMockDocsService, provideMockPluginService, provideMockPrincipalService } from '../_utils/_mocks.spec';

describe('FooterComponent', () => {

    let component: FooterComponent;
    let fixture: ComponentFixture<FooterComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [RouterModule.forRoot([]), FontAwesomeTestingModule, FooterComponent],
                providers: [
                    provideMockDocsService(),
                    provideMockPluginService(),
                    provideMockPrincipalService(),
                    provideMockConfigService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(FooterComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
