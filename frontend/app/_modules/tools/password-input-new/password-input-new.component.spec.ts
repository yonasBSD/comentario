import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgControl } from '@angular/forms';
import { PasswordInputNewComponent } from './password-input-new.component';

describe('PasswordInputComponent', () => {
    let component: PasswordInputNewComponent;
    let fixture: ComponentFixture<PasswordInputNewComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [PasswordInputNewComponent],
            providers: [
                {provide: NgControl, useValue: {touched: false, valid: false, invalid: false}},
            ],
        })
            .compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(PasswordInputNewComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
